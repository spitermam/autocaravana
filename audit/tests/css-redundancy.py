"""Remove only provable redundancies; preserve selector, queries, order and fallbacks.

Requires tinycss2. The earlier identical declaration never contributes when
the later one has the same selector, property, importance and conditions.
This pass deliberately excludes layers, animations, containers and nesting.
"""
import argparse, json, re
from collections import defaultdict
from pathlib import Path
import tinycss2 as css

cli=argparse.ArgumentParser()
cli.add_argument('file',type=Path)
cli.add_argument('--apply',action='store_true')
args=cli.parse_args()
s=args.file.read_text()
styles=list(re.finditer(r'<style\b([^>]*)>(.*?)</style\s*>',s,re.I|re.S))
seen=defaultdict(list)
empty=[]
for match in styles:
    attrs,body=match.groups()
    if attrs.strip() and not re.fullmatch(r'\s+id=["\'][\w-]+["\']\s*',attrs):
        continue
    loc=[0]+[m.end() for m in re.finditer(r'\n',body)]
    def offset(node):
        return loc[node.source_line-1]+node.source_column-1
    def visit(tokens, context):
        for node in css.parse_rule_list(tokens,skip_whitespace=True,skip_comments=True):
            if node.type=='at-rule' and node.content is not None and node.lower_at_keyword in ('media','supports'):
                if node.lower_at_keyword=='media' and all(t.type=='whitespace' for t in node.content):
                    begin=offset(node)
                    m=re.match(r'@media[^{}]+\{\s*\}',body[begin:],re.I)
                    if m:empty.append((match.start(2)+begin,match.start(2)+begin+m.end()))
                else:
                    visit(node.content,context+((node.lower_at_keyword,css.serialize(node.prelude).strip()),))
            if node.type!='qualified-rule':
                continue
            # Ignore all mixed or invalid blocks instead of assuming parser recovery.
            decls=css.parse_declaration_list(node.content,skip_whitespace=True,skip_comments=True)
            if any(d.type!='declaration' for d in decls):
                continue
            sel=css.serialize(node.prelude).strip()
            if not sel:continue
            separators=[offset(t) for t in node.content if t.type=='literal' and t.value==';']
            for d in decls:
                # A non-terminated last declaration can prove precedence but is not cut.
                begin=offset(d)
                end=next((x+1 for x in separators if x>begin),None)
                key=context,sel,(d.name if d.name.startswith('--') else d.lower_name),d.important,css.serialize(d.value).strip()
                seen[key].append((match.start(2)+begin,match.start(2)+end if end is not None else None))
    visit(css.parse_component_value_list(body),())
redundant=[(a,b) for group in seen.values() for a,b in group[:-1] if b is not None]
spans=sorted(empty+redundant)
assert all(spans[i][1]<=spans[i+1][0] for i in range(len(spans)-1))
out=s
for a,b in reversed(spans):out=out[:a]+out[b:]
stats=lambda x:{'bytes_html':len(x.encode()),'bloques_css':len(re.findall(r'<style\b',x,re.I)),'important_literal':x.count('!important'),'media_literal':x.count('@media')}
print(json.dumps({'antes':stats(s),'despues':stats(out),'decl_repetidas':len(redundant),'media_vacias':len(empty)},ensure_ascii=False))
if args.apply:args.file.write_text(out)

"""Inventory every style block; optionally remove earlier exact duplicate rules.
Requires tinycss2. Never removes conflicting fallbacks or crosses cascade layers.
Checks selector + full declarations + enclosing media/support conditions."""
import argparse, bisect, json, re
from collections import defaultdict
from pathlib import Path
import tinycss2 as css

parser=argparse.ArgumentParser()
parser.add_argument('html', type=Path)
parser.add_argument('--apply', action='store_true')
parser.add_argument('--output', type=Path)
args=parser.parse_args()
html=args.html.read_text()
styles=list(re.finditer(r'<style\b([^>]*)>(.*?)</style\s*>',html,re.I|re.S))
seen=defaultdict(list)
contexts=defaultdict(set)
report=[]
deletions=[]
for i,match in enumerate(styles,1):
    attrs,body=match.groups()
    loc=[0]+[m.end() for m in re.finditer(r'\n',body)]
    def offset(node):
        return loc[node.source_line-1]+node.source_column-1
    entry={'block':i,'line':html.count('\n',0,match.start())+1,'id':(re.search(r'\bid=["\']([^"\']+)',attrs) or ['',None])[1],'rules':0,'parse_errors':0,'earlier_exact_duplicates':0}
    report.append(entry)
    def visit(tokens,end,context,dedup):
        for j,node in enumerate(css.parse_rule_list(tokens,skip_whitespace=True,skip_comments=True)):
            if node.type=='error':
                entry['parse_errors']+=1
                continue
            if node.type=='at-rule':
                if node.content is not None and node.lower_at_keyword in ('media','supports','container','scope','layer'):
                    # Do not deduplicate across scopes/containers, nor in layers.
                    visit(node.content,end,context+((node.lower_at_keyword,css.serialize(node.prelude).strip()),),dedup and node.lower_at_keyword in ('media','supports'))
                continue
            if node.type!='qualified-rule':
                continue
            entry['rules']+=1
            decls=css.parse_declaration_list(node.content,skip_whitespace=True,skip_comments=True)
            if any(d.type!='declaration' for d in decls):
                entry['parse_errors']+=1
                continue
            if not decls or not dedup:
                continue
            # Find this rule's actual closing brace from the component token stream.
            begin=offset(node)
            enclosing=next((k for k,t in enumerate(tokens) if offset(t)>=begin and t.type=='{} block'),None)
            if enclosing is None:
                continue
            # A final qualified rule may be directly followed by its containing group's
            # closing brace. Match only through this rule's own brace.
            block_start=offset(tokens[enclosing])
            match_end=None
            level=0
            scanner=re.compile(r'/\*.*?\*/|"(?:\\.|[^"\\])*"|\'(?:\\.|[^\'\\])*\'|\\.|[{}]',re.S)
            for m in scanner.finditer(body,block_start):
                if m[0]=='{': level+=1
                elif m[0]=='}':
                    level-=1
                    if level==0:
                        match_end=m.end()
                        break
            if match_end is None:
                continue
            selector=css.serialize(node.prelude).strip()
            props=tuple((d.name if d.name.startswith('--') else d.lower_name,css.serialize(d.value).strip(),d.important) for d in decls)
            key=(context,selector,props)
            contexts[context,selector].add(props)
            seen[key].append((match.start(2)+begin,match.start(2)+match_end,i))
    if not attrs.strip() or re.fullmatch(r'\s+id=["\'][^"\']+["\']\s*',attrs):
        visit(css.parse_component_value_list(body),len(body),(),True)
    else:
        visit(css.parse_component_value_list(body),len(body),(),False)

for spans in seen.values():
    for start,end,idx in spans[:-1]:
        report[idx-1]['earlier_exact_duplicates']+=1
        deletions.append((start,end))
result={'style_blocks':len(styles),'qualified_rules':sum(r['rules'] for r in report),'parse_warnings':sum(r['parse_errors'] for r in report),'earlier_exact_duplicates':len(deletions),'bytes_removed_utf8':sum(len(html[a:b].encode()) for a,b in deletions),'same_selector_with_distinct_declarations':sum(len(v)>1 for v in contexts.values()),'blocks':report}
if args.output:
    args.output.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
print(json.dumps({k:v for k,v in result.items() if k!='blocks'}))
if args.apply:
    for start,end in sorted(deletions,reverse=True):
        html=html[:start]+html[end:]
    args.html.write_text(html)

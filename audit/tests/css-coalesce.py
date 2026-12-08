"""Coalesce adjacent, balanced author styles after verifying no style IDs are live.
This keeps the rule cascade order and never crosses intervening markup/scripts.
For use on the V3.99 audit branch, not arbitrary HTML."""
from pathlib import Path
import re,sys
p=Path(sys.argv[1])
s=p.read_text()
st=re.compile(r'<style\b([^>]*)>(.*?)</style\s*>',re.I|re.S)
token=re.compile(r'/\*.*?\*/|"(?:\\.|[^"\\])*"|\'(?:\\.|[^\'\\])*\'|\\.|[{}]',re.S)
styles=list(st.finditer(s))
noncss=st.sub('',s)+(p.parent/'aire-gold.js').read_text()+(p.parent/'smart-display.html').read_text()
groups=[]
last=0
for m in styles:
    attrs,body=m.groups()
    attr=re.fullmatch(r'\s+id="([\w-]+)"\s*',attrs)
    name=attr[1] if attr else None
    depth=0
    balanced=True
    for t in token.finditer(body):
        if t[0]=='{':depth+=1
        if t[0]=='}':depth-=1
        balanced=balanced and depth>=0
    allowed=(not attrs.strip() or name is not None) and (name is None or name not in noncss) and balanced and depth==0
    allowed=allowed and not re.search(r'@(import|namespace|charset)\b',body,re.I)
    if not groups or not last or s[last:m.start()].strip() or not allowed:
        groups.append([])
    if allowed:groups[-1].append((m,name,body))
    last=m.end() if allowed else 0
merged=0
for g in reversed(groups):
    if len(g)<2:continue
    merged+=len(g)-1
    tag='<style>\n'+'\n'.join('/* '+(name or 'Estilos compartidos')+' */\n'+body for _,name,body in g)+'\n</style>'
    s=s[:g[0][0].start()]+tag+s[g[-1][0].end():]
p.write_text(s)
print(f'{len(styles)} -> {len(styles)-merged} bloques; orden conservado')

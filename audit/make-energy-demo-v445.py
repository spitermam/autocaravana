"""Build the offline, read-only demonstration from the current branch.
Usage: python audit/make-energy-demo-v445.py /tmp/V4.45-ENERGY-FLOW.html
"""
import base64
import mimetypes
import re
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
html = (root / 'index.html').read_text()
ASSET = r'(?:(?:\./)?(?:assets|gold57)/[\w/.-]+|[\w-]+\.(?:png|webp|svg))(?:\?v=\d+)?'

def inlined(url):
    name = url.split('?')[0]
    f = root / name
    if not f.is_file():
        return url
    mime = mimetypes.guess_type(f)[0]
    return f'data:{mime};base64,' + base64.b64encode(f.read_bytes()).decode()

def stylesheet(m):
    return '<style'+(m[2] or '')+'>' + (root / m[1]).read_text() + '</style>'

# No service worker, remote scripts, manifest or real storage in the demo.
html = re.sub(r'<link rel="stylesheet" href="(styles/[^"]+)"( media="[^"]+")?>', stylesheet, html)
html = re.sub(r'<link[^>]+(?:rel="manifest"|href="manifest.webmanifest"|rel="apple-touch-icon")[^>]*>', '', html)
html = re.sub(r'<script src="aire-gold\.js\?v=\d+"></script>',
              lambda _: '<script>'+ (root/'aire-gold.js').read_text() +'</script>', html)
html = re.sub(r'<script\b[^>]*\bsrc=[^>]+>\s*</script>', '', html)
html = re.sub(r'if\("serviceWorker" in navigator[^\n]+', '', html)
html = re.sub(r'(?<=url\()(' + ASSET + r')(?=\))', lambda m: inlined(m[1]), html)
html = re.sub(r'(?<=src=")(' + ASSET + r')(?=")', lambda m: inlined(m[1]), html)
def dynamic_assets(prefix,names):
    return '{'+','.join(f'"{n}":"{inlined(prefix+n+".webp")}"' for n in names.split())+'}'
assets=dynamic_assets('gold57/','pv1 pv2 pv3 mp50 mp30 reda ip22 battery rv gas')
html = html.replace('img.src=\'gold57/\'+name+\'.webp\';','img.src=demoAsset[name];')
html = html.replace('`gold57/${n}.webp`','demoAsset[n]')
# Force zero outbound traffic even if the demo file is opened on a web server.
head = """<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'; worker-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'">
<script>
const demoAsset = """ + assets + """;
for(const name of ['localStorage','sessionStorage']){
 const m=new Map();
 Object.defineProperty(window,name,{value:{get length(){return m.size},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)}});
}
</script>
"""
html = html.replace("if(badge.textContent!==status)badge.textContent=status;",
                    "if(badge.textContent!=='DATOS SIMULADOS')badge.textContent='DATOS SIMULADOS';")
# Use a normal UTF-8 declaration before the bundled payload.
html = re.sub(r'<meta charset="utf-8">', '', html, count=1)
html = re.sub(r'<head>', '<head><meta charset="utf-8">'+head, html, count=1, flags=re.I)
ui = '''
<style id="demo-energy-style">
 #energyDemo{position:fixed;top:max(env(safe-area-inset-top),8px);right:max(env(safe-area-inset-right),8px);z-index:2147483640;font:700 13px/1.35 system-ui;color:#ffe4a0;max-width:calc(100vw - 24px)}
 #energyDemo>summary{cursor:pointer;background:#0a1c30;border:1px solid #d5aa59;border-radius:20px;padding:7px 11px;width:max-content;margin-left:auto}
 #energyDemo .demo-box{margin-top:5px;width:min(325px,88vw);padding:10px;background:#0a1c30;border:1px solid #d5aa59;border-radius:10px;box-shadow:0 6px 24px #000b}
 #energyDemo select{margin:6px 0;background:#112d49;color:#fff;border:1px solid #d5aa59;border-radius:6px;padding:6px;font-size:16px;width:100%}
 #energyDemo p{color:#e4ecf7;margin:5px 0}
</style>
<details id="energyDemo">
 <summary>⚡ Demo · Solar</summary>
 <div class="demo-box">
  <label for="energyScenario">Escenario (lecturas simuladas)</label>
  <select id="energyScenario">
   <option value="solar">Solar · carga verde</option>
   <option value="ip22">IP22 · carga azul</option>
   <option value="discharge">Batería · descarga naranja</option>
   <option value="idle">Reposo · cables oscuros</option>
   <option value="stale">Datos antiguos · sin movimiento</option>
  </select>
  <p>Prueba Inicio y Solar en el menú inferior. No hay conexión con los equipos ni se envían órdenes.</p>
 </div>
</details>
<script>
(()=>{
 const menu=document.querySelector('#energyDemo'), selector=document.querySelector('#energyScenario');
 const keys=['mppt50/resumen','mppt/resumen','shunt/resumen','cargador/resumen','bateria/corriente','bateria/soc','bateria/voltaje','mopeka/porcentaje','mopeka/temperatura_bateria'];
 const solar=['128 W | 220 Wh','87 W | 95 Wh','35 W | 66 Wh','Sin 230 V','+12 A | +160 W | CARGA'];
 const zero=['0 W | 220 Wh','0 W | 95 Wh','0 W | 66 Wh'];
 const scenarios={
  solar,ip22:[...zero,'Conectado | 140 W','+8 A | +108 W | CARGA'],
  discharge:[...zero,'Sin 230 V','-7 A | -92 W | DESCARGA'],idle:[...zero,'Sin 230 V','0 A | 0 W | REPOSO'],stale:solar
 };
 function feed(){
  const v=selector.value, values=[...scenarios[v],'78 %','13.5 V | 156 Ah','64 %','TEMPERATURA: 21 °C | PILA: 2.9 V'];
  status='MQTT CONECTADO';
  const at=Date.now()-(v==='stale'?121000:0);
  keys.forEach((topic,i)=>{
   const k='camper2/'+topic;
   data[k]=values[i];stamp[k]=at;snapshot[k]={value:values[i],at,observed:true};
  });
  refresh();
  const badge=document.querySelector('.demo');badge.textContent='DATOS SIMULADOS';
 }
 selector.addEventListener('change',()=>{
   menu.querySelector('summary').textContent='⚡ Demo · '+selector.options[selector.selectedIndex].textContent.split(' · ')[0];
   menu.open=false;feed();
 });
 // Only the two demonstration screens are interactive; keep all nav icons in place.
 document.querySelectorAll('#nav button').forEach((button,i)=>{if(i>1){button.disabled=true;button.style.opacity='1'}});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)feed()});
 setInterval(()=>{if(!document.hidden)feed()},1600);
 const now=Date.now(), day=solarDateKey(new Date(now));
 keys.slice(0,3).forEach((topic,i)=>recordSolarDay('camper2/'+topic,solar[i],now,{measurementDay:day}));
 feed();
})()
</script>
'''
assert '</body></html>' in html and 'demoAsset[n]' in html
out = Path(sys.argv[1])
out.write_text(html.replace('</body></html>', ui + '</body></html>'))

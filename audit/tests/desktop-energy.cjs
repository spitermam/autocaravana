const assert=require('node:assert/strict');const path=require('node:path'),fs=require('node:fs/promises');
const {chromium,devices}=require('playwright');
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined, args:['--no-sandbox']});
const root=path.resolve(process.argv[2]||'.');
const panels=[
 ['#view', '.g57', '.g57top', '.g57sources', '.g57sources>div', '.g57sources img', '.g57wires', '.g57bus', '.g57bus svg', '.g57middle', '.g57middle>div', '.g57middle img', '.g57out', '.g57balance', '.g57bottom', '.g57bottom>.g57frame', '#nav'],
 ['#view','.solar-page','.solar-page>.device','.source-art','.source-art>.pv-icon','.source-art>svg:not(.pv-icon)','.v336-solar-led','.source-art + *','.solar-page ~ .section','.energy-history','.energy-history .meter','.v382-solar-breakdown','#nav'],
 ['#view','.battery-page','.watch-battery','.watch-art','.watch-ring','.battery-charge-dial','.battery-summary-data','.watch-battery .g57row','.watch-battery .g57row b','.watch-battery .g57row span','.watch-status','#nav']];
for(const [width,height] of [[1440,900],[1366,768],[900,1440],[1024,600]]){
 const c=await browser.newContext({viewport:{width,height},screen:{width,height},reducedMotion:'reduce'}); const p=await c.newPage();
 await p.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!=='http://energy.test')return r.abort(); const f=path.join(root,u.pathname==='/'?'index.html':u.pathname);try{const data=await fs.readFile(f);return r.fulfill({contentType:({'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.svg':'image/svg+xml','.webp':'image/webp'})[path.extname(f)]||'application/octet-stream',body:data})}catch{return r.fulfill({status:404})}});
 await p.goto('http://energy.test/');
 console.log(width,height,await p.evaluate(()=>matchMedia('(pointer:fine) and (hover:hover)').matches));
 for(let i=0;i<3;i++){await p.evaluate(i=>render(i,false),i);await p.waitForTimeout(330); const state=await p.evaluate(selectors=>Object.fromEntries(selectors.map(s=>[s,[...document.querySelectorAll(s)].slice(0,7).map(e=>{const r=e.getBoundingClientRect(),c=getComputedStyle(e);return [r.x,r.y,r.width,r.height].map(Math.round).concat(c.gridTemplateRows,c.display,c.zoom,e.scrollHeight)} )])),panels[i]); if(i===0){
   const vv=state['#view'][0],foot=state['.g57bottom'][0],nav=state['#nav'][0];
   assert(foot[1]+foot[3]<=nav[1]-3,'footer unobstructed');assert(vv[7]<=vv[3]+1,'no home scroll at ordinary desktop heights');
   const wires=await p.evaluate(()=>{
     const d=sel=>document.querySelector(sel);
     const wire=d('.g57out'),bat=d('.v325-battery'),r=bat.getBoundingClientRect(),k=Math.min(r.width/180,r.height/145);
     const coord=(el,n)=>{const a=el.getPointAtLength(n);return new DOMPoint(a.x,a.y).matrixTransform(wire.getScreenCTM());};
     const first=d('.g57out path[data-spity-original^="M174"]'), second=d('.g57out path[data-spity-original^="M210"]');
     const expected=x=>[r.left+(r.width-180*k)/2+x*k,r.top+(r.height-145*k)/2+2*k];
     return [[coord(first,0),expected(44)],[coord(second,second.getTotalLength()),expected(136)]].map(([a,b])=>Math.hypot(a.x-b[0],a.y-b[1]));
   }); assert(wires.every(delta=>delta<2),'battery wire endpoints within 2 CSS px of posts '+wires);
   assert(await p.locator('.g57mota-only path').getAttribute('fill')==='#202020','preserves black castle');
 }
 if(i===1){
   const view=state['#view'][0],card=state['.solar-page>.device'][0],icon=state['.source-art>svg:not(.pv-icon)'][0];
   const panes=state['.solar-page ~ .section'];
   assert(icon[2]>65&&icon[3]>65,'higher definition solar device');
   assert(panes.every(v=>v[1]-(card[1]+card[3])<=13),'removed solar gap');
   assert.equal(state['.energy-history .meter'].length,3);
 }
 if(i===2){
   const ring=state['.watch-ring'][0],data=state['.watch-battery .g57row'];
   assert(Math.abs(ring[2]-ring[3])<=1,'circular watch ring');
   assert.equal(data.length,7);
   assert(await p.locator('.watch-status').evaluate(e=>getComputedStyle(e).textAlign)==='center','centered battery status');
 }
 console.log(width,height,'tab',i,'passed');}
 await c.close();
}
await browser.close();
})().catch(err=>{console.error(err);process.exit(1)});

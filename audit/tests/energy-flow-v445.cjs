/* NODE_PATH=<playwright location> CHROME_PATH=<chromium> node audit/tests/energy-flow-v445.cjs . /path/to/v444 */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const {chromium,webkit,devices}=require('playwright');
const desktop={viewport:{width:1440,height:900}};
const profiles=[
 ['Windows H',desktop],['Windows V',{viewport:{width:900,height:1440}}],
 ['iPhone V',devices['iPhone 13']],['iPhone H',devices['iPhone 13 landscape']],
 ['iPad V',devices['iPad Mini']],['iPad H',devices['iPad Mini landscape']]
];
const paths=['mppt50/resumen','mppt/resumen','shunt/resumen','cargador/resumen','bateria/corriente','bateria/soc'];
const scenarios={
 solar:['128 W | 220 Wh','87 W | 95 Wh','35 W | 66 Wh','Sin 230 V','+12 A | +160 W | CARGA','78 %'],
 ip22:['0 W | 220 Wh','0 W | 95 Wh','0 W | 66 Wh','Conectado | 9,31 W','+0,40 A | +5,30 W | CARGA','78 %'],
 discharge:['0 W | 220 Wh','0 W | 95 Wh','0 W | 66 Wh','Sin 230 V','-7 A | -92 W | DESCARGA','78 %'],
 idle:['0 W | 220 Wh','0 W | 95 Wh','0 W | 66 Wh','Sin 230 V','0 A | 0 W | REPOSO','78 %']
};
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png'};
async function setup(browser,root,profile){
 const context=await browser.newContext({...profile,serviceWorkers:'block'}),p=await context.newPage(),errors=[];
 await context.addInitScript(()=>{globalThis.WebSocket=class{constructor(){throw Error('Network disabled for graphics test')}};Object.defineProperty(document,'hidden',{get:()=>window.fixtureHidden===true})});
 await context.route('**/*',async r=>{
  const u=new URL(r.request().url());if(u.origin!=='http://energy.test')return r.abort();
  const file=path.join(root,u.pathname==='/'?'index.html':u.pathname);
  try{return r.fulfill({contentType:types[path.extname(file)]||'application/octet-stream',body:await fs.readFile(file)})}
  catch{return r.fulfill({status:404})}
 });
 p.on('pageerror',e=>errors.push(String(e)));
 await p.goto('http://energy.test/');
 return {p,context,errors};
}
const visiblePulse=(p,tone)=>p.locator('#view .ef445-pulse'+(tone?'[data-tone='+tone+']':''));
async function state(p,what,tab,stale=false,hidden=false){
 await p.evaluate(({paths,values,tab,stale,hidden})=>{
  window.fixtureHidden=hidden;
  status='MQTT CONECTADO';
  paths.forEach((topic,i)=>{const k='camper2/'+topic;data[k]=values[i];stamp[k]=Date.now()-(stale?121000:0);snapshot[k]={value:values[i],at:stamp[k],observed:true}});
  if(active!==tab)render(tab,false);else refresh();
 },{paths,values:scenarios[what],tab,stale,hidden});
}
async function settle(p){
 await p.evaluate(async()=>{
  await document.fonts.ready;
  await Promise.all([...document.querySelectorAll('#view img')].map(e=>e.decode().catch(()=>{})));
 });
 await p.waitForTimeout(330);
}
function geometry(p,tab){
 return p.evaluate(tab=>{
  const sel=tab===0?'#spityHeader,#nav,.g57sources,.g57drop,.g57reading,.g57bus,.g57battery,.g57rv,.g57art,.g57bottom,.g57out,.g57wires': '#spityHeader,#nav,.solar-page,.solar-page .device,.source-art,.pv-icon,.source-art>svg:not(.pv-icon),.v336-solar-led';
  return [...document.querySelectorAll(sel)].map(e=>[...['x','y','width','height'].map(k=>e.getBoundingClientRect()[k]),e.getAttribute('src')]);
 },tab);
}
async function pulseWidths(p,name,tab){
 const widths=await p.evaluate(()=>[...document.querySelectorAll('#view .ef445-pulse')].map(e=>{
  for(let n=e;n instanceof Element;n=n.parentElement){
   const style=getComputedStyle(n);
   if(style.display==='none'||style.visibility==='hidden')return null;
  }
  const drop=e.closest('.ef445-drop'),ps=getComputedStyle(e),bs=getComputedStyle(e.previousElementSibling);
  const base=drop?getComputedStyle(drop,'::before').width:bs.strokeWidth;
  return {light:parseFloat(ps.strokeWidth),base:parseFloat(base),lightScale:ps.vectorEffect,
    wireScale:bs.vectorEffect,short:e.hasAttribute('data-short')};
 }).filter(Boolean));
 assert(widths.length>0,name+' visible pulses for width test');
 assert(widths.every(x=>x.light>0&&x.light<=x.base+.005&&x.lightScale===x.wireScale),name+' light remains inside the cable: '+JSON.stringify(widths));
 const wanted=tab===1?(name.startsWith('iPhone')?2.6:2.4):
  ({'Windows H':3,'Windows V':3,'iPhone V':3.2,'iPhone H':2.4,'iPad V':1.55,'iPad H':2.85})[name];
 assert(widths.some(x=>x.short===(tab===1)&&Math.abs(x.light-wanted)<.02),name+' adaptive width '+wanted);
}
async function motion(p,one){
 await p.bringToFront();
 const result=await one.evaluate(async el=>{
  const phase=document.querySelector(el.getAttribute('mask').slice(4,-1)+'>g');
  const initial=getComputedStyle(phase).strokeDashoffset;
  for(let i=0;i<15;i++){
   await new Promise(resolve=>setTimeout(resolve,30));
   if(getComputedStyle(phase).strokeDashoffset!==initial)return true;
  }
  return false;
 });
 assert(result,'pulse moves');
}
(async()=>{
 const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
 const b=await engine.launch(engine===chromium?{executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:['--no-sandbox']}:undefined);
 try{
 for(const [name,profile] of profiles){
  assert(profile,name+' profile missing');
  const base=await setup(b,path.resolve(process.argv[3]),profile), reference=[];
  for(const tab of [0,1]){
   await state(base.p,'solar',tab);await settle(base.p);
   reference.push(await geometry(base.p,tab));
  }
  await base.context.close();
  const current=await setup(b,path.resolve(process.argv[2]||'.'),profile),{p}=current;
  for(const tab of [0,1]){
   await state(p,'solar',tab);await settle(p);
   const a=await geometry(p,tab),v=reference[tab];
   assert.equal(a.length,v.length);
   for(let i=0;i<a.length;i++){
    assert(a[i].slice(0,4).every((x,j)=>Math.abs(x-v[i][j])<.6),name+' geometry '+tab+' #'+i+JSON.stringify([a[i],v[i]]));
    assert.equal(a[i][4],v[i][4],name+' original graphic');
   }
   assert.equal(await p.locator('#view .g57brightarrow,#view .pvChevrons').count(),0);
   assert(await visiblePulse(p,'green').count()>0,name+' green '+tab);
   await pulseWidths(p,name,tab);
   await motion(p,visiblePulse(p,'green').first());
   if(tab===1){
    assert.equal(await visiblePulse(p,'green').count(),3);
    assert(await p.evaluate(()=>[...document.querySelectorAll('.ef445-solar-link')].every(e=>{
     const src=e.parentElement, a=src.querySelector('.pv-icon').getBoundingClientRect();
     const b=src.querySelector(':scope > svg:not(.pv-icon)').getBoundingClientRect();
     const r=e.querySelector('svg').getBoundingClientRect();
     return Math.abs((r.left+r.right-a.right-b.left)/2)<1 && Math.abs((r.top+r.bottom-a.top-a.bottom)/2)<1;
    })),name+' solar cable is attached between the two icons');
   }
  }
  await state(p,'ip22',0);
  assert.match(await p.locator('#view').innerText(),/9,31 W/);
  assert(await visiblePulse(p,'blue').count()>=2);
  assert(await visiblePulse(p,'blue').evaluateAll(nodes=>nodes.every(e=>{
   const [r,g,b]=(getComputedStyle(e).stroke.match(/\d+/g)||[]).map(Number);
   return b-r>=115&&b-g>=40;
  })),'at 9.31 W the painted core itself is blue, not just its halo');
  await pulseWidths(p,name,0);
  assert.equal(await visiblePulse(p,'orange').count(),0);
  await state(p,'discharge',0);
  assert.equal(await p.evaluate(()=>document.querySelector('#spity-discharge-wire').nextElementSibling.dataset.tone),'orange');
  assert.equal(await p.evaluate(()=>document.querySelector('#spity-charge-wire').nextElementSibling.classList.contains('ef445-pulse')),false);
  assert((await visiblePulse(p,'orange').count())>=1);
  await pulseWidths(p,name,0);
  // Pulse and casing always share the very same fitted path, including after a change of state.
  assert(await p.evaluate(()=>[...document.querySelectorAll('.g57 .ef445-pulse')].every(e=>e.getAttribute('d')===e.previousElementSibling.getAttribute('d')&&e.getAttribute('d')===e.nextElementSibling.querySelector('path').getAttribute('d'))));
  for(const tab of [0,1]){
   await state(p,'idle',tab);
   assert.equal(await visiblePulse(p).count(),0);
   await state(p,'solar',tab,true);
   assert.equal(await visiblePulse(p).count(),0);
   await state(p,'solar',tab,false,true);
   assert.equal(await visiblePulse(p).count(),0);
   await state(p,'solar',tab);
   assert(await visiblePulse(p).count()>0);
   await p.emulateMedia({reducedMotion:'reduce'});
   await p.waitForFunction(()=>energyMotion.matches);
   await p.evaluate(()=>refresh());
   await p.waitForFunction(()=>!document.querySelector('.ef445-mask animate')&&
      [...document.querySelectorAll('.ef445-mask > g')].every(e=>{
       const offset=getComputedStyle(e).strokeDashoffset;
       return !offset||parseFloat(offset)===-30;
      }),null,{timeout:3000});
   await p.emulateMedia({reducedMotion:'no-preference'});
   await p.waitForFunction(()=>!energyMotion.matches);
  }
  assert.equal(await p.evaluate(()=>{const s=energyPulse('M0 0 H10',-12,'live','orange');return /data-way="reverse"/.test(s)}),true);
   await p.evaluate(()=>refresh());
  assert(await p.evaluate(()=> {
   const phases=[...document.querySelectorAll('.ef445-mask animate')];
   return phases.length>0&&phases.every(e=>{
    const sec=parseFloat(e.getAttribute('dur'));
    const pitch=Math.abs(Number(e.getAttribute('to'))-Number(e.getAttribute('from')));
    return [2,2.5,3].includes(sec)&&Math.abs(pitch/sec-88/3)<1e-6&&pitch>40&&pitch<100;
   })&&phases.every(e=>e.getAttribute('dur')==='3s');
  }),'Solar links use 3 s, with the original travel speed');
  await state(p,'solar',0);
  assert.deepEqual(await p.evaluate(()=>[...new Set([...document.querySelectorAll('.ef445-mask animate')].map(e=>e.getAttribute('dur')))].sort()),['2.5s','2s','3s']);
  const was=p.viewportSize();
  await p.setViewportSize({width:was.height,height:was.width});
  await state(p,'solar',0);await settle(p);
  assert(await p.evaluate(()=>[...document.querySelectorAll('.g57 .ef445-pulse')].every(e=>e.getAttribute('d')===e.previousElementSibling.getAttribute('d')&&e.getAttribute('d')===e.nextElementSibling.querySelector('path').getAttribute('d'))),'fits after rotation');
  assert.deepEqual(current.errors,[]);
  console.log(name+': Inicio/Solar, geometría V4.44, impulso real, colores, reposo, caducidad, pestaña oculta y movimiento reducido');
  await current.context.close();
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});

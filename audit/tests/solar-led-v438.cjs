/* V4.38: real layout and local telemetry fixtures; network and writes stay blocked. */
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium,webkit,devices}=require('playwright');
const current=path.resolve(process.argv[2]||'.'), baseline=path.resolve(process.argv[3]||'../cam437base');
const desktop='(min-width:700px) and (orientation:landscape) and (hover:hover) and (pointer:fine)';
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png'};
const pins={mp50:[239,147,120,134],mp30:[237,147,117,134],reda:[241,147,210,104]};
const colors={on:'rgb(170, 255, 176)',off:'rgb(25, 34, 42)',stale:'rgb(105, 115, 122)'};
const near=(a,b,tol=.25)=>a.every((x,i)=>Math.abs(x-b[i])<tol);
async function setup(b,root,profile){
 const c=await b.newContext({...profile,reducedMotion:'reduce',serviceWorkers:'block'}),p=await c.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await c.route('**/*',async r=>{
  const u=new URL(r.request().url());if(u.origin!=='http://solar.test')return r.abort();
  const file=path.join(root,u.pathname==='/'?'index.html':u.pathname);
  try{return r.fulfill({contentType:types[path.extname(file)]||'application/octet-stream',body:await fs.readFile(file)})}catch{return r.fulfill({status:404})}
 });
 await p.goto('http://solar.test/');
 await p.locator('#nav > button').nth(1).waitFor();
 return {c,p,errors};
}
const go=(p,t)=>p.locator('#nav button').nth(t).evaluate(e=>e.click());
async function settle(p,t){
 await go(p,t);
 await p.evaluate(async()=>{
  await document.fonts.ready;
  await Promise.all([...document.querySelectorAll('#view img')].map(e=>e.decode().catch(()=>{})));
 });
 await p.waitForTimeout(480);
 if(t===6)await p.evaluate(()=>document.dispatchEvent(new Event('spity-settings-refreshed')));
}
const fixture=(p,states,online=true)=>p.evaluate(({states,online})=>{
 const keys=['camper2/mppt50/resumen','camper2/mppt/resumen','camper2/shunt/resumen'];
 status=online?'MQTT CONECTADO':'SIN CONEXIÓN';
 keys.forEach((key,i)=>{
  delete data[key];delete stamp[key];
  const state=states[i];if(state==='missing')return;
  data[key]=state==='off'?'0 W':'125 W';stamp[key]=Date.now()-(state==='stale'?125000:0);
 });
 render(1,false);
},{states,online});
const read=p=>p.evaluate(async()=>{
 const rect=e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]};
 return Promise.all([...document.querySelectorAll('.solar-page .source-art')].map(async e=>{
  const art=e.querySelector('svg:not(.pv-icon)'),el=e.querySelector('.v336-solar-led'),a=getComputedStyle(el,'::after'),f=getComputedStyle(el,'::before');
  const box=rect(el);const center=[box[0]+parseFloat(a.left),box[1]+parseFloat(a.top)];
  const style=getComputedStyle(art),image=new Image();
  image.src=style.backgroundImage.slice(5,-2);await image.decode();
  return {key:e.dataset.device,art:rect(art),native:[image.naturalWidth,image.naturalHeight],size:style.backgroundSize,box,center,
   dot:[parseFloat(a.width),parseFloat(a.height)],color:a.backgroundColor,glow:a.boxShadow,mask:f.backdropFilter||f.webkitBackdropFilter,
   reports:[el.dataset.on,el.dataset.fresh],value:e.nextElementSibling.querySelector('.value').textContent};
 }));
});
function hardware(items,states){
 assert.deepEqual(items.map(x=>x.key),Object.keys(pins));
 for(const [i,d] of items.entries()){
  const [uw,uh,px,py]=pins[d.key],[x,y,w,h]=d.art,k=Math.min(w/uw,h/uh);
  const mid=[x+(w-uw*k)/2+px*k,y+(h-uh*k)/2+py*k];
  const state=states[i],active=state==='on';
  assert.deepEqual(d.native,[uw,uh]);assert.equal(d.size,'contain');assert(near(d.box,d.art));
  assert(near(d.center,mid,.1),`${d.key}: ${JSON.stringify(d.center)} vs ${JSON.stringify(mid)}`);
  assert.equal(d.dot[0],d.dot[1]);assert(d.dot[0]/(uw*k)<.10);
  assert(d.center[1]+d.dot[0]/2<y+(h+uh*k)/2,'LED stays inside the original device');
  assert.equal(d.color,colors[state]);assert.equal(d.glow!=='none',active);
  assert.deepEqual(d.reports,[active?'1':'0',state==='stale'?'0':'1']);
  assert.equal(d.value,state==='stale'?'—':state==='off'?'0 W':'125 W');
  if(d.key==='reda')assert.equal(d.mask!=='none',!active);
 }
}
async function raster(p,reda,active){
 const snap=await p.screenshot();
 const center=reda.center.map(Math.round);
 const [core,halo]=await p.evaluate(async({data,center})=>{
  const img=new Image();img.src='data:image/png;base64,'+data;await img.decode();
  const canvas=Object.assign(document.createElement('canvas'),{width:img.width,height:img.height}),g=canvas.getContext('2d');g.drawImage(img,0,0);
  return [g.getImageData(...center,1,1).data.slice(0,3),g.getImageData(center[0]-7,center[1],1,1).data.slice(0,3)].map(x=>[...x]);
 },{data:snap.toString('base64'),center});
 assert.equal(core[1]-Math.max(core[0],core[2])>30,active,'actual REDARC core color');
 if(!active)assert(halo[1]-Math.max(halo[0],halo[2])<19,'no green halo from the underlying REDARC bitmap');
}
async function snapshot(p,skipLed=false){
 return p.evaluate(skip=>{
  const nodes=[...document.querySelectorAll('#spityHeader,#spityHeader *,#nav,#nav *,#view,#view *')];
  return nodes.filter(e=>!e.ownerSVGElement&&e.getBoundingClientRect().width>0&&!(skip&&e.classList.contains('v336-solar-led'))).map(e=>{
   const r=e.getBoundingClientRect(),s=getComputedStyle(e),b=getComputedStyle(e,'::before');
   return [e.tagName,e.className.baseVal||e.className,r.x,r.y,r.width,r.height,s.color,s.backgroundImage,s.transform,b.content,b.backgroundImage];
  });
 },skipLed);
}
function equalOutside(a,b,label){
 assert.equal(a.length,b.length,label);
 for(const [i,row] of a.entries()){
  const old=b[i],detail=`${label}: nodo ${i} ${row[0]} ${row[1]}`;
  assert(near(row.slice(2,6),old.slice(2,6)),detail);
  assert.deepEqual([...row.slice(0,2),...row.slice(6)],[...old.slice(0,2),...old.slice(6)],detail);
 }
}
(async()=>{
 const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
 const b=await engine.launch(engine===chromium?{executablePath:process.env.CHROME_PATH||'/tmp/chromium',args:['--no-sandbox']}:{});
 try{
 for(const [width,height] of [[1440,900],[1366,768],[1920,1080],[1024,600],[700,500]]){
  const profile={viewport:{width,height}},old=await setup(b,baseline,profile);
  await fixture(old.p,['off','off','off']);await old.p.waitForTimeout(150);
  const unchanged=await snapshot(old.p,true);await old.c.close();
  const {p,c,errors}=await setup(b,current,profile);
  assert(await p.evaluate(f=>matchMedia(f).matches,desktop));
  await fixture(p,['off','off','off']);await p.waitForTimeout(150);
  const off=await read(p);hardware(off,['off','off','off']);equalOutside(await snapshot(p,true),unchanged,`Solar ${width}×${height}`);
  if(width===1366)await raster(p,off[2],false);
  await fixture(p,['on','on','on']);const on=await read(p);hardware(on,['on','on','on']);
  if(width===1366)await raster(p,on[2],true);
  await fixture(p,['on','off','stale']);hardware(await read(p),['on','off','stale']);
  await fixture(p,['missing','missing','missing']);const missing=await read(p);hardware(missing,['stale','stale','stale']);
  if(width===1366)await raster(p,missing[2],false);
  await fixture(p,['on','on','on'],false);hardware(await read(p),['stale','stale','stale']);
  await p.setViewportSize({width:1640,height:875});await p.waitForTimeout(120);
  await fixture(p,['on','on','on']);hardware(await read(p),['on','on','on']);
  await p.setViewportSize({width,height});await p.waitForTimeout(120);
  const back=await read(p);hardware(back,['on','on','on']);
  assert(back.every((d,i)=>near(d.center,on[i].center,.2)));assert.deepEqual(errors,[]);
  console.log(`✓ ${engine.name()} ${width}×${height}: los tres LED permanecen anclados; actividad, cero y caducidad; sin cambios en el resto de Solar`);
  await c.close();
 }
 if(!process.env.TARGET_ONLY)for(const [name,profile,tabs] of [
  ['PC horizontal',{viewport:{width:1366,height:768}},[0,2,3,4,5,6,7]],
  ['PC vertical',{viewport:{width:900,height:1440}},[0,1,2,3,4,5,6,7]],
  ...[['iPhone',devices['iPhone 13']],['iPad',devices['iPad Pro 11']]].flatMap(([n,d])=>[
   [n+' vertical',d,[0,1,2,3,4,5,6,7]],
   [n+' horizontal',{...d,viewport:{width:d.viewport.height,height:d.viewport.width}},[0,1,2,3,4,5,6,7]]
  ])]){
  const collect=async root=>{
   const {p,c,errors}=await setup(b,root,profile),shots=[];
   for(const t of tabs){await settle(p,t);shots.push(await snapshot(p))}
   assert.deepEqual(errors,[]);await c.close();return shots;
  };
  const old=await collect(baseline),next=await collect(current);
  for(const [i,t] of tabs.entries())equalOutside(next[i],old[i],`${name}, vista ${t}`);
  console.log(`✓ ${engine.name()} ${name}: ${tabs.length} pantallas comparadas con V4.37`);
 }
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});

/* V4.36 regression. All traffic is intercepted; no physical control actions. */
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium,webkit,devices}=require('playwright');
const current=path.resolve(process.argv[2]||'.'), baseline=path.resolve(process.argv[3]||'../cam435base');
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png'};
const fine='(min-width:700px) and (orientation:landscape) and (hover:hover) and (pointer:fine)';
const properties=[['voltage',2429],['current',1234],['power',675],['energy',123456],['fre',50],['temp',19]];
const expected=['242.9 V','1.234 A','67.5 W','123.456 kWh','50 Hz','19 °C'];
const blank=['— V','— A','— W','— kWh','— Hz','— °C'];
const names=['TENSIÓN','INTENSIDAD','POTENCIA','CONSUMO','FRECUENCIA','TEMPERATURA'];
const get=p=>p.evaluate(()=>{
  const q=(s,r=document)=>r.querySelector(s), all=(s,r=document)=>[...r.querySelectorAll(s)];
  const rect=e=>{const b=e.getBoundingClientRect();return ['x','y','width','height'].map(k=>+b[k].toFixed(2))};
  const css=(e,p)=>getComputedStyle(e,p);
  const a=q('.gp47-art'), [l1,l2,m,g]=all('.gp47-art > button:is(.ew6,.meter49-state,.garage53)');
  const v=all('.gp47-value'),n=q('#nav');
  const bg=e=>css(e).backgroundImage;
  const meterAction=q('.v156-action',m),dot=css(meterAction,'::before'),garageImage=css(g,'::before');
  const pic=(e)=>{const a=css(e,'::before');return [a.width,a.height,a.backgroundSize,a.maskImage,a.clipPath,a.borderRadius]};
  return {frame:['#spityHeader','#view','#nav'].map(s=>rect(q(s))),nav:all('button',n).map(e=>[rect(e),bg(e),e.classList.contains('active')]),
    header:css(q('#spityHeader')).position, zoom:css(q('#view')).getPropertyValue('zoom')||'1',
    art:rect(a), layout:[l1,l2,m,g].map(rect), actions:[l1,l2,m,g].map(e=>rect(q('.v156-action',e))),
    measures:v.map(e=>[rect(e),e.textContent,JSON.parse(css(e,'::before').content),bg(e),css(e).zIndex]),
    light:[l1,l2].map(e=>{const p=css(e,'::before');return [p.backgroundImage,p.backgroundSize,p.width,p.height]}),
    titles:[...all('.dom83label').map(e=>[e.textContent,css(e).color]),[JSON.parse(css(a,'::before').content),css(a,'::before').color]],
    meter:[m.dataset.status,bg(m),css(q('.v152meter')).filter,q('.v156-screen').innerText],
    garage:[css(g,'::before').backgroundImage,css(g,'::before').backgroundSize,css(g,'::before').clipPath,
      css(q('.v164garage')).display,JSON.parse(css(g,'::after').content==='none'?css(q('.dom83note'),'::after').content:css(g,'::after').content),g.disabled],
    blocked:[l1,l2,m,g].map(e=>e.disabled),
    pictures:[l1,l2,g].map(pic), meterPic:rect(q('.v152meter')),
    valueFonts:v.map(e=>[parseFloat(css(e).fontSize),parseFloat(css(e,'::before').fontSize)]),
    buttonColors:[l1,l2,m,g].map(e=>bg(q('.v156-action',e))),
    outlines:[l1,l2,m,g].map(e=>[css(e).borderColor,css(e).boxShadow]),
    meterCut:css(q('.v152meter')).clipPath,
    meterLabel:JSON.parse(css(meterAction,'::after').content),
    meterDot:[dot.content,dot.backgroundColor,dot.boxShadow],
    garageFrame:[garageImage.boxShadow,garageImage.borderWidth,garageImage.maskComposite],
    actionHits:[l1,l2,m,g].map(e=>{const [x,y,w,h]=rect(q('.v156-action',e));return document.elementFromPoint(x+w/2,y+h/2)?.closest('button')===e}),
    measureFit:v.map(e=>e.scrollWidth<=e.clientWidth+1)};
});
const geom=d=>[d.frame,d.nav.map(x=>x[0]),d.art,d.layout,d.actions,d.measures.map(x=>x[0])];
async function setup(b,root,profile,mock=false){
 const c=await b.newContext({...profile,reducedMotion:'reduce',serviceWorkers:'block'});let state='on',writes=0;
 if(mock)await c.addInitScript(()=>localStorage.setItem('camperTuyaKey','test-only-no-real-secret'));
 await c.route('**/*',async r=>{
  const u=new URL(r.request().url());
  if(u.hostname==='autocaravana-api.spitermam.workers.dev'&&mock){
   if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*'}});
   if(r.request().method()!=='GET'){writes++;return r.abort();}
   const value=u.pathname==='/tuya/garage'?{online:true}:
     {success:true,propiedades:{properties:[['switch',state==='on'],...properties].map(([code,value])=>({code,value}))}};
   return r.fulfill({status:state==='offline'?503:200,json:value,headers:{'Access-Control-Allow-Origin':'*'}});
  }
  if(u.hostname!=='spity.test')return r.abort();
  const file=path.join(root,u.pathname==='/'?'index.html':u.pathname);
  try{return r.fulfill({contentType:types[path.extname(file)]||'application/octet-stream',body:await fs.readFile(file)});}catch{return r.fulfill({status:404})}
 });
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 if(mock)await p.clock.install();
 await p.goto('http://spity.test/');
 await p.locator('#nav > button').nth(5).waitFor();
 return {c,p,errors,setState:s=>state=s,writes:()=>writes};
}
const go=(p,t)=>p.locator('#nav button').nth(t).evaluate(e=>e.click());
async function compare(p){
 return p.evaluate(()=>{
  const nums=e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(n=>+n.toFixed(2))};
  return [...document.querySelectorAll('#spityHeader, #spityHeader *, #nav, #nav *, #view, #view *')].filter(e=>!e.ownerSVGElement&&e.getBoundingClientRect().width>0).map(e=>{
   const s=getComputedStyle(e),b=getComputedStyle(e,'::before');
   return [e.tagName,e.className.baseVal||e.className,...nums(e),s.color,s.backgroundImage,s.transform,b.content,b.backgroundImage];
  });
 });
}
(async()=>{
 const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
 const b=await engine.launch(engine===chromium?{executablePath:process.env.CHROME_PATH,args:['--no-sandbox']}:undefined);
 try{
 for(const [w,h] of [[1440,900],[1366,768],[1024,600],[700,500]]){
  const old=await setup(b,baseline,{viewport:{width:w,height:h}},true);
  await go(old.p,5);
  await old.p.waitForFunction(()=>document.querySelector('.meter49-state')?.dataset.status==='on');
  const prev=await get(old.p); await old.c.close();
  const {p,c,errors,setState,writes}=await setup(b,current,{viewport:{width:w,height:h}},true);
  assert(await p.evaluate(f=>matchMedia(f).matches,fine));
  await go(p,5);
  await p.waitForFunction(()=>document.querySelector('.meter49-state')?.dataset.status==='on'&&!document.querySelector('.garage53')?.disabled);
  const d=await get(p),[l1,l2,m,g]=d.layout;
  assert(l1[0]+l1[2]<m[0]&&m[0]+m[2]<g[0]);
  assert(Math.abs(l1[0]+g[0]+g[2]-w)<1);
  assert(l1[0]<42&&w-g[0]-g[2]<42,'uses full width with symmetric margins');
  assert.deepEqual(l1.slice(2),l2.slice(2));assert.deepEqual(d.light[0],d.light[1]);assert.equal(d.light[0][1],'contain');
  for(const [i,a] of d.actions.entries()){
   const x=d.layout[i];assert(Math.abs(a[0]+a[2]/2-x[0]-x[2]/2)<.3);assert(a[3]>=44);
   assert(a[1]+a[3]<d.frame[2][1]);assert.deepEqual(a.slice(2),d.actions[0].slice(2));
  }
  assert(d.actions.slice(1).every(a=>Math.abs(a[1]-d.actions[1][1])<.3),'three lower actions share a baseline');
  assert.deepEqual(d.frame,prev.frame);assert.deepEqual(d.layout,prev.layout);
  assert.deepEqual(d.measures,prev.measures);assert.deepEqual(d.light,prev.light);
  assert.deepEqual(d.measures.map(x=>x[1]),expected);assert.deepEqual(d.measures.map(x=>x[2]),names);
  assert(d.measures.every(([r,, ,bg,z])=>r[0]>m[0]&&r[0]+r[2]<m[0]+m[2]&&r[1]+r[3]<d.actions[2][1]&&bg!=='none'&&z==='2'));
  assert.equal(d.garage[0],'url("http://spity.test/garage.webp")');assert.deepEqual(d.garage.slice(1,5),['contain','none','none','Ilustración · posición desconocida']);
  assert(d.titles.every(x=>x[1]==='rgb(255, 219, 131)'));
  assert(d.nav[5][2]&&d.nav[5][1].includes('34, 184, 255')); assert.equal(d.header,'fixed');assert.equal(d.zoom,'1');
  assert.deepEqual(d.meterPic,prev.meterPic);assert.match(d.meterCut,/3\.5% 41%/);
  assert(Math.abs(d.meterPic[2]/d.meterPic[3]-488/219)<.03,'no meter distortion');
  assert.deepEqual(d.valueFonts,prev.valueFonts);
  assert(d.measureFit.every(Boolean));
  assert.deepEqual(d.pictures.slice(0,2),prev.pictures.slice(0,2));assert.deepEqual(d.pictures[0],d.pictures[1]);assert(d.pictures[0][3].includes('data:image/svg+xml'));
  assert(Math.abs(parseFloat(d.pictures[0][0])/parseFloat(d.pictures[0][1])-196/133)<.02);
  assert(Math.abs(parseFloat(d.pictures[2][0])/parseFloat(d.pictures[2][1])-435/278)<.02);
  assert(parseFloat(d.pictures[2][0])>parseFloat(prev.pictures[2][0]),'garage artwork slightly larger');
  assert.equal(d.pictures[2][2],'contain');assert.match(d.pictures[2][3],/linear-gradient/);
  assert.deepEqual(d.pictures[2].slice(4),['none','0px']);
  assert.deepEqual(d.garageFrame.slice(0,2),['none','0px']);assert.match(d.garageFrame[2],/^intersect(, intersect)?$/);
  assert(d.outlines.every(([edge,inside])=>edge==='rgb(255, 213, 134)'&&inside.includes('201, 151, 76')));
  assert.equal(d.buttonColors[2],d.buttonColors[3]);assert(d.buttonColors[2].includes('239, 189, 72'));
  assert.equal(d.meterLabel,'ON · APAGAR');assert.equal(d.meterDot[1],'rgb(77, 255, 94)');assert.match(d.meterDot[2],/7px 2px/);
  assert(d.actionHits[2]&&d.actionHits[3],'enabled controls keep their clickable target');
  assert.deepEqual(d.nav.map(x=>x[0]),prev.nav.map(x=>x[0]));
  assert.deepEqual(d.nav.filter(x=>!x[2]),prev.nav.filter(x=>!x[2]));
  if(process.env.SHOTS)await p.screenshot({path:`/tmp/dom436-${engine.name()}-${w}-on.png`});
  setState('off'); await p.clock.fastForward(31000);
  await p.waitForFunction(()=>document.querySelector('.meter49-state')?.dataset.status==='off');
  const off=await get(p);
  assert.deepEqual(geom(d),geom(off));assert.deepEqual(off.measures.map(x=>x[1]),[...blank.slice(0,3),'123.456 kWh',...blank.slice(4)]);
  assert(off.meter[1].includes('23, 57, 84'));assert.equal(off.meter[2],'grayscale(1)');assert.equal(off.meter[3],'SMART METER');
  assert.equal(off.buttonColors[2],d.buttonColors[2]);
  assert.equal(off.meterLabel,'OFF · ENCENDER');assert.equal(off.meterDot[1],'rgb(119, 127, 135)');assert.doesNotMatch(off.meterDot[2],/7px 2px/);
  if(process.env.SHOTS)await p.screenshot({path:`/tmp/dom436-${engine.name()}-${w}-off.png`});
  setState('offline'); await p.clock.fastForward(31000);
  await p.waitForFunction(()=>document.querySelector('.meter49-state')?.dataset.status==='unknown');
  const disconnected=await get(p);assert.deepEqual(geom(off),geom(disconnected));assert(disconnected.blocked.every(Boolean));
  assert.deepEqual(disconnected.measures.map(x=>x[1]),blank);
  assert(disconnected.buttonColors.every(x=>x.includes('84, 69, 44')));
  assert.equal(disconnected.meterDot[0],'none');assert.equal(disconnected.meterLabel,'TUYA · SIN CONEXIÓN');
  if(process.env.SHOTS)await p.screenshot({path:`/tmp/dom436-${engine.name()}-${w}-offline.png`});
  await p.setViewportSize({width:h,height:w}); await p.clock.runFor(450);
  assert.equal(await p.evaluate(f=>matchMedia(f).matches,fine),false);
  await p.setViewportSize({width:w,height:h}); await p.clock.runFor(750);
  assert.deepEqual(geom(await get(p)),geom(d));assert.equal(writes(),0);assert.deepEqual(errors,[]);
  console.log(`✓ ${engine.name()} ${w}×${h}: tres columnas, seis lecturas, apagado/sin datos, marco estable y rotación, sin órdenes`);
  await c.close();
 }
 if(!process.env.TARGET_ONLY)for(const [name,profile,tabs] of [
  ['PC horizontal',{viewport:{width:1366,height:768}},[0,1,2,3,4,6,7]],
  ['PC vertical',{viewport:{width:900,height:1440}},[0,1,2,3,4,5,6,7]],
  ...[['iPhone',devices['iPhone 13']],['iPad',devices['iPad Pro 11']]].flatMap(([n,d])=>[
   [n+' vertical',d,[0,1,2,3,4,5,6,7]],
   [n+' horizontal',{...d,viewport:{width:d.viewport.height,height:d.viewport.width}},[0,1,2,3,4,5,6,7]]
  ])]){
  const snap=async(root)=>{
   const {p,c,errors}=await setup(b,root,profile);
   const out=[];
   for(const tab of tabs){
    await go(p,tab);
    await p.evaluate(async()=>{
     await document.fonts.ready;
     await Promise.all([...document.querySelectorAll('#view img')].map(e=>e.decode().catch(()=>{})));
    });
    await p.waitForTimeout(500);
    if(tab===6)await p.evaluate(()=>document.dispatchEvent(new Event("spity-settings-refreshed")));
    out.push(await compare(p));
   }
   assert.deepEqual(errors,[]);await c.close();return out;
  };
  const old=await snap(baseline),next=await snap(current);
  for(const [i,t] of tabs.entries()){
   assert.equal(next[i].length,old[i].length,`${name} en pestaña ${t}`);
   for(const [j,row] of next[i].entries()){
    const prior=old[i][j], detail=`${name}, pestaña ${t}, nodo ${j} ${row[0]} ${row[1]}`;
    assert.deepEqual([...row.slice(0,2),...row.slice(6)],[...prior.slice(0,2),...prior.slice(6)],detail);
    for(let k=2;k<6;k++)assert(Math.abs(row[k]-prior[k])<.25,`${detail}: diferencia geométrica ${row[k]} vs ${prior[k]}`);
   }
  }
  console.log(`✓ ${engine.name()} ${name}: ${tabs.length} pantallas comparadas con V4.35, sin cambios de geometría ni estilos comprobados`);
 }
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});

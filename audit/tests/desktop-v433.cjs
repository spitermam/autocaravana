/* V4.33 desktop layout regression: local files only, no MQTT/worker traffic. */
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const root=path.resolve(process.argv[2]||'.');
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png'};
(async()=>{
 const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
 const b=await engine.launch(engine===chromium?{executablePath:process.env.CHROME_PATH||undefined,args:['--no-sandbox']}:undefined);
 try{
 for(const [w,h] of [[1440,900],[1366,768],[900,1440]]){
   const c=await b.newContext({viewport:{width:w,height:h},reducedMotion:'reduce',serviceWorkers:'block'});
   await c.route('**/*',async r=>{
     const u=new URL(r.request().url());if(u.hostname!=='spity-desktop.test')return r.abort();
     const f=path.join(root,u.pathname==='/'?'index.html':u.pathname);
     try{return await r.fulfill({contentType:types[path.extname(f)]||'application/octet-stream',body:await fs.readFile(f)})}
     catch{return r.fulfill({status:404})}
   });
   const p=await c.newPage(),errors=[];p.on('pageerror',err=>errors.push(err.message));
   await p.goto('http://spity-desktop.test/');
   assert(await p.evaluate(()=>matchMedia('(hover:hover) and (pointer:fine)').matches));
   await p.waitForFunction(()=>document.querySelectorAll('#nav button').length===8);
   const get=()=>p.evaluate(()=>{
     const rect=e=>{const z=e.getBoundingClientRect();return ['x','y','width','height'].map(k=>+z[k].toFixed(2))};
     const q=s=>document.querySelector(s),h=q('#spityHeader'),n=q('#nav'),v=q('#view');
     const primary=rect(h),menu=rect(n),view=rect(v);
     const btn=[...n.querySelectorAll('button')].map(e=>[...rect(e),e.classList.contains('active')?null:getComputedStyle(e).backgroundImage]);
     const cards=[...v.querySelectorAll('.g57bottom > .g57frame')].map(rect);
     const castle=q('#view .g57mota-only')?.getBoundingClientRect();
     return {primary,menu,view,btn,cards,castle:castle?.width??0,scroll:[v.clientHeight,v.scrollHeight],pageW:document.documentElement.scrollWidth,
             solid:getComputedStyle(h).backgroundImage,zoom:getComputedStyle(v).zoom,bodyW:innerWidth};
   });
   let canonical;
   for(let tab=0;tab<8;tab++){
     await p.locator('#nav button').nth(tab).evaluate(e=>e.click());await p.waitForTimeout(300);
     const start=await get();
     const layout=v=>[v.primary,v.menu,v.view,v.btn.map(e=>e.slice(0,4)),v.solid];
     if(!canonical)canonical=layout(start);
     assert.deepEqual(layout(start),canonical,`${w}×${h} mismo marco en pestaña ${tab}`);
     assert.equal(start.btn.filter(e=>e[2]>0&&e[3]>0).length,7,'seven visible menu buttons');
     const inactive=start.btn.filter(e=>e[4]!==null).map(e=>e[4]);
     assert(inactive.every(v=>v===inactive[0]));
     assert.equal(start.primary[0],start.menu[0]);assert.equal(start.view[0],start.menu[0]);
     assert.equal(start.primary[2],start.menu[2]);assert.equal(start.view[2],start.menu[2]);
     assert(start.view[1]+start.view[3]<=start.menu[1]);assert.equal(start.pageW,start.bodyW);
     if(tab===0){
       assert.equal(start.cards.length,2);
       for(const card of start.cards){assert(card[1]+card[3]<=start.menu[1]-1,`Inicio cubierto en ${w}×${h} (${card})`);}
       assert(start.castle>0,'castillo visible');
     }
     await p.evaluate(()=>{stamp['camper2/bateria/soc']=Date.now();data['camper2/bateria/soc']='98 %';refresh()});
     await p.waitForTimeout(100);
     assert.deepEqual(layout(await get()),canonical,'a refresh does not resize the frame');
     await p.setViewportSize({width:h,height:w});await p.waitForTimeout(420);
     const turned=layout(await get());await p.waitForTimeout(400);assert.deepEqual(layout(await get()),turned);
     await p.setViewportSize({width:w,height:h});await p.waitForTimeout(460);assert.deepEqual(layout(await get()),canonical,'restore after rotation');
   }
   assert.deepEqual(errors,[]);
   console.log(`✓ ${engine.name()} ${w}×${h}: ocho pantallas, marco común, Inicio visible y giros estables`);
   await c.close();
 }
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});

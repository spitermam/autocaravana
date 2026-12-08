/* NODE_PATH must expose Playwright. CHROME_PATH optionally selects a Chromium binary.
   Pass local repository directories; all real network requests are blocked. */
const {chromium, webkit, devices} = require('playwright');
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const [reference, candidate, out='audit/reference'] = process.argv.slice(2);
const origins=new Map([['http://spity-reference.test',reference],['http://spity-candidate.test',candidate]]);
const types={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.webmanifest':'application/manifest+json'};
const modes=[
 ['iphone-vertical',devices['iPhone 13'],390,844],
 ['iphone-horizontal',devices['iPhone 13'],844,390],
 ['ipad-vertical',devices['iPad Pro 11'],834,1194],
 ['ipad-horizontal',devices['iPad Pro 11'],1194,834],
 ['pc-vertical',{},900,1440],
 ['pc-horizontal',{},1440,900],
];
const tabs=['inicio','solar','bateria','truma','historico','domotica','ajustes','aire'];
const run=async()=>{
 const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
 const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROME_PATH||undefined,args:['--no-sandbox']}:{});
 const results=[];
 try{
 for(const [mode,device,width,height] of modes){
  if(process.env.SPITY_PROFILE && !mode.startsWith(process.env.SPITY_PROFILE))continue;
  const ctx=await browser.newContext({...device,viewport:{width,height},screen:{width,height},reducedMotion:'reduce',timezoneId:'Europe/Madrid',serviceWorkers:'block'});
  await ctx.route('**/*',async route=>{
    const url=new URL(route.request().url()),root=origins.get(url.origin);
    if(!root)return route.abort();
    const file=path.join(root,url.pathname==='/'?'index.html':url.pathname);
    try{return await route.fulfill({contentType:types[path.extname(file)]||'application/octet-stream',body:await fs.readFile(file)})}
    catch{return route.fulfill({status:404,body:'Not found'})}
  });
  await ctx.addInitScript(()=>{Element.prototype.scrollIntoView=()=>{};});
  const errors=[];
  async function freshPage(){const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));return p;}
  let page=await freshPage();
  async function open(origin){
    await page.goto(origin,{waitUntil:'load'});
    await page.waitForFunction(()=>document.documentElement.style.getPropertyValue('--by252-top'),null,{polling:50,timeout:5000});
    await page.locator('#nav button').nth(7).waitFor({state:'attached'});
    await page.addStyleTag({content:'*,*::before,*::after{animation-play-state:paused!important;transition:none!important} .spity-version{visibility:hidden!important}'});
  }
  async function snapshot(p){
    return p.evaluate(async()=>{
      await Promise.all([...document.images].map(x=>x.decode().catch(()=>{})));
      const rect=e=>{const r=e.getBoundingClientRect();return ['x','y','width','height'].map(k=>Math.round(r[k]*10)/10)};
      const box=e=>{const s=getComputedStyle(e);return [e.tagName,e.classList.value,rect(e),s.display,s.visibility,s.color,s.backgroundColor,s.borderColor,s.boxShadow,s.fontSize,s.transform]};
      const el=[...document.querySelectorAll('header,#nav,#nav button,#view,#view > *,#view .panel,#view .g57frame,#view .g57bus,#view .g57bus svg,#view .g57wires,#view .g57out,#view img,#view .g57mota-only')].filter(e=>e.getBoundingClientRect().width>0);
      return {elements:el.map(box),images:[...document.querySelectorAll('#view img')].map(e=>[(()=>{const src=e.getAttribute('src');if(e.dataset.led==='off'&&['reda','ip22'].includes(e.alt))return 'off-variant:'+e.alt;if(!src?.startsWith('data:'))return src;let hash=2166136261;for(let i=0;i<src.length;i++)hash=Math.imul(hash^src.charCodeAt(i),16777619);return 'data:'+src.length+':'+(hash>>>0).toString(16)})(),e.complete,e.naturalWidth]),wires:[...document.querySelectorAll('.g57desktopwires path[d],.g57out path[d]')].map(e=>e.getAttribute('d').replace(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi,v=>String(Math.round(Number(v)*10)/10))),scroll:[document.documentElement.scrollWidth,innerWidth],tabs:document.querySelectorAll('#nav button').length};
    });
  }
  const snapshots=[];
  await open('http://spity-reference.test/');
  for(const [i,name] of tabs.entries()){
   await page.locator('#nav button').nth(i).evaluate(b=>b.click());
   await page.waitForTimeout(410);
   const expected=await snapshot(page);
   assert.equal(expected.tabs,8,mode+': eight tabs');
   if(out!=='-'){
    const dir=path.join(out,name);await fs.mkdir(dir,{recursive:true});
    await fs.writeFile(path.join(dir,mode+'.json'),JSON.stringify(expected));
    if(process.env.CAPTURE==='1')await page.screenshot({path:path.join(dir,mode+'.png'),animations:'disabled',timeout:15000});
   }
   snapshots.push(expected);
   results.push([mode,name]);
  }
  if(candidate){
    await page.close();
    page=await freshPage();const cur=page;
    await open('http://spity-candidate.test/');
    for(const [i,name] of tabs.entries()){
      await cur.locator('#nav button').nth(i).evaluate(b=>b.click());
      await cur.waitForTimeout(410);
      const expected=snapshots[i],result=await snapshot(cur);
      for(const part of ['elements','images','wires','scroll','tabs'])if(JSON.stringify(expected[part])!==JSON.stringify(result[part])){
        const j=Array.isArray(expected[part])?expected[part].findIndex((e,j)=>JSON.stringify(e)!==JSON.stringify(result[part]?.[j])):-1;
        throw Error(JSON.stringify({mode,name,part,j,expected:expected[part]?.[j],actual:result[part]?.[j]}));
      }
    }
    await cur.locator('#nav button').first().evaluate(b=>b.click());
    await cur.waitForTimeout(450);
    const before=await snapshot(cur);
    await cur.evaluate(()=>{stamp['camper2/bateria/soc']=Date.now();data['camper2/bateria/soc']='53 %';refresh()});
    const after=await snapshot(cur);
    for(const k of ['wires','scroll'])assert.deepEqual(before[k],after[k],mode+': Home telemetry '+k);
    const geom=a=>a.elements.filter(e=>/g57(bus|out|wires)|v325-battery/.test(e[1])).map(e=>e[2]);
    assert.deepEqual(geom(before),geom(after),mode+': Home geometry after telemetry');
    for(const tab of process.env.SPITY_STATIC==='1'?[]:[0,1,2,3,4,5,6,7]){
     await cur.locator('#nav button').nth(tab).evaluate(b=>b.click());
     await cur.waitForTimeout(420);
     const start=await snapshot(cur);
     const turn=async (w,h)=>{
       await cur.setViewportSize({width:w,height:h});
       if(process.env.SPITY_ORIENTATION_EVENT==='1'){
         await cur.waitForFunction(([w,h])=>innerWidth===w&&innerHeight===h,[w,h],{polling:50});
         await cur.evaluate(()=>window.dispatchEvent(new Event('orientationchange')));
       }
     };
     await turn(height,width);
     await cur.waitForTimeout(480);
     const turned=await snapshot(cur);
     await cur.waitForTimeout(520);
     assert.deepEqual(await snapshot(cur),turned,mode+': stable after turn '+tabs[tab]);
     await turn(width,height);
     await cur.waitForTimeout(480);
     assert.deepEqual(await snapshot(cur),start,mode+': restored after turn '+tabs[tab]);
    }
  }
  assert.deepEqual(errors,[],mode+': no JS errors');
  await ctx.close();
  console.log(mode+': 8 pantallas'+(candidate?(process.env.SPITY_STATIC==='1'?', telemetría':', telemetría y rotación'):'')+' ✓');
 }
 }finally{await browser.close()}
 console.log(results.length+' referencias evaluadas');
};
run().catch(e=>{console.error(e);process.exitCode=1});

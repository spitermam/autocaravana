/* Compare V4.39 to the approved V4.38. External network is blocked. */
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium,webkit,devices}=require('playwright');
const [candidate,base]=process.argv.slice(2).map(p=>path.resolve(p));
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png'};
const profiles=[
 ['iPhone vertical',{...devices['iPhone 13']}],
 ['iPhone horizontal',{...devices['iPhone 13 landscape']}],
 ['iPad vertical',{...devices['iPad Mini']}],
 ['iPad horizontal',{...devices['iPad Mini landscape']}],
 ['ordenador vertical',{viewport:{width:1080,height:1440}}],
 ['ordenador horizontal',{viewport:{width:1440,height:900}}]
];
async function sample(browser,root,profile){
 const c=await browser.newContext({...profile,serviceWorkers:'block',reducedMotion:'reduce'});
 try{
  await c.route('**/*',async r=>{
   const u=new URL(r.request().url());if(u.hostname!=='spity-layout.test')return r.abort();
   const file=path.join(root,u.pathname==='/'?'index.html':u.pathname);
   try{return await r.fulfill({contentType:mime[path.extname(file)]||'application/octet-stream',body:await fs.readFile(file)})}catch{return r.fulfill({status:404})}
  });
  const page=await c.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.goto('http://spity-layout.test/');
  await page.waitForFunction(()=>typeof spityAlertEngine==="function");
  const out=[];
  for(let tab=0;tab<8;tab++){
   out.push(await page.evaluate(async tab=>{
    render(tab,false);refresh();await document.fonts.ready;
    await Promise.all([...document.querySelectorAll('#spityHeader img, #view img')].map(i=>i.decode().catch(()=>{})));
    for(let i=0;i<5;i++)await new Promise(r=>requestAnimationFrame(r));
    const elements=[...document.querySelectorAll('#spityHeader,#spityHeader *,#nav,#nav *,#view,#view *')];
    return elements.filter(e=>!e.ownerSVGElement&&e.getBoundingClientRect().width>0).map(e=>{
     const r=e.getBoundingClientRect(),s=getComputedStyle(e),b=getComputedStyle(e,'::before');
     return [e.tagName,e.className?.baseVal??e.className,[r.x,r.y,r.width,r.height].map(n=>Math.round(n*10)/10),s.color,s.backgroundImage,s.transform,b.content,b.backgroundImage];
    });
   },tab));
  }
  assert.deepEqual(errors,[]);
  return out;
 }finally{await c.close()}
}
(async()=>{
 const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
 const b=await engine.launch(engine===chromium?{executablePath:process.env.CHROME_PATH,args:['--no-sandbox']}:undefined);
 try{
  for(const [name,profile] of profiles){
   const old=await sample(b,base,profile),next=await sample(b,candidate,profile);
   for(let tab=0;tab<8;tab++){assert.equal(next[tab].length,old[tab].length,name+" tab "+tab);for(let n=0;n<next[tab].length;n++) assert.deepEqual(next[tab][n],old[tab][n],name+" tab "+tab+" node "+n);}
   console.log(engine.name()+': '+name+' pasó las 8 vistas');
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e.message.slice(0,6000));process.exitCode=1});

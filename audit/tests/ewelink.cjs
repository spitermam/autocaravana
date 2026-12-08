/* Exercises the app entry point with a loopback response, never a real credential or endpoint. */
const {chromium,webkit,devices}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const root=path.resolve(process.argv[2]||'.');
(async()=>{
 const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
 const b=await engine.launch(engine===chromium?{executablePath:process.env.CHROME_PATH||undefined,args:['--no-sandbox']}:undefined);
 try{
  const c=await b.newContext({...devices['iPhone 13'],serviceWorkers:'block'});
  const calls=[];
  let reject=false;
  await c.addInitScript(()=>{
    localStorage.setItem('vi_spity_ewelink_key','fixture-only');
    let t=Date.now();
    const NativeDate=Date;window.Date=class extends NativeDate{constructor(...a){super(...(a.length?a:[t]));}static now(){return t}};
    window.advanceTestTime=n=>{t+=n};
    window.pollers=[];const si=setInterval;
    window.setInterval=(cb,ms,...a)=>{if(ms===30000)pollers.push(cb);return si(cb,ms,...a)};
  });
  await c.route('**/*',async r=>{
    const req=r.request(),url=new URL(req.url());
    if(url.origin==='https://autocaravana-ewelink.spitermam.workers.dev'){
      const hdr={'access-control-allow-origin':'*','access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'POST, OPTIONS'};
      if(req.method()==='OPTIONS')return r.fulfill({status:204,headers:hdr});
      const data=req.postDataJSON();calls.push(data.action);
      return r.fulfill({status:reject?403:200,contentType:'application/json',headers:hdr,body:JSON.stringify({ok:true,connected:true,confirmed:true,lights:[{channel:0,state:'off'},{channel:1,state:'on'}]})});
    }
    if(url.hostname!=='spity-ew.test')return r.abort();
    const name=url.pathname==='/'?'index.html':url.pathname.slice(1);
    const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png'};
    try{return await r.fulfill({contentType:mime[path.extname(name)]||'application/octet-stream',body:await fs.readFile(path.join(root,name))})}catch{return r.fulfill({status:404})}
  });
  const p=await c.newPage(),errors=[];p.on('pageerror',err=>errors.push(err.message));
  await p.goto('http://spity-ew.test/');
  await p.evaluate(()=>pollers.forEach(cb=>cb()));
  assert.deepEqual(calls,[],'no polling from Inicio');
  await p.evaluate(()=>render(5,false));
  await p.locator('button[data-ew6="1"][data-state="on"]').waitFor({state:'attached'});
  assert.equal(await p.locator('button[data-ew6="0"]').getAttribute('data-state'),'off');
  assert.deepEqual(calls,['state'],'one request on entering Domótica');
  await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  await p.waitForTimeout(100);
  assert.deepEqual(calls,['state'],'fresh state needs no extra request on foreground');
  reject=true;
  await p.evaluate(()=>{advanceTestTime(31000);pollers.forEach(cb=>cb())});
  await p.waitForFunction(()=>document.querySelector('.ew6note')?.textContent.includes('clave rechazada'));
  assert.equal(await p.evaluate(()=>localStorage.getItem('vi_spity_ewelink_key')),'fixture-only','403 does not erase the saved key');
  await p.evaluate(()=>{advanceTestTime(31000);pollers.forEach(cb=>cb())});
  await p.waitForTimeout(100);
  assert.deepEqual(calls,['state','state'],'no retries with rejected key in the same session and no control calls');
  assert.deepEqual(errors,[]);
  console.log('✓ '+engine.name()+': eWeLink consulta visible, estado por canal, reanudación, rechazo sin borrar credencial ni órdenes');
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});

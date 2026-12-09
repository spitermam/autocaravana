/* App entry point, loopback files and fake MQTT only. No physical commands. */
const {chromium,webkit,devices}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const http=require('node:http');
const path=require('node:path');
const root=path.resolve(process.argv[2]||'.');
(async()=>{
 const server=http.createServer(async(req,res)=>{
   const u=new URL(req.url,'http://127.0.0.1');
   const file=path.join(root,u.pathname==='/'?'index.html':u.pathname),ext=path.extname(file);
   try{res.setHeader('content-type',{'.html':'text/html; charset=utf-8','.js':'application/javascript','.mjs':'application/javascript','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png'}[ext]||'application/octet-stream');res.end(await fs.readFile(file));}catch{res.statusCode=404;res.end();}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROME_PATH,args:['--no-sandbox']}:{});
  for(const [w,h] of [[390,844],[1440,900]]){
   const context=await browser.newContext({...w<450||h<450?devices['iPhone 13']:w===810||h===810?devices['iPad (gen 7)']:{},viewport:{width:w,height:h},screen:{width:w,height:h},deviceScaleFactor:1,timezoneId:'Europe/Madrid',serviceWorkers:'block'});
   await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
   await context.route('**/vendor/mqtt-5.10.4.min.js',r=>r.fulfill({body:'/* fixture */',contentType:'text/javascript'}));
   await context.addInitScript(()=>{
    const Real=Date;
    let now=Date.parse('2026-12-08T22:00:00Z')+Number(sessionStorage.getItem('clock')||0);
    window.Date=class extends Real{constructor(...a){super(...(a.length?a:[now]));}static now(){return now;}};
    window.advance=n=>{now+=n;sessionStorage.setItem('clock',String(now-Date.parse('2026-12-08T22:00:00Z')))};
    window.fake=[];
    window.mqtt={connect(url,options){
     const e={};
     const x={options,connected:true,on(k,f){(e[k]??=[]).push(f)},emit(k,...a){for(const f of e[k]||[])f(...a)},subscribe(topic,o,cb){cb(null,[{topic,qos:o.qos}]);},end(){x.connected=false},publish(){throw Error('Unexpected MQTT publish')}};
     fake.push(x);
     return x;
    }};
    window.deliver=(k,v,kind='fresh')=>{
      advance(3000);
      fake.at(-1).emit('message',k,v,{retain:kind==='retained',properties:{userProperties:kind==='undated'?{}:{timestamp:String((Date.now()+(kind==='future'?10000:0))/1000)}}});
      refresh();
    };
   });
   const p=await context.newPage(),errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   const opening=async()=>{await p.goto(origin,{waitUntil:'load'});await p.waitForFunction(()=>typeof spityAlertEngine==='function')};
   await opening();
   const first=await p.evaluate(()=>{
    const soc='camper2/bateria/soc', gas='camper2/mopeka/porcentaje', solar='camper2/solar/produccion';
    const current='camper2/bateria/corriente';
    const tick=n=>{advance(n);refresh()};
    const history=()=>JSON.parse(localStorage.getItem(spityAlertHistoryKey)||'[]').filter(e=>e.key==='offline').map(e=>e.state);
    const visible=()=>spityAlertVisible.includes('offline');
    const trace=[];
    const capture=label=>trace.push([label,visible(),history()]);
    connect('fixture-read');fake.at(-1).emit('connect');
    tick(598000);capture('cold start before 10m');
    tick(2000);capture('cold start exactly 10m');
    deliver(soc,'INVALID');deliver(gas,'101%');deliver(current,'INVALID 0 W');deliver(solar,'50:ERROR | 30:NaN W | T:0Wh');
    capture('malformed dated traffic is not healthy');
    deliver(soc,'50%','retained');deliver(gas,'50%','undated');deliver(soc,'50%','future');
    advance(3000);fake.at(-1).emit('message',solar,'50:0W',{retain:false,properties:{userProperties:{timestamp:String((Date.now()-120000)/1000)}}});refresh();
    capture('retained, undated, future and expired are not healthy');
    deliver(solar,'50:0W | 30:0W | REDA:0W | T:0W');capture('real solar zero recovers');
    tick(598000);capture('recent sample starts new silence window');
    tick(2000);capture('10m after the last valid measurement');
    deliver(soc,'INVALID');capture('bad payload after an established session is not recovery');
    fake.at(-1).connected=false;fake.at(-1).emit('close');
    tick(2000);capture('disconnected uses connection history, not telemetry badge');
    fake.at(-1).connected=true;fake.at(-1).emit('connect');
    tick(2000);capture('reconnected but not independently recovered');
    return trace;
   });
   assert.deepEqual(first,[
    ['cold start before 10m',false,[]],
    ['cold start exactly 10m',true,[true]],
    ['malformed dated traffic is not healthy',true,[true]],
    ['retained, undated, future and expired are not healthy',true,[true]],
    ['real solar zero recovers',false,[true,false]],
    ['recent sample starts new silence window',false,[true,false]],
    ['10m after the last valid measurement',true,[true,false,true]],
    ['bad payload after an established session is not recovery',true,[true,false,true]],
    ['disconnected uses connection history, not telemetry badge',false,[true,false,true]],
    ['reconnected but not independently recovered',true,[true,false,true]]
   ]);
   await opening();
   const second=await p.evaluate(()=>{
    connect('fixture-read');fake.at(-1).emit('connect');advance(2000);refresh();
    const before=spityAlertVisible.includes('offline');
    deliver('camper2/bateria/corriente','-1,8 A | -24 W | DESCARGA');
    const after=spityAlertVisible.includes('offline');
    return [before,after,JSON.parse(localStorage.getItem(spityAlertHistoryKey)).filter(e=>e.key==='offline').map(e=>e.state)];
   });
   assert.deepEqual(second,[true,false,[true,false,true,false]],'reload does not fabricate recovery; valid signed current resolves once');
   assert.deepEqual(errors,[]);
   console.log(w,h,'passed: silence grace, valid-only recovery, timestamps, zero production, reload and MQTT reconnect');
   await context.close();
  }
 }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(err=>{console.error(err);process.exitCode=1;});

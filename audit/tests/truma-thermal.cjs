/* Truma integration through index.html; all MQTT traffic and the clock are simulated. */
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
  for(const [w,h] of [[390,844],[844,390],[810,1080],[1080,810],[1080,1440],[1440,900]]){
   const context=await browser.newContext({...w<450||h<450?devices['iPhone 13']:w===810||h===810?devices['iPad (gen 7)']:{},viewport:{width:w,height:h},screen:{width:w,height:h},deviceScaleFactor:1,timezoneId:'Europe/Madrid',serviceWorkers:'block'});
   await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
   await context.route('**/vendor/mqtt-5.10.4.min.js',r=>r.fulfill({body:'/* fixture */',contentType:'text/javascript'}));
   await context.addInitScript(()=>{
    const Real=Date;
    let now=Date.parse('2026-12-08T22:00:00Z');
    window.Date=class extends Real{constructor(...a){super(...(a.length?a:[now]));}static now(){return now;}};
    window.advance=n=>now+=n;
    window.fake=[];
    window.mqtt={connect(url,options){
     const e={};
     const x={options,connected:true,on(k,f){(e[k]??=[]).push(f)},emit(k,...a){for(const f of e[k]||[])f(...a)},subscribe(topic,o,cb){cb(null,[{topic,qos:o.qos}]);},end(){x.connected=false},publish(){throw Error('Unexpected MQTT publish')}};
     fake.push(x);
     return x;
    }};
   });
   const p=await context.newPage(),errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   await p.goto(origin,{waitUntil:'load'});
   await p.waitForFunction(()=>typeof spityAlertEngine==='function');
   const checks=await p.evaluate(()=>{
    render(3,false);
    const k='truma/estado/temperatura';
    const color=()=>{const el=document.querySelector('[data-truma-temp]');return [el.dataset.trumaTemp,getComputedStyle(el).color,el.textContent]};
    const tracked=()=>[!!spityAlertState.interiorCold,!!spityAlertState.interiorSevereCold];
    const check=()=>[...color(),...tracked()];
    const publish=(x,v,ts=Date.now(),retain=false)=>{
      x.emit('message',k,v,{retain,properties:{userProperties:ts===null?{}:{timestamp:String(ts/1000)}}});
    };
    const r=[check()];
    connect('fixture-read');const x=fake.at(-1);x.emit('connect');
    advance(3000);publish(x,'0',Date.now(),true);refresh();r.push(check());
    advance(3000);publish(x,'0',null);refresh();r.push(check());
    advance(3000);publish(x,'5',Date.now()+1000);refresh();r.push(check());
    const rect=()=>[...document.querySelectorAll('.truma-readings .panel')].map(e=>[e.offsetLeft,e.offsetTop,e.offsetWidth,e.offsetHeight]);
    const baseline=rect();
    for(const temp of ['10,01','10 °C','5.01','5','0','-1','6','11']){
      advance(3000);publish(x,temp);refresh();r.push(check());
    }
    const final=rect();
    advance(3000);publish(x,'7');refresh();
    spityShowAlerts();const panel=document.querySelector('[data-spity-active-alerts]');
    const open=[panel.textContent,panel.querySelector('span').style.color];
    advance(120000);refresh();
    const expired=[panel.textContent,check()];
    document.querySelector('#spity-alert-dialog').close();
    startControl('fixture-control',false);const c=fake.at(-1);c.emit('connect');
    x.connected=false;x.emit('close');
    advance(3000);publish(c,'4.5',null);refresh();r.push(check());
    advance(3000);publish(c,'+4,5 ° C');refresh();r.push(check());
    c.connected=false;c.emit('close');advance(3000);refresh();r.push(check());
    return {r,baseline,final,open,expired};
   });
   assert.deepEqual(checks.r.map(x=>x[0]),['stale','stale','stale','stale','normal','orange','orange','red','red','red','orange','normal','stale','red','stale']);
   assert.deepEqual(checks.r.map(x=>x.slice(3)),checks.r.map(x=>[x[0]==='orange',x[0]==='red']));
   for(const [state,color] of checks.r){assert.equal(color,{stale:'rgb(168, 178, 188)',normal:checks.r[4][1],orange:'rgb(255, 180, 95)',red:'rgb(255, 119, 119)'}[state]);}
   assert.equal(checks.r[4][1],checks.r[11][1]);
   assert.deepEqual(checks.baseline,checks.final);
   assert.match(checks.open[0],/Interior frío/);assert.equal(checks.open[1],'rgb(255, 180, 95)');
   assert.match(checks.expired[0],/sin datos recientes/);assert.equal(checks.expired[1][0],'stale');
   assert.deepEqual(errors,[]);
   console.log(w,h,'passed');
   await context.close();
  }
 }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(err=>{console.error(err);process.exitCode=1;});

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
  for(const [w,h] of [[390,844],[844,390],[810,1080],[1080,810],[1080,1440],[1440,900]]){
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
    connect('fixture-read');fake.at(-1).emit('connect');
    const t='truma/estado/temperatura',soc='camper2/bateria/soc';
    deliver(t,'0','retained');deliver(t,'0','future');deliver(t,'0','undated');
    deliver(soc,'8 %','retained');deliver(soc,'8 %','undated');
    const before=localStorage.getItem(spityAlertHistoryKey);
    deliver(t,'10');deliver(t,'10');deliver(t,'5');deliver(t,'4');
    deliver(soc,'10 %');deliver(soc,'11 %');
    for(let i=0;i<12;i++){advance(10000);refresh()}advance(5000);refresh();
    const staleVisible=spityAlertVisible.slice();
    fake.at(-1).connected=false;fake.at(-1).emit('close');fake.at(-1).emit('close');
    return [before,staleVisible,JSON.parse(localStorage.getItem(spityAlertHistoryKey)),JSON.parse(localStorage.getItem(spityConnKey))];
   });
   assert.equal(first[0],null);
   assert.deepEqual(first[1],[]);
   assert.deepEqual(first[2].map(e=>[e.key,e.state,e.changed]),[['interior','orange',false],['interior','red',true],['batteryLow',true,false]]);
   assert.deepEqual(first[3].map(e=>e.type),['offline']);
   await opening();
   const second=await p.evaluate(()=>{
    const before=JSON.parse(localStorage.getItem(spityAlertHistoryKey));
    connect('fixture-read');fake.at(-1).emit('connect');
    const t='truma/estado/temperatura',soc='camper2/bateria/soc';
    deliver(t,'4');deliver(soc,'13 %');
    const afterDuplicate=JSON.parse(localStorage.getItem(spityAlertHistoryKey));
    deliver(t,'12');deliver(soc,'40 %');deliver(t,'12');deliver(soc,'42 %');
    fake.at(-1).connected=false;fake.at(-1).emit('close');advance(4000);refresh();fake.at(-1).connected=true;fake.at(-1).emit('connect');
    spityShowAlerts();
    return [before,afterDuplicate,JSON.parse(localStorage.getItem(spityAlertHistoryKey)),JSON.parse(localStorage.getItem(spityConnKey))];
   });
   assert.deepEqual(second[0],first[2]); assert.deepEqual(second[1],first[2]);
   assert.deepEqual(second[2].map(e=>[e.key,e.state]),[['interior','orange'],['interior','red'],['batteryLow',true],['interior','normal'],['batteryLow',false]]);
   assert.deepEqual(second[3].map(e=>e.type),['offline','offline','online']);
   for(const id of ['spity-alert-dialog','spity-connection-log']){
    if(id==='spity-connection-log')await p.evaluate(()=>{document.querySelector('#spity-alert-dialog').close();spityShowConnections()});
    const d=p.locator('#'+id); assert.equal(await d.getAttribute('open'),'');
    const style=await d.evaluate(e=>{
     const title=getComputedStyle(e.querySelector('h2')), dialog=getComputedStyle(e), btn=e.querySelector('[data-close]'),button=getComputedStyle(btn);
     const rect=e.getBoundingClientRect();
     return {titleColor:title.color,weight:Number(title.fontWeight),border:dialog.borderTopColor,shadow:dialog.boxShadow,buttonBorder:button.borderTopColor,buttonHeight:btn.getBoundingClientRect().height,buttonBG:button.backgroundImage,buttonShown:getComputedStyle(e.querySelector('[data-more]')).display,fit:rect.left>=0&&rect.top>=0&&rect.right<=innerWidth&&rect.bottom<=innerHeight,times:[...e.querySelectorAll('time')].map(t=>[t.dateTime,t.textContent]),colors:[...e.querySelectorAll('.spity-event-line b')].map(b=>getComputedStyle(b).color)};
    });
    assert.equal(style.titleColor,'rgb(255, 212, 126)');assert.ok(style.weight>=800);
    assert.equal(style.border,'rgb(213, 168, 86)');assert.match(style.shadow,/rgb\(152, 112, 53\)/);
    assert.equal(style.buttonBorder,'rgb(214, 173, 91)');assert.ok(style.buttonHeight>=44);
    assert.match(style.buttonBG,/linear-gradient/);assert.equal(style.buttonShown,'none');assert.ok(style.fit);
    assert.ok(style.times.every(t=>t[0].endsWith('Z')&&t[1].includes(':')));
    assert.ok(style.colors.includes('rgb(101, 239, 131)'));
    assert.ok(style.colors.includes('rgb(255, 119, 119)'));
    if(id==='spity-alert-dialog'){assert.ok(style.colors.includes('rgb(255, 180, 95)'));assert.match(await d.innerText(),/Cambio de nivel|Recuperación/)}
   }
   assert.deepEqual(errors,[]);
   console.log(w,h,'passed: gold dialogs, saved alerts, measured recovery, deduplication and no cache alarms');
   await context.close();
  }
 }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(err=>{console.error(err);process.exitCode=1;});

/* Chromium runtime smoke test with isolated storage, no services and explicit GC between samples. */
const {chromium,devices}=require('playwright');
const path=require('node:path');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const roots=process.argv.slice(2);
if(!roots.length)roots.push('.');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--no-sandbox']});
 try{for(const root of roots){
 const context=await browser.newContext({...devices['iPhone 13'],serviceWorkers:'block',reducedMotion:'reduce'});
 await context.addInitScript(()=>{
   const real=window.setInterval.bind(window);
   window.auditIntervals=[];
   window.setInterval=(callback,ms,...rest)=>{auditIntervals.push(ms);return real(callback,ms,...rest)};
 });
 await context.route('**/*',async r=>{
   const url=new URL(r.request().url());if(url.hostname!=='spity-runtime.test')return r.abort();
   const name=url.pathname==='/'?'index.html':url.pathname.slice(1);
   const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png'};
   try{return await r.fulfill({contentType:mime[path.extname(name)]||'application/octet-stream',body:await fs.readFile(path.join(root,name))})}catch{return r.fulfill({status:404})}
 });
 const p=await context.newPage(),errors=[];
 p.on('pageerror',err=>errors.push(err.message));
 await p.goto('http://spity-runtime.test/');
 const session=await context.newCDPSession(p);
 const sample=async()=>{
   await p.waitForTimeout(500);
   await session.send('HeapProfiler.collectGarbage');
   const {usedSize}=await session.send('Runtime.getHeapUsage');
   const {nodes,jsEventListeners}=await session.send('Memory.getDOMCounters');
   return {heapMiB:+(usedSize/1048576).toFixed(2),nodes,jsEventListeners,timers:await p.evaluate(()=>auditIntervals.slice().sort((a,b)=>a-b))};
 };
 const round=async count=>{for(let i=0;i<count;i++)await p.evaluate(async i=>{
    for(let tab=0;tab<8;tab++){render(tab,false);await new Promise(r=>requestAnimationFrame(r));refresh()}
    stamp['camper2/bateria/soc']=Date.now();data['camper2/bateria/soc']=(50+i%10)+' %';
    render(0,false);refresh();
 },i)};
 await round(6);const warmed=await sample(); await round(12);const middle=await sample();await round(12);const end=await sample();
 assert.deepEqual(errors,[]);
 assert.deepEqual(end.timers,warmed.timers,'no new intervals across tabs');
 assert.ok(end.nodes<=middle.nodes+200,'DOM nodes do not keep growing after collection');
 assert.ok(end.jsEventListeners<=middle.jsEventListeners+15,'event listeners do not keep growing after collection');
 console.log(JSON.stringify({root,warmed,middle,end}));
 await context.close();
 }}finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});

/* NODE_PATH=/tmp/441tools/node_modules CHROME_PATH=/usr/bin/chromium node audit/tests/mqtt-perf-v442.cjs /tmp/ref441 .
 * Real WebSockets/MQTT.js 5.10.4 against a local deterministic broker; no device command or credentials.
 * Run with BROWSER_ENGINE=webkit for Apple profiles. PROBE_CDN_MS overrides the synthetic delay (default 1200).
 */
const assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path');
const fs=require('node:fs/promises'),{setTimeout:wait}=require('node:timers/promises');
const {chromium,webkit,devices}=require('playwright'),mp=require('mqtt-packet'),{WebSocketServer}=require('ws');
const roots=process.argv.slice(2).map(p=>path.resolve(p)), cdn='https://cdn.jsdelivr.net/npm/mqtt@5.10.4/dist/mqtt.min.js';
const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium, topic='camper2/mppt50/resumen';
const delay=Number(process.env.PROBE_CDN_MS||1200);
const connectionErrors=[];
let phase;
const server=http.createServer(async(req,res)=>{
 const [,version,...parts]=new URL(req.url,'http://127.0.0.1').pathname.split('/');
 const base=roots[version==='old'?0:1], f=path.resolve(base,parts.join('/')||'index.html');
 const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.webmanifest':'application/manifest+json'};
 if(!f.startsWith(base+path.sep))return res.writeHead(403).end();
 try{const source=await fs.readFile(f);res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'}).end(source)}
 catch{res.writeHead(404).end()}
});
const broker=new WebSocketServer({server,path:'/mqtt'});
function send(ws,packet){if(ws.readyState===1)ws.send(mp.generate(packet,{protocolVersion:5}));}
function publish(ws,topic,payload,{at=Date.now()-50,retain=false}={}){
 send(ws,{cmd:'publish',topic,payload,qos:0,retain,properties:{userProperties:{timestamp:String(at/1000)}}});
}
broker.on('connection',ws=>{
 const p=phase, parser=mp.parser({protocolVersion:5});let read;
 ws.on('message',buf=>parser.parse(buf));
 parser.on('error',e=>connectionErrors.push(e.message));
 parser.on('packet',m=>{
  if(m.cmd==='connect'){
   assert(['fixture-read','fixture-control'].includes(m.username));
   read=m.username==='fixture-read';
   p[(read?'lectura':'control')+'Conn']=Date.now()-p.start;
   p.sockets.push({ws,read});
   send(ws,{cmd:'connack',sessionPresent:false,reasonCode:0});
  }else if(m.cmd==='subscribe'){
   const filter=m.subscriptions[0].topic;
   if(read&&filter==='camper2/#'){
    publish(ws,topic,'900 W | 220 Wh',{at:Date.now()-350000,retain:true});
    publish(ws,topic,'0 W | 0 Wh',{at:Date.now()-310000});
    p.primeraTrama=Date.now()-p.start;
    publish(ws,topic,'23 W | 220 Wh');
   }
   setTimeout(()=>{
    if(ws.readyState!==1)return;
    const reject=read&&p.deny&&filter==='truma/estado/#';
    if(read&&filter==='truma/estado/#')p.lecturaSub=Date.now()-p.start;
    if(!read&&filter==='truma/estado/#')p.controlSub=Date.now()-p.start;
    send(ws,{cmd:'suback',messageId:m.messageId,granted:m.subscriptions.map(()=>reject?135:0)});
   },read&&filter==='truma/estado/#'?160:25);
  }else if(m.cmd==='pingreq')send(ws,{cmd:'pingresp'});
  else if(m.cmd==='publish')connectionErrors.push('unexpected publish');
 });
});
const profiles=engine===webkit?[['iPhone 13',devices['iPhone 13']],['iPad Mini',devices['iPad Mini']]]:
 [['PC 1440×900',{viewport:{width:1440,height:900}}],['iPhone 13',devices['iPhone 13']],['iPad Mini',devices['iPad Mini']]];
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port,socket=origin.replace('http','ws')+'/mqtt';
 const mqtt=await fs.readFile(path.join(path.dirname(require.resolve('mqtt/package.json')),'dist/mqtt.min.js'));
 const b=await engine.launch(engine===chromium?{executablePath:process.env.CHROME_PATH||undefined,args:['--no-sandbox']}:undefined);
 try{
 for(const [name,profile] of profiles.filter(([p])=>!process.env.PROBE_PROFILE||p.includes(process.env.PROBE_PROFILE)))for(const variant of ['old','new']){
  const c=await b.newContext({...profile,serviceWorkers:'block'});let cold=true;
  const page=await c.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
    await c.route('**/*',async r=>{
   const url=r.request().url();
   if(new URL(url).origin===origin)return r.continue();
   if(url===cdn){if(cold)await wait(delay);return r.fulfill({contentType:'text/javascript',body:mqtt});}
   return r.abort();
  });
  await c.addInitScript(({socket,topic})=>{
   const nat=window.WebSocket;
   window.WebSocket=class extends nat{constructor(url,p){if(new URL(url).hostname!=='mqtt.flespi.io')throw Error('non-fixture');super(socket,p)}};
   Object.defineProperty(document,'hidden',{get:()=>window.fixtureHidden===true});
   localStorage.setItem('camper-read-token','fixture-read');
   localStorage.setItem('camper-control-token','fixture-control');
   if(!localStorage.getItem('camper-telemetry-v1'))localStorage.setItem('camper-telemetry-v1',JSON.stringify({[topic]:{value:'17 W | 20 Wh',at:Date.now()-300000,observed:true,dated:true}}));
   const nativeNow=Date.now.bind(Date);window.clockOffset=0;Date.now=()=>nativeNow()+clockOffset;
   window.startProbe=()=>{
    const marks=window.marks={};
    const mark=(n,v)=>{if(v&&marks[n]===undefined)marks[n]=nativeNow()};
    function inspect(){
     if(marks!==window.marks)return;
     const cache=document.querySelector('#cacheStatus'),badge=document.querySelector('.demo');
     mark('guardado',cache?.textContent.includes('GUARDADOS'));
     mark('badgeVerde',badge?.dataset.mqttStyle==='#63f47c');
     mark('datosVerde',cache?.style.color==='rgb(99, 244, 124)');
     try{
      mark('lecturaValida',freshRead(topic));
      mark('flecha',!!document.querySelector('animateMotion[repeatCount="indefinite"]')&&typeof active!=='undefined'&&active===0);
      mark('led',document.querySelector('.v336-solar-led[data-on="1"][data-fresh="1"]'));
      mark('controlConfirmado',ready);
     }catch{}
     requestAnimationFrame(inspect);
    }
    requestAnimationFrame(inspect);
   };
   window.startProbe();
  },{socket,topic});
  const setup=()=>phase={start:Date.now(),sockets:[]};
  const get=()=>page.evaluate(({topic})=>({marks,watts:get(topic),saved:get(topic)==='17 W | 20 Wh',fresh:freshRead(topic),locked:!enabled('agua')}),{topic});
  async function measure(label,{led=false,denied=false}={}){
   await page.waitForFunction(()=>window.marks?.badgeVerde||(status.startsWith('ERROR:')),undefined,{timeout:Math.max(30000,delay+15000)});
   assert.equal((await get()).locked,true);
   const read=phase.sockets.find(x=>x.read);
   assert(read);
   if(denied){assert.equal((await get()).fresh,false);assert.equal((await get()).saved,true);return;}
   if(variant==='old'){assert.equal((await get()).fresh,false);await wait(700);publish(read.ws,topic,'23 W | 220 Wh');}
   await page.waitForFunction(()=>marks.lecturaValida&&marks.datosVerde&&(marks.flecha||active===1));
   assert.equal((await get()).watts,'23 W | 220 Wh');
   let solarLed;
   if(led){
    // Isolate live LED repaint from navigation: give Solar a different regulator, confirmed OFF baseline.
    await page.evaluate(()=>render(1,false));
    const ledSent=Date.now();
    publish(read.ws,'camper2/mppt/resumen','21 W | 11 Wh');
    await page.waitForFunction(()=>document.querySelector('[data-device="mp30"] .v336-solar-led[data-on="1"][data-fresh="1"]'));
    solarLed=Date.now()-ledSent;
   }
   const {start,sockets,...m}=phase;
   const dom=Object.fromEntries(Object.entries((await get()).marks).map(([k,v])=>[k,v-start]));
   console.log(JSON.stringify({version:variant,perfil:name,caso:label,...m,...dom,solarLedMsDesdeTrama:solarLed}));
   assert(errors.length===0,errors.join('; '));
   assert.equal((await get()).locked,true);
  }
  setup();await page.goto(origin+'/'+variant+'/',{waitUntil:'commit'});await measure('apertura',{led:true});cold=false;
  setup();await page.reload({waitUntil:'commit'});await measure('recarga');
  await page.evaluate(()=>{window.fixtureHidden=true;document.dispatchEvent(new Event('visibilitychange'));});
  await wait(100);
  setup();
  await page.evaluate(()=>{window.startProbe();window.fixtureHidden=false;document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event('pageshow'));});
  await measure('reanudar');
  assert.equal(phase.sockets.length,2);
  if(variant==='new'){
   // No visibilitychange on desktop system sleep. Advance the app clock, then focus.
   setup();await page.evaluate(()=>{window.startProbe();mqttLastForeground-=61000;window.dispatchEvent(new Event('focus'));});
   await measure('reposo visible (reloj simulado)');assert.equal(phase.sockets.length,2);
   // Denied subscription: an early packet cannot promote itself to live or unlock controls.
   await page.evaluate(()=>{window.fixtureHidden=true;document.dispatchEvent(new Event('visibilitychange'));});
   setup();phase.deny=true;
   await page.evaluate(({topic})=>{snapshot[topic].value='17 W | 20 Wh';window.startProbe();window.fixtureHidden=false;document.dispatchEvent(new Event('visibilitychange'));},{topic});
   await measure('ACL denegada',{denied:true});
  }
  await c.close();
 }
 assert.deepEqual(connectionErrors,[]);
 }finally{await b.close()}
})().then(()=>{broker.close();server.close()}).catch(e=>{console.error(e);process.exit(1)});

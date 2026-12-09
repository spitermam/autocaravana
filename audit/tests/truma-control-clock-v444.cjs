/* NODE_PATH=/tmp/444deps/node_modules CHROME_PATH=/tmp/chromium node audit/tests/truma-control-clock-v444.cjs .
 * Real browser/MQTT.js over localhost only. Never sends a hardware order. */
const assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path');
const fs=require('node:fs/promises'),{setTimeout:wait}=require('node:timers/promises');
const {chromium,devices}=require('playwright'),mp=require('mqtt-packet'),{WebSocketServer}=require('ws');
const root=path.resolve(process.argv[2]||'.'),old=process.env.EXPECT_STRICT==='1';
const read='fixture-read',control='fixture-control',result='truma/aire/resultado';
const current=Date.now(),stateTopic='truma/estado/';
const devicesUnderTest=[['PC',{viewport:{width:1440,height:900}}],['iPhone',devices['iPhone 13']],['iPad',devices['iPad Mini']]];
const clients=[],publications=[],errors=[];
let denyAir=false,denyTruma=false,order;
const server=http.createServer(async(req,res)=>{
 const pathname=new URL(req.url,'http://127.0.0.1').pathname;
 const f=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
 if(!f.startsWith(root+path.sep))return res.writeHead(403).end();
 const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css'};
 try{const b=await fs.readFile(f);res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'}).end(b);}
 catch{res.writeHead(404).end();}
});
const broker=new WebSocketServer({server,path:'/mqtt'});
const send=(c,p)=>c.ws.send(mp.generate(p,{protocolVersion:5}));
const emit=(c,topic,payload,{at=current,retain=false}={})=>send(c,{cmd:'publish',topic,payload,qos:0,retain,
 properties:{userProperties:{timestamp:(at/1000).toFixed(3)}}});
broker.on('connection',ws=>{
 const c={ws,subs:[],role:null}, parser=mp.parser({protocolVersion:5});
 ws.on('message',buf=>parser.parse(buf));
 parser.on('error',e=>errors.push(e.message));
 parser.on('packet',p=>{
  if(p.cmd==='connect'){
   assert([read,control].includes(p.username));c.role=p.username;clients.push(c);
   send(c,{cmd:'connack',sessionPresent:false,reasonCode:0});
  }else if(p.cmd==='subscribe'){
   c.subs.push(...p.subscriptions.map(s=>s.topic));
   send(c,{cmd:'suback',messageId:p.messageId,granted:p.subscriptions.map(s=>((denyAir&&s.topic===result)||
     (denyTruma&&c.role===control&&s.topic===stateTopic+'#'))?135:0)});
  }else if(p.cmd==='pingreq')send(c,{cmd:'pingresp'});
  else if(p.cmd==='publish'){
   const v=p.payload.toString();publications.push([p.topic,v]);
   if(!((v==='AUTH'&&p.topic==='truma/control/aire')||(v==='ON'&&p.topic==='truma/control/m5stack'))||p.retain||p.qos!==1){errors.push('unsafe publish: '+v);return;}
   order={c,id:p.messageId};
  }
 });
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port,socket=origin.replace('http','ws')+'/mqtt';
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox']});
 try{

 for(const [name,profile] of devicesUnderTest){
  const c=await b.newContext({...profile,serviceWorkers:'block'}), pe=[];
  await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await c.addInitScript(({current,socket,read,control})=>{
   const Real=Date;
   window.clock=current;
   Date=class extends Real{constructor(...a){super(...(a.length?a:[clock]));}static now(){return clock;}};
   Object.defineProperty(document,'hidden',{get:()=>window.fixtureHidden===true});
   const Native=WebSocket;
   window.WebSocket=class extends Native{constructor(url,p){if(new URL(url).hostname!=='mqtt.flespi.io')throw Error('non-fixture');super(socket,p)}};
   localStorage.setItem('camper-read-token',read);localStorage.setItem('camper-control-token',control);
   window.cycleVisibility=hidden=>{window.fixtureHidden=hidden;document.dispatchEvent(new Event('visibilitychange'));};
  },{current,socket,read,control});
  const p=await c.newPage();p.on('pageerror',e=>pe.push(String(e)));
  const ctl=()=>clients.findLast(x=>x.role===control), readonly=()=>clients.findLast(x=>x.role===read);
  const gates=()=>p.evaluate(()=>[actual('conexion'),actual('m5stack')]);
  const clock=t=>p.evaluate(t=>{window.clock=t;mqttLastForeground=t;refresh()},t);
  const offset=(base,delta,retain=false)=>{
   emit(ctl(),stateTopic+'conexion','ONLINE',{at:base+delta,retain});
   emit(ctl(),stateTopic+'m5stack','ON',{at:base+delta,retain});
  };
  const expected=async (a,b)=>assert.deepEqual(await gates(),[a,b]);
  const readyState=()=>p.waitForFunction(()=>status==='MQTT CONECTADO'&&ready);
  await p.goto(origin);
  await readyState();
  const initial=publications.length;
  emit(readonly(),'camper2/bateria/soc','80 %',{at:current+89});
  await p.waitForFunction(()=>document.querySelector('#cacheStatus')?.style.color==='rgb(99, 244, 124)');
  offset(current,-1);offset(current,38,true);offset(current,126);
  emit(ctl(),stateTopic+'seguridad','ON',{at:current+34});
  await wait(180);await expected(undefined,undefined);
  assert.equal(await p.evaluate(()=>actual('seguridad')),undefined);
  if(old){
   offset(current,89);await wait(180);await clock(current+89);
   await expected(undefined,undefined);
   console.log(name+': strict V4.43 reproduces Windows skew and missing control status');
   await c.close();continue;
  }
  // Sweep every observed Windows offset plus 125 ms inclusive.
  for(const [i,ms] of [34,35,38,44,82,88,89,125].entries()){
   const t=current+66000*i;
   await clock(t);
   offset(t,ms);
   await wait(100);
   await expected(undefined,undefined);
   await clock(t+ms-1);await expected(undefined,undefined);
   await clock(t+ms);await expected('ONLINE','ON');
   assert.equal(await p.evaluate(()=>actual('seguridad')),undefined);
   assert.equal(await p.evaluate(()=>enabled('agua')),true);
   assert.equal(await p.evaluate(()=>trumaDisplay('seguridad')),undefined);
   assert.equal(await p.evaluate(()=>actualStrict('m5stack')),undefined);
   await clock(t+ms+65000);await expected(undefined,undefined);
  }
  // The tolerant gate path must not acknowledge an outstanding M5Stack order,
  // even when an identical timestamped frame is replayed after its due time.
  const sent=current+600000;
  await clock(sent);
  await p.evaluate(()=>sendTrumaCommand('m5stack','ON'));
  await wait(150);
  assert.deepEqual(publications.slice(initial),[['truma/control/m5stack','ON']]);
  send(order.c,{cmd:'puback',messageId:order.id,reasonCode:0});
  offset(sent,89);
  await wait(160);
  await clock(sent+89);await expected('ONLINE',undefined);
  assert.equal(await p.evaluate(()=>pending?.key),'m5stack');
  emit(ctl(),stateTopic+'m5stack','ON',{at:sent+89});
  await wait(120);
  assert.equal(await p.evaluate(()=>pending?.key),'m5stack');
  assert.equal(await p.evaluate(()=>enabled('agua')),false);
  await clock(sent+95);
  emit(ctl(),stateTopic+'m5stack','ON',{at:sent+95});
  await p.waitForFunction(()=>!pending&&notice==='Estado confirmado por Truma');
  // A real negative gate cannot be masked by a previously valid positive.
  emit(ctl(),stateTopic+'conexion','OFFLINE',{at:sent+170});
  await wait(100);assert.equal(await p.evaluate(()=>actual('conexion')),undefined);
  await clock(sent+170);await expected('OFFLINE','ON');
  emit(ctl(),stateTopic+'conexion','ONLINE',{at:sent+169});
  await wait(100);await expected('OFFLINE','ON');
  // Page suspension invalidates live/tolerated gates and handshake on both transports.
  const n=clients.length;
  await p.evaluate(()=>cycleVisibility(true));await p.evaluate(()=>cycleVisibility(false));
  await readyState();assert.equal(clients.length,n+2);
  await expected(undefined,undefined);
  offset(sent+160,0); // just 10 ms older than the new session start
  await wait(160);await expected(undefined,undefined);
  offset(sent+170,125);
  await wait(120);await expected(undefined,undefined);
  await clock(sent+295);await expected('ONLINE','ON');
  assert.deepEqual(pe,[]);
  console.log(name+': +34…+89/+125 bounded gates; +126, old, retained and early gated; order ack strict; reverse and wake protected');
  await c.close();
 }
 assert.deepEqual(errors,[]);
 }finally{await b.close();broker.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});

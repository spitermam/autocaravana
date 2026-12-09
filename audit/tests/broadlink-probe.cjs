/* NODE_PATH=/tmp/444deps/node_modules CHROME_PATH=/tmp/chromium node audit/tests/broadlink-probe.cjs .
 * Real browser/MQTT.js over localhost only. Never sends a hardware order. */
const assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path');
const fs=require('node:fs/promises'),{setTimeout:wait}=require('node:timers/promises');
const {chromium,devices}=require('playwright'),mp=require('mqtt-packet'),{WebSocketServer}=require('ws');
const root=path.resolve(process.argv[2]||'.'),old=process.env.EXPECT_V443==='1';
const read='fixture-read',control='fixture-control',result='truma/aire/resultado';
const current=Date.now(),stateTopic='truma/estado/';
const devicesUnderTest=[['PC',{viewport:{width:1440,height:900}}],['iPad',devices['iPad Mini']]];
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
   const v=p.payload.toString();publications.push(v);
   if(v!=='AUTH'||p.topic!=='truma/control/aire'||p.retain||p.qos!==1){errors.push('unsafe publish: '+v);return;}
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
   localStorage.setItem('camper-air-last-accepted',JSON.stringify({cmd:'OFF',at:current-400000}));
   window.cycleVisibility=hidden=>{window.fixtureHidden=hidden;document.dispatchEvent(new Event('visibilitychange'));};
  },{current,socket,read,control});
  const p=await c.newPage();p.on('pageerror',e=>pe.push(String(e)));
  const resultText=p.locator('.air-result'),check=p.getByRole('button',{name:'Comprobar conexión'}),apply=p.getByRole('button',{name:'ON / Aplicar'}),off=p.getByRole('button',{name:'OFF',exact:true}),lock=p.locator('.air-actions button').last(),wifi=p.locator('.air-broad');
  const ctl=()=>clients.findLast(x=>x.role===control), readonly=()=>clients.findLast(x=>x.role===read);
  const closed=async()=>{
   await p.evaluate(()=>{airSend();airSend('OFF');airSend('DRY');sendTrumaCommand('seguridad','ON')});
   assert(await apply.isDisabled());assert(await off.isDisabled());assert(await lock.isDisabled());
  };
  await p.goto(origin);
  await p.getByRole('button',{name:'Aire acondicionado'}).click();
  await p.waitForFunction(()=>status==='MQTT CONECTADO'&&ready);
  await p.waitForFunction(()=>document.querySelector('.air-head b')?.textContent!=='Control MQTT no disponible'||matchMedia('(pointer:coarse)').matches);
  emit(readonly(),'camper2/bateria/soc','80 %',{at:current+89});
  await p.waitForFunction(()=>document.querySelector('#cacheStatus')?.style.color==='rgb(99, 244, 124)');
  // Genuine-looking but future or retained states still cannot confirm ONLINE and ON.
  emit(ctl(),stateTopic+'conexion','ONLINE',{at:current+89});emit(ctl(),stateTopic+'m5stack','ON',{at:current+89});
  emit(ctl(),stateTopic+'conexion','ONLINE',{retain:true});emit(ctl(),stateTopic+'m5stack','ON',{retain:true});
  await wait(230);
  const initial=publications.length;
  await closed();
  assert.equal(await p.evaluate(()=>actual('conexion')),undefined);
  assert.equal(await p.evaluate(()=>actual('m5stack')),undefined);
  if(old){assert(await check.isDisabled());await p.evaluate(()=>airSend('AUTH'));await wait(100);assert.equal(publications.length,initial);console.log(name+': V4.43 reproduced disabled probe while readings are green');await c.close();continue;}
  assert.equal(await check.isEnabled(),true);
  await check.click();
  await p.waitForFunction(()=>document.querySelector('.air-result')?.textContent.includes('Comprobando'));
  await wait(160);assert.equal(publications.length,initial+1);
  assert.equal(publications.at(-1),'AUTH');
  emit(ctl(),result,'AUTH:ACEPTADO',{retain:true});
  emit(ctl(),result,'AUTH:ACEPTADO',{at:current-180000});
  await wait(170);
  assert.notEqual(await wifi.getAttribute('data-wifi'),'on');
  emit(ctl(),result,'AUTH:ACEPTADO',{at:current+89});
  await wait(180);
  assert.notEqual(await wifi.getAttribute('data-wifi'),'on','must wait for PUBACK');
  send(order.c,{cmd:'puback',messageId:order.id,reasonCode:0});
  await resultText.getByText('BroadLink respondió a la comprobación · Mandos bloqueados',{exact:true}).waitFor();
  assert.equal(await wifi.getAttribute('data-wifi'),'on');
  await closed();
  assert.equal(publications.length,initial+1);
  // Reconnect clears the previous result. Both subscription ACKs still required.
  denyAir=true;
  const n=clients.length;
  await p.evaluate(()=>cycleVisibility(true));await p.evaluate(()=>cycleVisibility(false));
  await p.waitForFunction(()=>status==='MQTT CONECTADO'&&ready);
  await wait(180);assert.equal(clients.length,n+2);
  assert.equal(await check.isDisabled(),true);
  assert.notEqual(await wifi.getAttribute('data-wifi'),'on');
  await p.evaluate(()=>airSend('AUTH'));await wait(100);assert.equal(publications.length,initial+1);
  denyAir=false;denyTruma=true;
  await p.evaluate(()=>cycleVisibility(true));await p.evaluate(()=>cycleVisibility(false));
  await p.waitForFunction(()=>ctlStatus==='ERROR SUSCRIPCIÓN CONTROL');
  assert(await check.isDisabled());
  denyTruma=false;
  await p.evaluate(()=>cycleVisibility(true));await p.evaluate(()=>cycleVisibility(false));
  await p.waitForFunction(()=>status==='MQTT CONECTADO'&&ready);
  await check.click();
  await wait(180);assert.equal(publications.length,initial+2);
  // A probe that was sent before suspending cannot be confirmed after replacing the socket.
  await p.evaluate(()=>cycleVisibility(true));await p.evaluate(()=>cycleVisibility(false));
  await p.waitForFunction(()=>status==='MQTT CONECTADO'&&ready);
  emit(ctl(),result,'AUTH:ACEPTADO');
  await wait(160);assert.notEqual(await wifi.getAttribute('data-wifi'),'on');assert.equal(publications.length,initial+2);
  await closed();
  emit(ctl(),stateTopic+'conexion','ONLINE');emit(ctl(),stateTopic+'m5stack','ON');
  await p.waitForFunction(()=>actual('conexion')==='ONLINE'&&actual('m5stack')==='ON');
  assert(await off.isEnabled());assert(await lock.isEnabled());assert(await apply.isDisabled(),'separate safety unlock for ON');
  assert.deepEqual(pe,[]);
  console.log(name+': AUTH only while locked, retained/expired/early replies, denied subscriptions, wake without retries, confirmed controls still protected');
  await c.close();
 }
 assert.deepEqual(errors,[]);
 }finally{await b.close();broker.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});

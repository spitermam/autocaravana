/* NODE_PATH=/tmp/443deps/node_modules CHROME_PATH=/tmp/chromium node audit/tests/telemetry-skew-v443.cjs .
 * Browser entry point + real MQTT.js v5 against loopback WebSockets. The fixed browser clock
 * reproduces exact offsets from the Windows V4.42 report; no credentials or device I/O.
 */
const assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path');
const fs=require('node:fs/promises'),{setTimeout:wait}=require('node:timers/promises');
const {chromium,webkit,devices}=require('playwright'),mp=require('mqtt-packet'),{WebSocketServer}=require('ws');
const root=path.resolve(process.argv[2]||'.'),read='fixture-read',control='fixture-control';
const day='2027-01-02T11:00:00Z', init=Date.parse(day);
const oldPhase=process.env.EXPECT_V442==='1';
const readCases=[
 ['bateria/voltaje','13.5 V | 141 Ah',89],['bateria/corriente','+4 A | +40 W | CARGA',88],
 ['bateria/soc','73 %',88],['solar/ciclos_m5stack','125',89],['mopeka/porcentaje','59%',44],
 ['mppt50/resumen','23 W | 220 Wh',82],['solar/acumulados','HOY:260Wh | MES:420Wh | AÑO:420Wh',89],
 ['solar/historico_conjunto','50:220Wh | 30:20Wh | REDA:20Wh',89],
 ['truma/estado/temperatura','9.2',89]
];
const retainCases=[['mppt/resumen','21 W | 20 Wh',38],['shunt/resumen','20 W | 20 Wh',35],['cargador/resumen','Conectado | 12 W',34]];
const topic=k=>k.startsWith('truma/')?k:'camper2/'+k;
const clients=[],failures=[];
const server=http.createServer(async(req,res)=>{
 const u=new URL(req.url,'http://127.0.0.1'), f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));
 if(!f.startsWith(root+path.sep))return res.writeHead(403).end();
 const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css'};
 try{const b=await fs.readFile(f);res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'}).end(b);}
 catch{res.writeHead(404).end();}
});
const broker=new WebSocketServer({server,path:'/mqtt'});
const send=(c,p)=>c.ws.send(mp.generate(p,{protocolVersion:5}));
const emit=(c,k,value,at,retain=false)=>send(c,{cmd:'publish',topic:topic(k),payload:value,qos:0,retain,
 properties:{userProperties:{timestamp:(at/1000).toFixed(3)}}});
broker.on('connection',ws=>{
 const c={ws,subs:[],role:null}, parser=mp.parser({protocolVersion:5});
 ws.on('message',buf=>parser.parse(buf));
 parser.on('error',e=>failures.push(e.message));
 parser.on('packet',p=>{
  if(p.cmd==='connect'){
   assert([read,control].includes(p.username));c.role=p.username;clients.push(c);
   send(c,{cmd:'connack',sessionPresent:false,reasonCode:0});
  }else if(p.cmd==='subscribe'){
   c.subs.push(...p.subscriptions.map(s=>s.topic));
   send(c,{cmd:'suback',messageId:p.messageId,granted:p.subscriptions.map(()=>0)});
  }else if(p.cmd==='pingreq')send(c,{cmd:'pingresp'});
  else if(p.cmd==='publish')failures.push('unexpected publish');
 });
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port,socket=origin.replace('http','ws')+'/mqtt';
 const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
 const b=await engine.launch(engine===chromium?{executablePath:process.env.CHROME_PATH,args:['--no-sandbox']}:undefined);
 try{
 for(const [name,profile] of [['PC',{viewport:{width:1440,height:900}}],['iPhone',devices['iPhone 13']],['iPad',devices['iPad Mini']]]){
  const c=await b.newContext({...profile,serviceWorkers:'block'}), errors=[];
  await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await c.addInitScript(({init,socket,read,control})=>{
   const Real=Date;
   window.clock=init;
   Date=class extends Real{constructor(...a){super(...(a.length?a:[clock]));}static now(){return clock;}};
   Object.defineProperty(document,'hidden',{get:()=>window.fixtureHidden===true});
   const Native=WebSocket;
   window.WebSocket=class extends Native{constructor(url,p){if(new URL(url).hostname!=='mqtt.flespi.io')throw Error('non-fixture');super(socket,p)}};
   localStorage.setItem('camper-read-token',read);localStorage.setItem('camper-control-token',control);
   window.cycleVisibility=hidden=>{window.fixtureHidden=hidden;document.dispatchEvent(new Event('visibilitychange'));};
  },{init,socket,read,control});
  const p=await c.newPage();p.on('pageerror',e=>errors.push(String(e)));
  const connect=async()=>{
   await p.waitForFunction(()=>status==='MQTT CONECTADO'&&ready);
   assert.deepEqual(clients.findLast(x=>x.role===read).subs,['camper2/#','truma/estado/#']);
   return [clients.findLast(x=>x.role===read),clients.findLast(x=>x.role===control)];
  };
  await p.goto(origin);
  let [r,ctl]=await connect();
  for(const [k,v,skew] of retainCases)emit(r,k,v,init+skew,true);
  await wait(180);
  assert.equal(await p.evaluate(()=>document.querySelector('#cacheStatus').style.color==='rgb(99, 244, 124)'),false);
  assert.deepEqual(await p.evaluate(()=>solar()),[null,null,null]);
  assert.equal(await p.evaluate(()=>snapshot['camper2/mppt/resumen']?.value),oldPhase?undefined:'21 W | 20 Wh');
  for(const [k,v,skew] of readCases)emit(r,k,v,init+skew);
  if(oldPhase){
   await wait(400);
   assert.equal(await p.evaluate(()=>document.querySelector('#cacheStatus').style.color==='rgb(99, 244, 124)'),false);
   assert(!await p.evaluate(k=>freshRead(k),topic('mppt50/resumen')));
   console.log(name+': V4.42 reproduced exact skew with MQTT green and no fresh readings');
   await c.close(); continue;
  }
  await p.waitForFunction(()=>freshRead('camper2/mppt50/resumen')&&document.querySelector('#cacheStatus').style.color==='rgb(99, 244, 124)');
  assert.deepEqual(await p.evaluate(keys=>keys.map(k=>freshRead(k)),readCases.map(([k])=>topic(k))),Array(9).fill(true));
  assert.equal(await p.evaluate(()=>daily()[0]),220);
  assert.equal(await p.evaluate(()=>solarDayWh('2027-01-02')),260);
  assert.equal(await p.evaluate(()=>solarMonth().wh),420);
  assert.equal(await p.evaluate(()=>solarYear().wh),420);
  assert.equal(await p.evaluate(()=>spityTrumaInterior().state),'orange');
  assert.equal(await p.evaluate(()=>document.querySelector('.g57 animateMotion[repeatCount="indefinite"], .g57 .ef445-pulse')!==null),true);
  // A cloned timestamp plus the same value does not refresh its reading; an old or excessive-future sample does not overwrite.
  emit(r,'mppt50/resumen','99 W | 230 Wh',init+126);
  emit(r,'mppt50/resumen','97 W | 230 Wh',init-1000);
  emit(r,'mppt50/resumen','98 W | 230 Wh',init+60000);
  emit(r,'mppt50/resumen','23 W | 220 Wh',init+82);
  emit(r,'mppt/resumen','21 W | 20 Wh',init+125);
  emit(r,'shunt/resumen','20 W | 20 Wh',init+124);
  emit(r,'cargador/resumen','Conectado | 12 W',init+34);
  emit(ctl,'truma/estado/conexion','ONLINE',init+89);
  emit(ctl,'truma/estado/m5stack','ON',init+89);
  emit(r,'m5stack/estado_v2','ON',init+89);
  await p.evaluate(()=>render(1,false));
  await p.waitForFunction(()=>[...document.querySelectorAll('.v336-solar-led')].filter(e=>e.dataset.on==='1'&&e.dataset.fresh==='1').length===3);
  await p.waitForFunction(()=>freshRead('camper2/cargador/resumen'));
  assert.deepEqual(await p.evaluate(()=>[...solar(),stamp['camper2/mppt50/resumen'],enabled('agua'),solarState]),[23,21,20,init+82,false,undefined]);
  // Explicit stale threshold does not increase.
  assert.equal(await p.evaluate(({k,t})=>freshRead(k,t),{k:topic('mppt50/resumen'),t:init+82+120000}),false);
  await p.evaluate(()=>{render(0,false);cycleVisibility(true)});
  assert.equal(await p.evaluate(()=>document.querySelectorAll('animateMotion[repeatCount="indefinite"],.ef445-pulse').length),0);
  assert(await p.evaluate(()=>document.querySelector('#energy-flow-v445')
   ? document.querySelectorAll('.ef445-base').length>0&&get('camper2/mppt50/resumen')==='23 W | 220 Wh'
   : document.querySelectorAll('[data-flow-saved]').length>0));
  const n=clients.length;
  await p.evaluate(()=>{cycleVisibility(false);window.dispatchEvent(new Event('pageshow'));window.dispatchEvent(new Event('online'));});
  [r,ctl]=await connect();
  assert.equal(clients.length,n+2);
  emit(r,'mppt50/resumen','23 W | 220 Wh',init+82);
  await wait(180);
  assert.equal(await p.evaluate(()=>freshRead('camper2/mppt50/resumen')),false);
  assert.equal(await p.evaluate(()=>get('camper2/mppt50/resumen')),'23 W | 220 Wh');
  assert.equal(await p.evaluate(()=>solarDayWh('2027-01-02')),260,'past and excessive-future packets never raise the ledger');
  // Cache survives a reload before the local clock catches the saved broker timestamp.
  await p.reload();[r,ctl]=await connect();
  assert.equal(await p.evaluate(()=>snapshot['camper2/mppt50/resumen'].at),init+82);
  assert.equal(await p.evaluate(()=>freshRead('camper2/mppt50/resumen')),false);
  emit(r,'mppt50/resumen','24 W | 221 Wh',init+89);
  await p.waitForFunction(()=>freshRead('camper2/mppt50/resumen'));
  assert.equal(await p.evaluate(()=>get('camper2/mppt50/resumen')),'24 W | 221 Wh');
  // An untagged frame straddling Madrid midnight crosses day, month and year without touching the old ledger.
  const before=await p.evaluate(()=>localStorage.getItem('camper-solar-day:2027-01-02'));
  const boundary=Date.parse('2027-12-31T23:00:00Z');
  await p.evaluate(t=>{clock=t-34;refresh();},boundary);
  emit(r,'solar/acumulados','HOY:0Wh | MES:0Wh | AÑO:0Wh',boundary+55);
  await wait(35);
  assert.equal(await p.evaluate(k=>localStorage.getItem('camper-solar-day:'+k),'2028-01-01'),null);
  await p.evaluate(t=>{clock=t+55;},boundary);
  await p.waitForFunction(()=>freshRead('camper2/solar/acumulados')&&solarYear().wh===0);
  assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('camper-solar-day:2028-01-01'))[4]),8);
  assert.equal(await p.evaluate(()=>solarMonth().wh),0);
  assert.equal(await p.evaluate(()=>localStorage.getItem('camper-solar-day:2027-01-02')),before);
  assert.deepEqual(errors,[]);
  console.log(name+': exact Windows offsets, retained vs live, green, flow, LED, duplicate, cache/reload, one wake pair and year rollover');
  await c.close();
 }
 assert.deepEqual(failures,[]);
 }finally{await b.close();broker.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});

/*
 * Real browser MQTT.js 5.10.4 client over actual loopback WebSockets.
 * Install: npm install --prefix /tmp/spity-test playwright mqtt@5.10.4 mqtt-packet ws
 * Run: NODE_PATH=/tmp/spity-test/node_modules CHROME_PATH=/usr/bin/chromium node audit/tests/mqtt-reconnect.cjs .
 * Set BROWSER_ENGINE=webkit to run in Playwright WebKit as well.
 * No cloud connections, credentials or hardware are used.
 */
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const http=require('node:http');
const path=require('node:path');
const {setTimeout:delay}=require('node:timers/promises');
const {chromium,webkit,devices}=require('playwright');
const mqttPacket=require('mqtt-packet');
const {WebSocketServer}=require('ws');

const root=path.resolve(process.argv[2]||'.');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.webmanifest':'application/manifest+json'};
const clients=[], failures=[], published=[], readTopic='camper2/mppt50/resumen';
const readSubs=['camper2/#','truma/estado/#'], controlSubs=['truma/estado/#','truma/aire/resultado'];
const fixtureRead='fixture-read', fixtureControl='fixture-control';
const cdn='https://cdn.jsdelivr.net/npm/mqtt@5.10.4/dist/mqtt.min.js';
const remote='wss://mqtt.flespi.io:443/';
function send(c, packet){c.ws.send(mqttPacket.generate(packet,{protocolVersion:5}));}
function publish(c,topic,value,{at=Date.now()-50,retain=false}={}){
  send(c,{cmd:'publish',topic,payload:String(value),qos:0,retain,properties:{userProperties:{timestamp:String(at/1000)}}});
}
async function waitFor(fn, description, timeout=12000){
  const end=Date.now()+timeout;
  do{const result=await fn();if(result)return result;await delay(50);}while(Date.now()<end);
  throw new Error('Timeout: '+description);
}
const service=http.createServer(async(req,res)=>{
  const u=new URL(req.url,'http://127.0.0.1');
  const f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));
  if(!f.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  try{const body=await fs.readFile(f);res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'}).end(body);}
  catch{res.writeHead(404).end();}
});
const broker=new WebSocketServer({server:service,path:'/mqtt'});
let rejectControl=false,pendingAuthAck=null;
broker.on('connection',ws=>{
  const c={ws,subs:[],connected:false,token:'',id:''};
  const parser=mqttPacket.parser({protocolVersion:5});
  const guard=f=>(...args)=>{try{f(...args)}catch(e){failures.push(e.message);ws.terminate();}};
  ws.on('message',guard(buf=>parser.parse(buf)));
  parser.on('error',guard(e=>{throw e;}));
  parser.on('packet',guard(p=>{
    if(p.cmd==='connect'){
      c.token=p.username;c.id=p.clientId;
      assert.equal(p.protocolVersion,5);
      assert.equal(p.clean,true);
      assert([fixtureRead,fixtureControl].includes(c.token),'only fixture credentials may reach loopback');
      c.connected=true;clients.push(c);
      send(c,{cmd:'connack',sessionPresent:false,reasonCode:0});
    }else if(p.cmd==='subscribe'){
      const records=p.subscriptions.map(s=>s.topic);
      c.subs.push(...records);
      const accepted=!(rejectControl&&c.token===fixtureControl);
      send(c,{cmd:'suback',messageId:p.messageId,granted:records.map(()=>accepted?0:135)});
    }else if(p.cmd==='pingreq')send(c,{cmd:'pingresp'});
    else if(p.cmd==='publish'){
      const value=p.payload.toString();
      published.push([p.topic,value]);
      if(p.topic!=='truma/control/aire'||value!=='AUTH')throw Error('never send an equipment command in these tests');
      if(c.ws.readyState===1){
        publish(c,'truma/aire/resultado','AUTH:ACEPTADO',{retain:true}); // ignored
        publish(c,'truma/aire/resultado','AUTH:ACEPTADO',{at:Date.now()-20000}); // accepted only after broker ACK
        pendingAuthAck=()=>{if(c.ws.readyState===1)send(c,{cmd:'puback',messageId:p.messageId,reasonCode:0})};
      }
    }
  }));
  ws.on('close',()=>c.connected=false);
});

(async()=>{
  await new Promise(resolve=>service.listen(0,'127.0.0.1',resolve));
  let browser;
  try{
    const origin='http://127.0.0.1:'+service.address().port, socket=origin.replace(/^http/,'ws')+'/mqtt';
    const mqttfile=await fs.readFile(path.join(path.dirname(require.resolve('mqtt/package.json')),'dist/mqtt.min.js'));
    assert.equal(require('mqtt/package.json').version,'5.10.4');
    const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
    browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROME_PATH||undefined,args:['--no-sandbox']}:undefined);
    const context=await browser.newContext({...devices['iPhone 13'],serviceWorkers:'block'});
    const external=[];
    await context.route('**/*',r=>{
      const url=r.request().url();
      if(new URL(url).origin===origin)return r.continue();
      if(url===cdn)return r.fulfill({contentType:'text/javascript',body:mqttfile});
      external.push(url);return r.abort();
    });
    await context.addInitScript(({runtime,redirect,readToken,controlToken})=>{
      Object.defineProperty(document,'hidden',{get:()=>window.testPageHidden===true});
      const Native=window.WebSocket;
      window.testSockets=[];
      window.WebSocket=class extends Native{
        constructor(url,protocols){
          const normalized=new URL(url).href;
          if(normalized!==runtime)throw Error('Unexpected non-fixture WebSocket '+normalized);
          super(redirect,protocols);
          testSockets.push(normalized);
        }
      };
      localStorage.setItem('camper-read-token',readToken);
      localStorage.setItem('camper-control-token',controlToken);
      window.testPollRegistrations=[];
      const si=window.setInterval.bind(window);
      window.setInterval=(cb,ms,...a)=>{
        if([500,2000,30000].includes(ms)&&!/mqtt\.min\.js/.test(new Error().stack))testPollRegistrations.push(ms);
        return si(cb,ms,...a);
      };
    },{runtime:new URL(remote).href,redirect:socket,readToken:fixtureRead,controlToken:fixtureControl});
    const p=await context.newPage(),errors=[];
    p.on('pageerror',e=>errors.push(String(e)));
    await p.goto(origin+'/',{waitUntil:'load'});
    const badge=p.locator('.demo');
    const status=async val=>waitFor(async()=>await badge.textContent()===val,val);
    const history=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('spity-mqtt-history-v1')||'[]'));
    const control=()=>p.evaluate(()=>({status:ctlStatus,ready,enabled:enabled('agua')}));
    const readFresh=()=>p.evaluate(()=>status==='MQTT CONECTADO'&&Date.now()-(stamp['camper2/mppt50/resumen']||0)<120000);
    const assertPolls=async baseline=>assert.deepEqual(await p.evaluate(()=>testPollRegistrations),baseline,'no additional app intervals after reconnect');
    const active=(token,count)=>waitFor(()=>clients.filter(c=>c.token===token).length===count&&
      clients.findLast(c=>c.token===token&&c.connected),token+' socket '+count);
    const assertSubs=(c,expected)=>assert.deepEqual(c.subs.slice().sort(),expected.slice().sort(),'exactly one subscription per topic per clean session');
    const connectCycle=async count=>{
      await status('MQTT CONECTADO');
      const read=await active(fixtureRead,count),ctl=await active(fixtureControl,count);
      await waitFor(async()=>/CONTROL CONECTADO|ERROR SUSCRIPCIÓN CONTROL/.test((await control()).status),'control subscription acknowledgement');
      assertSubs(read,readSubs);assertSubs(ctl,controlSubs);
      return {read,ctl};
    };
    let {read,ctl}=await connectCycle(1);
    const intervals=await p.evaluate(()=>testPollRegistrations.slice());
    assert(intervals.includes(2000)&&intervals.includes(30000),'observed distinct application timers');
    assert.equal(await readFresh(),false);
    assert.deepEqual(await control(),{status:'CONTROL CONECTADO',ready:true,enabled:false});
    publish(read,readTopic,'23 W | 220 Wh');
    await waitFor(readFresh,'first live solar reading');
    let liveAt=await p.evaluate(t=>stamp[t],readTopic);
    await waitFor(async()=>/ÚLTIMO DATO MQTT/.test(await p.locator('#cacheStatus').textContent()),'live telemetry header');
    assert.equal(await p.evaluate(()=>solarPower()[0].value),23);
    publish(ctl,'truma/estado/conexion','ONLINE');
    publish(ctl,'truma/estado/m5stack','ON');
    await waitFor(async()=>(await control()).enabled,'new control state enables controls without issuing an order');

    for(let i=2;i<=3;i++){
      const earlier=liveAt;
      if(i===2)rejectControl=true;
      read.ws.terminate();ctl.ws.terminate();
      await status('SIN CONEXIÓN');
      assert.equal(await readFresh(),false);
      await waitFor(async()=>!(await control()).ready,'loss invalidates control subscription');
      assert.equal((await control()).enabled,false);
      assert.match(await p.locator('#cacheStatus').textContent(),/GUARDAD/);
      const originalReadClient=read.id, originalControlClient=ctl.id;
      ({read,ctl}=await connectCycle(i));
      assert.equal(read.id,originalReadClient,'MQTT.js retried the same reading client');
      assert.equal(ctl.id,originalControlClient,'MQTT.js retried the same control client');
      assert.equal(await readFresh(),false,'SUBACK alone is not telemetry');
      assert.equal((await control()).ready,i===3);
      publish(read,readTopic,'0 W | 0 Wh',{at:earlier-3000,retain:true});
      publish(read,readTopic,'0 W | 0 Wh',{at:earlier-1000});
      publish(read,readTopic,'99 W | 99 Wh',{at:Date.now()+120000});
      if(!rejectControl){
        publish(ctl,'truma/estado/conexion','ONLINE',{retain:true});
        publish(ctl,'truma/estado/m5stack','ON',{retain:true});
      }
      await delay(250);
      assert.equal(await readFresh(),false,'old or future traffic cannot become live');
      assert.equal(await p.evaluate(t=>get(t),readTopic),i===2?'23 W | 220 Wh':'32 W | 232 Wh');
      assert.equal((await control()).enabled,false,'retained Truma states do not unlock controls');
      const recoveredWatts=30+i;
      const incoming=Date.now()-100;
      publish(read,readTopic,recoveredWatts+' W | '+(200+recoveredWatts)+' Wh',{at:incoming});
      await waitFor(readFresh,'new live reading after reconnect');
      liveAt=await p.evaluate(t=>stamp[t],readTopic);
      assert(liveAt>earlier);
      publish(read,readTopic,'0 W | 0 Wh',{at:earlier,retain:true});
      if(!rejectControl){
        publish(ctl,'truma/estado/conexion','ONLINE');
        publish(ctl,'truma/estado/m5stack','ON');
        await waitFor(async()=>(await control()).enabled,'control accepts truly live states after recovery');
      }
      await delay(100);
      assert.equal(await p.evaluate(()=>solarPower()[0].value),recoveredWatts);
      await assertPolls(intervals);
      rejectControl=false;
    }
    const log=await history();
    assert.deepEqual(log.filter(e=>e.channel==='read').map(e=>e.type),['offline','online','offline','online']);
    assert.deepEqual(log.filter(e=>e.channel==='control').map(e=>e.type),['offline','online']);
    assert(log.filter(e=>e.type==='online').every(e=>e.duration>=4000));
    assert.deepEqual(published,[],'no automatic publish');
    assert.equal(await p.evaluate(()=>testSockets.length),6);
    // Three roles/devices can coexist with the same test tokens and independent IDs.
    const extra=[];
    for(const viewport of [{width:800,height:1100},{width:1440,height:900}]){
      const other=await context.newPage();await other.setViewportSize(viewport);
      other.on('pageerror',e=>errors.push(String(e)));
      await other.goto(origin+'/',{waitUntil:'load'});extra.push(other);
    }
    await waitFor(()=>clients.filter(c=>c.connected).length===6,'six sockets across three simulated devices');
    assert.equal(new Set(clients.filter(c=>c.connected).map(c=>c.id)).size,6);
    const tablet=extra[0];
    const currentControl=await tablet.evaluate(()=>ctl.options.clientId);
    const tc=clients.findLast(c=>c.id===currentControl&&c.connected);
    assert(tc);assertSubs(tc,controlSubs);
    publish(tc,'truma/estado/conexion','ONLINE',{at:Date.now()});publish(tc,'truma/estado/m5stack','ON',{at:Date.now()});
    await waitFor(()=>tablet.evaluate(()=>enabled('agua')),'fresh Truma readings on tablet');
    await tablet.evaluate(()=>render(7,false));
    assert.deepEqual(published,[],'nothing on opening Aire');
    await tablet.evaluate(()=>window.airSend('AUTH'));
    await waitFor(()=>published.length===1,'one mock AUTH');assert.notEqual(await tablet.locator('.air-broad').getAttribute('data-wifi'),'on','not blue before ACK');
    assert(pendingAuthAck);pendingAuthAck();
    await waitFor(async()=>await tablet.locator('.air-broad').getAttribute('data-wifi')==='on','verified AUTH');
    await tablet.evaluate(()=>{window.testPageHidden=true;document.dispatchEvent(new Event('visibilitychange'));document.dispatchEvent(new Event('freeze'));});
    await waitFor(()=>clients.filter(c=>c.connected).length===4,'tablet alone stops its connections');
    await tablet.evaluate(()=>{window.testPageHidden=false;document.dispatchEvent(new Event('visibilitychange'));document.dispatchEvent(new Event('resume'));window.dispatchEvent(new Event('pageshow'));window.dispatchEvent(new Event('online'));});
    await waitFor(()=>clients.filter(c=>c.connected).length===6,'one new read and control after wake');
    assert.equal(await tablet.evaluate(()=>testSockets.length),4);
    assert.equal(await tablet.evaluate(()=>enabled('agua')),false,'no reuse of old Truma state');
    assert.notEqual(await tablet.locator('.air-broad').getAttribute('data-wifi'),'on');
    assert.deepEqual(published,[['truma/control/aire','AUTH']],'no automatic AUTH or actuator commands on wake');
    assert.deepEqual(failures,[]);assert.deepEqual(errors,[]);
    assert(!external.some(u=>/workers\.dev|flespi/.test(u)),'no cloud polling or broker access');
    console.log('✓ '+engine.name()+': MQTT 5 real sobre WebSocket local; dos caídas y recuperaciones, ACL rechazada y recuperada, resuscripciones únicas, caché/fecha/estados, historial y temporizadores sin duplicados');
  }finally{
    await browser?.close();
    for(const ws of broker.clients)ws.terminate();
    await new Promise(resolve=>broker.close(resolve));
    await new Promise(resolve=>service.close(resolve));
  }
})().catch(e=>{console.error(e);process.exitCode=1;});

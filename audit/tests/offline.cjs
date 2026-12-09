const assert=require('node:assert/strict');
const fs=require('node:fs');
const s=fs.readFileSync('index.html','utf8');
const read=(a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert(i>=0&&j>i);return s.slice(i,j)};
const tests=[];
function test(name,fn){fn();tests.push(name);console.log('✓',name)}
test('MQTT: el timestamp fraccional no cruza la medianoche',()=>{
 const fn=new Function(read('function packetTimestamp','const cacheTopics')+'return packetTimestamp')();
 const end=Date.parse('2026-12-08T23:00:00Z');
 const p={properties:{userProperties:{timestamp:[String(end/1000-.0002)]}}};
 assert.equal(fn(p,end+2000),end-1);
 assert.equal(fn({properties:{userProperties:{timestamp:'future'}}},end),null);
 assert.equal(fn({properties:{userProperties:{timestamp:String(end/1000+1)}}},end),null);
});
test('MQTT: volver rápidamente del fondo sin duplicar conexiones',()=>{
 const js=read('let mqttLastForeground=Date.now();','if("serviceWorker"');
 const r=new Function(`const ev={},document={hidden:false,addEventListener:(k,f)=>ev[k]=f},window={addEventListener:(k,f)=>ev[k]=f},navigator={onLine:true};
 const spityConnWindow=15000; let stamp={r:1},ready=true,live={},pending={},lateTruma=null,trumaRetained=null,solarState='ON',solarRetained=true,solarPending={},status='',ctlStatus='',readStarts=0,ctlStarts=0,retired=0;
 const newClient=()=>({connected:true,end:()=>retired++});let ctl=newClient(),client=newClient();
 const readSession={},controlSession={},flushSnapshot=()=>{},refresh=()=>{};
 const connect=()=>{readStarts++;client=newClient()},startControl=()=>{ctlStarts++;ctl=newClient()};
 ${js}
 ev.pageshow();document.hidden=true;ev.visibilitychange();ev.freeze();ev.pagehide();
 const paused=[client,ctl,ready,pending,Object.keys(stamp).length];
 document.hidden=false;ev.visibilitychange();ev.resume();ev.pageshow();ev.online();
 return [paused,readStarts,ctlStarts,retired,mqttSuspended];`)();
 assert.deepEqual(r,[[null,null,false,null,0],1,1,2,false]);
});
test('BroadLink: solo confirmación nueva; al desconectar invalida la indicación local',()=>{
 const js=fs.readFileSync('aire-gold.js','utf8');
 const r=new Function(`let active=7,ready=true,render=()=>{},refresh=()=>{},n=0,c=0;${read('function hasPacketTimestamp','const cacheTopics')}const actual=k=>k==='conexion'?'ONLINE':'ON',window={},e={},ctl={connected:true,on:(k,f)=>e[k]=f,subscribe:(k,p,cb)=>{c++;cb(null,[{qos:1}])},publish:()=>n++};const root={dataset:{},querySelector:()=>root},nav={append(){}};const document={head:{append(){}},body:{},createElement:()=>({setAttribute(){}}),querySelector:()=>null,getElementById:k=>k==='nav'?nav:root,addEventListener(){}};let tick=null;const setTimeout=(f,delay)=>{tick=f;return 12},clearTimeout=()=>{tick=null};const addEventListener=()=>{},setInterval=()=>{},MutationObserver=class{observe(){}},ResizeObserver=MutationObserver;
 ${js}
 const cool=()=>/data-thermal="COOL"/.test(root.innerHTML);window.airSend();e.message('truma/aire/resultado','COOL 24 AUTO:ACEPTADO',{retain:true});const a=!cool();e.message('truma/aire/resultado','COOL 24 AUTO:ACEPTADO',{retain:false,properties:{userProperties:{timestamp:String((Date.now()+60000)/1000)}}});const future=!cool();e.message('truma/aire/resultado','COOL 24 AUTO:ACEPTADO',{retain:false});const b=cool();ctl.connected=false;e.close();window.airSend('OFF');const d=!cool();ctl.connected=true;e.connect();const afterReconnect=!cool(),quietAfterClose=tick===null;window.airSend('AUTH');const scheduled=typeof tick==='function';tick();const expired=root.innerHTML.includes('Sin respuesta; comprueba antes de repetir'),timerCleared=tick===null;return [a,b,d,afterReconnect,n,c,future,quietAfterClose,scheduled,expired,timerCleared];`)();
 assert.deepEqual(r,[true,true,true,true,2,2,true,true,true,true,true]);
});
const storage=new Map(), listeners={};let now,reads=0;
const RealDate=Date;class Clock extends RealDate{constructor(...a){super(...(a.length?a:[now]));}static now(){return now;}}
const solar=new Function('Date','window','localStorage','snapshot','solarSources','solarLabels','sourceEnergy','dailySourceEnergy','fmt',
 read('const solarWh=text=>{','const tempVal=k=>')+'return {solarDateKey,recordSolarDay,solarMonth,solarYear,solarDayWh};')
 (Clock,{addEventListener:(k,f)=>listeners[k]=f},{get length(){return storage.size;},key:i=>[...storage.keys()][i],getItem:k=>{reads++;return storage.get(k)??null},setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},{},['mppt50/resumen','mppt/resumen','shunt/resumen'],['50','30','REDA'],v=>Number(v),()=>null,(v,u)=>v+u);
const time=s=>now=Date.parse(s);
const receive=(topic,raw)=>solar.recordSolarDay('camper2/'+topic,raw,now);
test('Solar: medianoche Madrid en invierno y verano',()=>{
 for(const [a,b,day1,day2] of [['2027-01-02T22:59:59Z','2027-01-02T23:00:00Z','2027-01-02','2027-01-03'],['2027-07-02T21:59:59Z','2027-07-02T22:00:00Z','2027-07-02','2027-07-03']]){
  time(a);assert.equal(solar.solarDateKey(new Clock()),day1);
  time(b);assert.equal(solar.solarDateKey(new Clock()),day2);
 }
});
test('Solar: no borra con cero ni duplica el agregado',()=>{
 time('2027-01-02T11:00:00Z');
 receive('mppt50/resumen','31');receive('mppt/resumen','18');receive('shunt/resumen','11');
 receive('solar/acumulados','HOY:60Wh');receive('solar/acumulados','HOY:0Wh');receive('mppt50/resumen','0');
 assert.equal(solar.solarDayWh('2027-01-02'),60);
 assert.equal(solar.solarMonth().wh,60);
 assert.equal(solar.solarYear().wh,60);
});
test('Solar: caché de períodos, invalidación y cambio de año/mes',()=>{
 reads=0;
 for(let i=0;i<100;i++){assert.equal(solar.solarMonth().wh,60);assert.equal(solar.solarYear().wh,60);}
 assert.equal(reads,0);
 receive('solar/acumulados','HOY:90Wh');assert.equal(solar.solarYear().wh,90);
 storage.set('camper-solar-day:2027-01-01','[15,0,0,0]');
 listeners.storage({key:'camper-solar-day:2027-01-01'});assert.equal(solar.solarYear().wh,105);
 time('2027-01-31T23:00:00Z');assert.equal(solar.solarMonth().wh,0);assert.equal(solar.solarYear().wh,105);
 time('2027-12-31T23:00:00Z');assert.equal(solar.solarYear().wh,0);
 assert.equal(storage.size,2,'history remains stored after calendar rollovers');
});
console.log(tests.length+' grupos superados sin red ni credenciales');
(async()=>{
 const hooks={}, store=new Map();
 let network=true;
 const cache={put:async(k,v)=>{store.set(k,v)},match:async k=>store.get(k)?.clone()};
 const self={location:new URL('https://preview.test/sw.js'),clients:{claim:async()=>{}},skipWaiting:async()=>{},addEventListener:(k,fn)=>hooks[k]=fn};
 new Function('self','caches','fetch',fs.readFileSync('sw.js','utf8'))(self,{
  open:async()=>cache,keys:async()=>[],delete:async()=>true,
 },async()=>{if(!network)throw Error('offline');return new Response('<html><body>Prueba</body></html>');});
 let result;hooks.install({waitUntil:p=>result=p});await result;
 const asset='https://preview.test/alerts/engine.mjs?v=432';
 const cachedModule=async(url=asset)=>{hooks.fetch({request:{mode:'cors',url},respondWith:p=>result=p});return result};
 const navigate=async()=>{hooks.fetch({request:{mode:'navigate',url:'https://preview.test/'},respondWith:p=>result=p});return result};
 network=false;assert.equal((await cachedModule()).status,200);assert.equal((await cachedModule('https://preview.test/vendor/mqtt-5.10.4.min.js')).status,200);const offline=await navigate();assert.match(await offline.text(),/Copia guardada/);
 network=true;const online=await navigate();assert.doesNotMatch(await online.text(),/Copia guardada/);
 assert.equal(online.status,200);
 console.log('✓ Service worker: navegación en caché y vuelta a respuesta de red (simulado)');
})().catch(error=>{console.error(error);process.exitCode=1});

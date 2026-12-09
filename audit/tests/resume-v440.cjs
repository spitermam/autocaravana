/* Exercise the app in WebKit/Chromium with local routes, mock MQTT, storage, and clock.
   No device orders; even unexpected writes to the mock transports fail. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),p=require('node:path');
const {chromium,webkit,devices}=require('playwright');
const root=p.resolve(process.argv[2]||'.'), origin='https://spity-resume.test';
const sizes=[['iPhone vertical',devices['iPhone 13']],['iPhone horizontal',devices['iPhone 13 landscape']],['iPad vertical',devices['iPad Mini']],['iPad horizontal',devices['iPad Mini landscape']],['PC vertical',{viewport:{width:1080,height:1440}}],['PC horizontal',{viewport:{width:1440,height:900}}]];
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png'};
(async()=>{
 const eng=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
 const b=await eng.launch(eng===chromium?{executablePath:process.env.CHROME_PATH,args:['--no-sandbox']}:undefined);
 try{
 for(const [name,profile] of sizes){
  const c=await b.newContext({...profile,serviceWorkers:'block'});let domFail=false,forbidden=0;
  try{
   await c.addInitScript(()=>{
    const at0=Date.parse('2027-01-02T18:00:00Z');let now=at0,hidden=false;
    const OriginalDate=Date;window.Date=class extends OriginalDate{constructor(...a){super(...(a.length?a:[now]))}static now(){return now}};
    Object.defineProperty(document,'hidden',{get:()=>hidden});
    window.sleepFor=ms=>{hidden=true;document.dispatchEvent(new Event('visibilitychange'));now+=ms;hidden=false;document.dispatchEvent(new Event('visibilitychange'));};
    window.advance=ms=>{now+=ms};window.cacheWrites=0;
    const setItem=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='camper-telemetry-v1')cacheWrites++;return setItem.call(this,k,v)};
    const browserFetch=window.fetch.bind(window);
    window.fetch=(url,options)=>{
     const u=new URL(String(url),location.href);
     if(u.hostname==='autocaravana-api.spitermam.workers.dev')return browserFetch('/__tuya'+u.pathname,options);
     if(u.hostname==='autocaravana-ewelink.spitermam.workers.dev')return browserFetch('/__ewelink'+u.pathname,options);
     return browserFetch(url,options);
    };
    window.fake=[];window.realCommands=0;
    window.mqtt={connect(url,options){
     const h={};const x={connected:false,options,on(k,f){(h[k]??=[]).push(f)},emit(k,...a){if(k==='connect')this.connected=true;if(k==='close')this.connected=false;for(const f of h[k]||[])f(...a)},subscribe(k,o,cb){cb(null,[{topic:k,qos:0}])},end(){this.connected=false},publish(){window.realCommands++;throw Error('unexpected equipment command')}};
     fake.push(x);return x;
    }};
    localStorage.setItem('camperTuyaKey','test-only');localStorage.setItem('vi_spity_ewelink_key','test-only');
   });
   await c.route('**/*',async r=>{
    const u=new URL(r.request().url()),method=r.request().method();
    if(u.origin===origin&&u.pathname.startsWith('/__')){
     const headers={'access-control-allow-origin':'*','access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'GET, POST, OPTIONS'};
     if(method==='OPTIONS')return r.fulfill({status:204,headers});
     if(method==='GET'&&['/__tuya/tuya/properties','/__tuya/tuya/garage'].includes(u.pathname)){
      const props=[['switch',true],['voltage',2321],['current',1234],['power',2800],['energy',12345],['fre',50],['temp',24]];
      return r.fulfill({headers,status:200,json:u.pathname.endsWith('garage')?{online:!domFail}:domFail?{success:false}:{success:true,propiedades:{properties:props.map(([code,value])=>({code,value}))}}});
     }
     if(u.pathname==='/__ewelink/gold/api'&&method==='POST'&&r.request().postDataJSON().action==='state'){
      return r.fulfill({headers,status:200,json:{ok:!domFail,connected:!domFail,confirmed:!domFail,lights:[{channel:0,state:'off'},{channel:1,state:'on'}]}});
     }
     forbidden++;return r.abort();
    }
    if(u.origin!==origin)return r.abort();
    const file=p.join(root,u.pathname==='/'?'index.html':u.pathname);
    try{return r.fulfill({contentType:mime[p.extname(file)]||'application/octet-stream',body:await fs.readFile(file)})}catch{return r.fulfill({status:404})}
   });
   await c.route('**/vendor/mqtt-5.10.4.min.js',r=>r.fulfill({body:'/* fixture */',contentType:'text/javascript'}));
   const page=await c.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
   await page.goto(origin+'/');await page.waitForFunction(()=>typeof spityAlertEngine==='function'&&Boolean(document.querySelector('.air-nav')));
   await page.evaluate(()=>{
    connect('dummy-read');fake.at(-1).emit('connect');
    const entries={'camper2/bateria/soc':'73 %','camper2/bateria/voltaje':'13.5 V | 141 Ah','camper2/bateria/temperatura':'17 °C','camper2/bateria/corriente':'+4 A | +40 W | CARGA','camper2/mopeka/porcentaje':'59%','camper2/mopeka/temperatura_bateria':'Temperatura: 20 °C | Pila: 2.9 V','camper2/cargador/resumen':'Conectado | 12 W','camper2/mppt50/resumen':'30 W | 20 Wh','camper2/mppt/resumen':'40 W | 0 Wh','camper2/shunt/resumen':'50 W | 25 Wh','camper2/solar/acumulados':'HOY:60Wh | MES:105Wh | AÑO:205Wh','truma/estado/temperatura':'9.2','truma/estado/agua_temperatura':'37','truma/estado/consigna':'21'};
    window.sendReading=(key,value,type='dated')=>fake.filter(x=>x.options.username==='dummy-read').at(-1).emit('message',key,value,{retain:type==='retained',properties:{userProperties:type==='undated'?{}:{timestamp:String(Date.now()/1000)}}});
    Object.entries(entries).forEach(([k,v])=>sendReading(k,v));refresh();window.dispatchEvent(new Event('pagehide'));
    window.homeSavedCheck=()=>({w:document.querySelector('.g57reading').innerText,saved:document.querySelectorAll('path[data-flow-saved]').length,moving:document.querySelectorAll('animateMotion[repeatCount="indefinite"]').length,info:document.querySelector('#cacheStatus')?.innerText,at:snapshot['camper2/bateria/soc']?.at});
    render(5,false);
   });
   await page.waitForFunction(()=>document.querySelector('.meter49-state')?.dataset.status==='on'&&document.querySelector('button.ew6[data-state="on"]'));
   domFail=true;
   const resumed=await page.evaluate(()=>{
    render(0,false);sleepFor(26*60000);
    return homeSavedCheck();
   });
   assert.match(resumed.info,/DATOS GUARDADOS/);assert.match(resumed.w,/30 W/);
   assert(resumed.saved>=3,'frozen overlays after >15 minutes');assert.equal(resumed.moving,0);
   const readingChecks=await page.evaluate(()=>{
    const x=fake.at(-1);
    // Retained zero and an invalid live reading must not erase the display snapshot.
    sendReading('camper2/mppt50/resumen','0 W | 0 Wh','retained');
    x.emit('connect');
    sendReading('camper2/mppt50/resumen','INVALID');
    sendReading('camper2/bateria/soc','101%');
    sendReading('camper2/bateria/soc','0%','undated');
    refresh();
    render(1,false);
    const solar=[...document.querySelectorAll('.solar-page .device .value')].map(e=>e.innerText);
    const led=[...document.querySelectorAll('.v336-solar-led')].map(e=>e.dataset.fresh);
    render(2,false);
    const battery=document.querySelector('.watch-battery').innerText;
    render(3,false);
    const truma=document.querySelector('.truma-page').innerText;
    const locked=!enabled('calefaccion')&&!enabled('agua');
    render(4,false);
    const solarTotals=[solarDayWh(solarDateKey(new Date())),solarMonth().wh,solarYear().wh];
    render(6,false);const settings=!!document.querySelector('#cacheStatus');
    render(7,false);const air=document.querySelector('.air-gold .air-head').innerText;
    render(5,false);
    return {solar,led,battery,truma,locked,solarTotals,settings,air};
   });
   assert.deepEqual(readingChecks.solar,['30 W','40 W','50 W']);
   assert.deepEqual(readingChecks.led,['0','0','0']);
   assert.match(readingChecks.battery,/73\s*%/);assert.match(readingChecks.battery,/13,5 V/);
   assert.match(readingChecks.truma,/9,2\s*°C/);assert.match(readingChecks.truma,/37\s*°C/);assert(readingChecks.locked);
   assert.deepEqual(readingChecks.solarTotals,[60,105,205]);
   assert(readingChecks.settings);assert.match(readingChecks.air,/MQTT no disponible/);
   await page.waitForFunction(()=>document.querySelector('.meter49-state')?.dataset.status==='unknown'&&document.querySelectorAll('button.ew6[data-state="unknown"]').length===2);
   assert.deepEqual(await page.locator('.gp47-value').allTextContents(),['232.1 V','1.234 A','280.0 W','12.345 kWh','50 Hz','24 °C']);
   assert(await page.locator('[data-meter49=garage]').isDisabled());
   await page.waitForFunction(()=>document.querySelector('.meter49-note')?.textContent.includes('Portón sin conexión')&&document.querySelector('.ew6bar .ew6note')?.textContent.includes('sin conexión'));
   await page.evaluate(()=>render(0,false));
   await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
   await page.reload();
   await page.waitForFunction(()=>document.querySelector('.g57 [data-flow-point][transform]'));
   assert.match(await page.locator('#cacheStatus').innerText(),/DATOS GUARDADOS/);
   assert.equal(await page.evaluate(()=>daily()[1]),0,'valid zero Wh stays a known reading after reload');
   const after=await page.evaluate(()=>{
    const at=snapshot['camper2/bateria/soc']?.at;
    advance(27*3600000);refresh();
    const totals=[solarDayWh(solarDateKey(new Date())),solarMonth().wh,solarYear().wh];
    const frozen=document.querySelectorAll('path[data-flow-saved]').length;
    connect('dummy-read');const x=fake.at(-1);x.emit('connect');
    const send=(k,v)=>x.emit('message','camper2/'+k,v,{retain:false,properties:{userProperties:{timestamp:String(Date.now()/1000)}}});
    send('mppt50/resumen','0 W | 0 Wh');refresh();
    const liveZero=solar()[0];const writes=cacheWrites;
    send('mppt50/resumen','0 W | 0 Wh');send('mppt50/resumen','0 W | 0 Wh');
    return {at,totals,frozen,liveZero,writes,after:cacheWrites,realCommands};
   });
   assert.equal(after.at,resumed.at,'invalid and undated zero leave the saved date untouched');
   assert.deepEqual(after.totals,[0,105,205]);assert(after.frozen>=3);assert.equal(after.liveZero,0);
   assert.equal(after.writes,after.after);assert.equal(after.realCommands,0);assert.equal(forbidden,0);assert.deepEqual(errors,[]);
   console.log(eng.name()+': '+name+' PASS 26 min en segundo plano, recarga, datos y flechas estáticos, fechas y bloqueos');
  }finally{await c.close()}
 }
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});

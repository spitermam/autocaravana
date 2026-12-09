/* Integration regression in a local browser. All broker traffic and commands are mocks. */
const {chromium,webkit,devices}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises'),path=require('node:path');
const root=path.resolve(process.argv[2]||'.');
const types={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png'};
(async()=>{
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const b=await engine.launch(engine===chromium?{executablePath:process.env.CHROME_PATH||undefined,args:['--no-sandbox']}:{});
  try {
   for(const [width,height] of [[390,710],[844,390]]){
    const c=await b.newContext({...devices['iPhone 13'],viewport:{width,height},screen:{width,height},deviceScaleFactor:1,timezoneId:'Europe/Madrid',serviceWorkers:'block'});
    const tuya=[];
    await c.route('**/*',async r=>{
      const u=new URL(r.request().url());
      if(u.origin==='https://autocaravana-api.spitermam.workers.dev'){
        tuya.push([r.request().method(),u.pathname]);
        const data=u.pathname==='/tuya/garage'?{online:true}:{success:true,propiedades:{properties:[{code:'switch',value:true}]}};
        return r.fulfill({contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(data)});
      }
      if(u.origin!=='http://spity.test')return r.abort();
      const f=path.join(root,u.pathname==='/'?'index.html':u.pathname);
      try{return r.fulfill({contentType:types[path.extname(f)]||'application/octet-stream',body:await fs.readFile(f)})}
      catch{return r.fulfill({status:404})}
    });
    await c.route('**/vendor/mqtt-5.10.4.min.js',r=>r.fulfill({body:'/* fixture */',contentType:'text/javascript'}));
    await c.addInitScript(()=>{
      let now=Number(sessionStorage.getItem('test-now'))||Date.parse('2026-12-08T22:59:40Z');
      localStorage.setItem('camperTuyaKey','test-only');
      window.poll30=[];
      const interval=window.setInterval.bind(window);
      window.setInterval=(fn,ms,...a)=>{if(ms===30000)poll30.push(fn);return interval(fn,ms,...a);};
      const Real=Date;
      window.Date=class extends Real{constructor(...a){super(...(a.length?a:[now]));}static now(){return now;}};
      window.advance=n=>{now+=n;sessionStorage.setItem('test-now',String(now));return now};
      window.fake=[];
      window.mqtt={connect(url,options){
        const e={}, sent=[],subs=[];
        const x={options,sent,subs,connected:true,on(k,f){(e[k]??=[]).push(f)},emit(k,...a){for(const f of e[k]||[])f(...a)},subscribe(topic,o,cb){subs.push(topic);cb(null,[{topic,qos:o.qos}]);},end(){x.connected=false},publish(topic,value,opt,cb){sent.push({topic,value,opt});cb?.(null,{reasonCode:0})}};
        fake.push(x);
        return x;
      }};
    });
    const p=await c.newPage(),errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto('http://spity.test/',{waitUntil:'load'});
    await p.waitForFunction(()=>document.documentElement.hasAttribute('data-reda-off-art'),null,{polling:50});
    await p.waitForTimeout(500);
    await p.evaluate(()=>poll30.forEach(fn=>fn()));
    await p.waitForTimeout(150);
    assert.deepEqual(tuya,[],'Tuya does not poll from Home');
    await p.evaluate(()=>render(5));
    await p.waitForFunction(()=>document.querySelector('.meter49-note')?.textContent.includes('Tuya conectado'),null,{polling:50});
    assert(tuya.some(([m,u])=>m==='GET'&&u==='/tuya/properties'));
    assert(tuya.some(([m,u])=>m==='GET'&&u==='/tuya/garage'));
    await p.evaluate(()=>render(0));
    const checks=tuya.length;
    await p.evaluate(()=>poll30.forEach(fn=>fn()));
    await p.waitForTimeout(150);
    assert.equal(tuya.length,checks,'no further Tuya calls after leaving');
    const result=await p.evaluate(async()=>{
      const k='camper2/', readFixture='fixture-read', m5='solar/ciclos_m5stack';
      const pack=(retain,at)=>({retain,properties:{userProperties:{timestamp:at===null?undefined:[String(at/1000)]}}});
      const start=Date.now();
      connect(readFixture);
      const read=fake.at(-1),mqtt5=read.options.protocolVersion;
      read.emit('connect');
      const receive=(t,v,at=Date.now(),retain=false)=>read.emit('message',k+t,v,pack(retain,at));
      const charger='cargador/resumen', shunt='shunt/resumen', source50='mppt50/resumen', source30='mppt/resumen', bs='bateria/corriente', acc='solar/acumulados';
      const live={
        [source50]:'30 W | 200 Wh',[source30]:'40 W | 260 Wh',[shunt]:'50 W | 118 Wh',
        [charger]:'Conectado | 12 W',[bs]:'+4 A | +40 W | CARGA'
      };
      const home=()=>{refresh();return [
        ...[...document.querySelectorAll('.v334-mppt-led')].map(e=>Number(e.dataset.on)),
        ...['reda','ip22'].map(n=>document.querySelector('img[alt="'+n+'"][data-led]').dataset.led==='on'?1:0),
        document.querySelectorAll('#view animateMotion').length,
        document.querySelectorAll('.g57desktopwires .f56live[data-spity-original]').length,
      ]};
      const solarLeds=()=>{render(1);const led=[...document.querySelectorAll('.solar-page .v336-solar-led')];
        const icon=document.querySelector('.source-art[data-device="reda"] svg:not(.pv-icon)'),rect=icon.getBoundingClientRect();
        const ret={state:led.map(e=>Number(e.dataset.on)),shown:led.every(e=>{const r=e.getBoundingClientRect();return r.width>=7&&r.height>=7&&getComputedStyle(e).visibility==='visible';}),bg:getComputedStyle(icon).backgroundImage,size:[rect.width,rect.height]};render(0);return ret;
      };
      async function pixel(src,x,y){
        const i=new Image();i.src=src;await i.decode();
        const c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight;
        const ctx=c.getContext('2d');ctx.drawImage(i,0,0);
        return [...ctx.getImageData(x,y,1,1).data];
      }
      const imageUrl=css=>css.match(/^url\(["']?(.*?)["']?\)$/)?.[1];
      for(const [t,v] of Object.entries(live))receive(t,v,start-130000,true);
      const cached=home();
      for(const [t,v] of Object.entries(live))receive(t,v);
      const positives=home(), solarOn=solarLeds();
      const cacheNode=document.getElementById('cacheStatus').firstChild;
      refresh();
      const quietHeader=document.getElementById('cacheStatus').firstChild===cacheNode;
      advance(10);
      receive('solar/produccion','50:0W | 30:0W | REDA:0W | T:0W',Date.now(),true);
      const prefersLive=JSON.stringify(solarPower().map(x=>x.value))===JSON.stringify([30,40,50]);
      receive(source50,'5 W | 1 Wh',start-10000,true);
      const retainedPreserves=stamp[k+source50]===start&&get(k+source50)===live[source50];
      advance(20);
      for(const t of [source50,source30,shunt])receive(t,'0 W | 0 Wh');
      receive(charger,'Desconectado | 12 W');
      receive(bs,'0 A | 0 W | REPOSO');
      const zero=home(), solarOff=solarLeds();
      const offFilter=getComputedStyle(document.querySelector('img.led216off[alt="reda"]')).filter.includes('#led216off');
      const ip22Off=document.querySelector('img.led216off[alt="ip22"]').getAttribute('src');
      const radOn=imageUrl(solarOn.bg),radOff=imageUrl(solarOff.bg);
      const artwork={
        sizes:[solarOn.size,solarOff.size],solarUsesOriginal:radOn?.endsWith('/gold57/reda.webp'),solarUsesMask:radOff?.startsWith('data:image/png'),
        redOn:await pixel(radOn,218,104),redOff:await pixel(radOff,218,104),redCore:await pixel(radOff,210,104),
        unchanged:JSON.stringify(await pixel(radOn,80,40))===JSON.stringify(await pixel(radOff,80,40)),
        ipOn:await pixel('gold57/ip22.webp',145,230),ipOff:await pixel(ip22Off,145,230),
      };
      // A fresh 0 W shunt, cached battery and cached other sources must not animate inferred alternator.
      advance(20);receive(bs,'+4 A | +40 W | CARGA');
      read.emit('close');
      read.emit('connect');
      advance(1000);
      receive(shunt,'0 W | 0 Wh');
      const mixed=home();
      const resubs=read.subs.slice();
      receive(m5,'37082',start-1000,true);
      render(6);
      const counter=()=>document.getElementById('m5CyclesReading')?.textContent;
      const savedCount=counter();
      receive(m5,'37083');
      receive('bateria/ciclos','38');
      const freshCount=counter(),separateBattery=get(k+'bateria/ciclos');
      advance(50);
      receive(m5,'6');
      receive(m5,'37081',start-2000);
      const rebootCount=counter();
      receive(acc,'HOY:1128Wh | MES:4,09kWh | AÑO:10,42kWh');
      const totals=()=>[solarDayWh(solarDateKey(new Date())),solarMonth().wh,solarYear().wh];
      const pre=totals(), old=Date.now();
      advance(25000);
      receive(acc,'HOY:1128Wh | MES:4,09kWh | AÑO:10,42kWh',old);
      receive(acc,'HOY:1128Wh | MES:4,09kWh | AÑO:10,42kWh'); // republished with a new broker timestamp
      const midnight=totals();
      receive(acc,'HOY:670 Wh | MES:4,76 kWh | AÑO:11,09 kWh',null);
      receive(source50,'45 W | 670 Wh',null);
      const undated=[totals(),solar()[0],daily()[0]];
      receive(acc,'HOY:890 Wh | MES:4,98 kWh | AÑO:11,31 kWh',Date.now()+1000);
      const future=totals();
      receive(acc,'HOY:0 Wh | MES:4,09kWh | AÑO:10,42kWh');
      const midnightZero=totals();
      startControl('fixture-control',false);
      const control=fake.at(-1);control.emit('connect');
      const tr=(n,v,at=Date.now(),retain=false)=>control.emit('message','truma/estado/'+n,v,pack(retain,at));
      for(const [n,v] of Object.entries({conexion:'ONLINE',m5stack:'ON',seguridad:'ON',agua:'OFF'}))tr(n,v,Date.now()-400);
      for(const [n,v] of Object.entries({conexion:'ONLINE',m5stack:'ON',seguridad:'ON',agua:'OFF'}))tr(n,v,Date.now()+500);
      sendTrumaCommand('agua','ON');const noReplayCommand=control.sent.length===0;
      advance(30);
      for(const [n,v] of Object.entries({conexion:'ONLINE',m5stack:'ON',seguridad:'ON',agua:'OFF'}))tr(n,v);
      advance(20);
      sendTrumaCommand('agua','ON');const orderTime=Date.now();
      advance(30);
      tr('agua','ON',orderTime-1);const oldAckBlocked=!!pending;
      tr('agua','ON');const newAckCleared=!pending;
      return {quietHeader,prefersLive,undated,future,cached,positives,zero,mixed,solarOn:{state:solarOn.state,shown:solarOn.shown},solarOff:{state:solarOff.state,shown:solarOff.shown},artwork,offFilter,mqtt5,retainedPreserves,resubs,savedCount,freshCount,separateBattery,rebootCount,pre,midnight,midnightZero,noReplayCommand,oldAckBlocked,newAckCleared,commands:control.sent};
    });
    assert.equal(result.mqtt5,5);
    assert.deepEqual(result.cached,[0,0,0,0,0,0]);
    assert.deepEqual(result.positives.slice(0,4),[1,1,1,1]);assert(result.positives[4]>0);
    if(width>height)assert(result.positives[5]>0,'animated SVG paths are reanchored synchronously');
    assert.deepEqual(result.solarOn,{state:[1,1,1],shown:true});
    assert.deepEqual(result.zero,[0,0,0,0,0,0]);assert.deepEqual(result.solarOff,{state:[0,0,0],shown:true});
    assert.deepEqual(result.mixed,[0,0,0,0,0,0]);assert(result.offFilter);
    assert(result.retainedPreserves);
    assert(result.quietHeader&&result.prefersLive);
    assert.deepEqual(result.undated,[[0,4090,10420],45,null]);
    assert.deepEqual(result.future,[0,4090,10420]);
    const art=result.artwork;
    assert(art.solarUsesOriginal&&art.solarUsesMask&&art.unchanged);
    assert.deepEqual(art.sizes[0],art.sizes[1]);
    assert(art.redOn[1]-Math.max(art.redOn[0],art.redOn[2])>100);
    assert(art.redOff[1]-Math.max(art.redOff[0],art.redOff[2])<10&&Math.max(...art.redCore.slice(0,3))<90);
    assert(art.ipOn[1]>200&&Math.max(...art.ipOff.slice(0,3))<90);

    assert.deepEqual(result.resubs,['camper2/#','truma/estado/#','camper2/#','truma/estado/#']);
    assert.match(result.savedCount,/37[.\s]?082.*guardado/);assert.match(result.freshCount,/37[.\s]?083$/);
    assert.equal(result.separateBattery,'38');assert.match(result.rebootCount,/: 6$/);
    assert.deepEqual(result.pre,[1128,4090,10420]);assert.deepEqual(result.midnight,[0,4090,10420]);assert.deepEqual(result.midnightZero,[0,4090,10420]);
    assert(result.noReplayCommand&&result.oldAckBlocked&&result.newAckCleared);
    assert.deepEqual(result.commands,[{topic:'truma/control/agua',value:'ON',opt:{qos:1,retain:false}}]);
    const restoredDate=await p.evaluate(()=>{
      advance(Date.parse('2026-12-31T22:59:40Z')-Date.now());
      const x=fake[0]; const msg=(topic,value,timestamp=Date.now()/1000,retain=false)=>x.emit('message','camper2/'+topic,value,{retain,properties:{userProperties:{timestamp}}});
      for(const [k,v] of Object.entries({'mppt50/resumen':'30 W | 20 Wh','mppt/resumen':'10 W | 25 Wh','shunt/resumen':'5 W | 15 Wh','cargador/resumen':'Conectado | 12 W','bateria/corriente':'+4 A | +40 W | CARGA'}))msg(k,v);
      msg('solar/acumulados','HOY:60Wh | MES:9,22kWh | AÑO:15,42kWh');
      render(0);
      assertFixture();
      advance(1000);
      // An undated observation and a retained replay must not displace trusted cached power.
      x.emit('message','camper2/mppt50/resumen','99 W | 100 Wh',{retain:false});
      msg('mppt50/resumen','0 W | 1 Wh',Date.now()/1000,true);
      // This is the handler used by visibility/pagehide in the running app.
      window.dispatchEvent(new Event('pagehide'));
      function assertFixture(){if(!document.querySelector('.g57 animateMotion[repeatCount="indefinite"]'))throw Error('fixture did not render live wires')}
      return solarDateKey(new Date());
    });
    assert.equal(restoredDate,'2026-12-31');
    await p.reload({waitUntil:'load'});
    await p.waitForFunction(()=>document.querySelector('.g57 [data-flow-point][transform]'));
    const readRestore=()=>p.evaluate(()=>{
      const view=document.querySelector('.g57');
      const path=view.querySelector('.g57brightarrow[data-flow-point][transform]');
      return {title:view.querySelector('h2').textContent,w:view.querySelector('.g57sources .g57reading').innerText,
       restored:view.querySelectorAll('path[data-flow-saved]').length,moving:view.querySelectorAll('animateMotion[repeatCount="indefinite"]').length,
       pv:[...view.querySelectorAll('.g57drop[data-flow-saved].lit .pvChevrons')].map(e=>getComputedStyle(e).animationName),
       frozen:path?.getAttribute('transform')??null,savedLabel:document.querySelector('#cacheStatus')?.textContent,
       led:[...view.querySelectorAll('[data-led],[data-on]')].map(e=>e.dataset.led??e.dataset.on),
       totals:[solarDayWh(solarDateKey(new Date())),solarMonth().wh,solarYear().wh]};
    });
    const restore=await readRestore();
    assert.match(restore.title,/DATOS GUARDADOS/);
    assert.match(restore.savedLabel,/DATOS GUARDADOS/);
    assert.match(restore.w,/30 W/);
    assert(restore.restored>=3);assert.equal(restore.moving,0);
    assert.deepEqual(restore.pv,['none','none','none']);
    assert.deepEqual(restore.led,['0','0','off','off','off']);
    assert.deepEqual(restore.totals,[60,9220,15420]);
    assert.match(restore.frozen,/^translate\([0-9.-]+ [0-9.-]+\) rotate\([0-9.-]+\)$/,'frozen chevron is positioned on its path');
    await p.waitForTimeout(140);assert.equal((await readRestore()).frozen,restore.frozen);
    await p.evaluate(()=>{advance(20000);refresh()});
    const newYear=await readRestore();
    assert.deepEqual(newYear.totals,[0,0,0]);
    assert(newYear.restored>0,'prior observations are displayed only as frozen wire overlays');
    await p.evaluate(()=>{advance(16*60000);refresh()});
    const expired=await readRestore();
    assert(expired.restored>0,'saved arrows have no arbitrary 15-minute timeout');assert.equal(expired.moving,0);
    const trim=await p.evaluate(()=>{
      connect('fixture-read');const x=fake.at(-1);x.emit('connect');
      const msg=(topic,value)=>x.emit('message','camper2/'+topic,value,{retain:false,properties:{userProperties:{timestamp:String(Date.now()/1000)}}});
      msg('solar/acumulados','HOY:50Wh | MES:50Wh | AÑO:50Wh');
      advance(Date.parse('2027-01-31T23:00:00Z')-Date.now());refresh();
      return [solarDayWh(solarDateKey(new Date())),solarMonth().wh,solarYear().wh];
    });
    assert.deepEqual(trim,[0,0,50]);
    assert.deepEqual(errors,[]);
    console.log(`✓ ${engine.name()} ${width}×${height}: LEDs y cables, reconexión MQTT, ciclos M5Stack, medianoche y rechazo de estados/confirmaciones antiguos`);
    await c.close();
   }
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

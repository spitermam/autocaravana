/* Desktop controls visual regression. All traffic and hardware responses are local. */
const {chromium,devices}=require('playwright');
const fs=require('node:fs/promises'),p=require('node:path');
const assert=require('node:assert/strict');
const root=p.resolve(process.argv[2]||'.');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--no-sandbox']});
 try{
 for(const [w,h] of [[1440,900],[900,1440],[1280,720],[1024,600]]){
  const c=await b.newContext({viewport:{width:w,height:h},reducedMotion:'reduce'});
  const x=await c.newPage();const errors=[]; x.on('pageerror',e=>errors.push(e.message));
  await x.route('**/*',async r=>{
    const u=new URL(r.request().url());if(u.hostname!=='spity.test')return r.abort();
    const f=p.join(root,u.pathname==='/'?'index.html':u.pathname);
    try{return r.fulfill({contentType:({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.css':'text/css'})[p.extname(f)]||'application/octet-stream',body:await fs.readFile(f)})}
    catch{return r.fulfill({status:404})}
  });
  await x.goto('http://spity.test/');
  await x.evaluate(()=>render(3));
  await x.waitForFunction(()=>getComputedStyle(document.querySelector('.truma-page')).zoom==='1');
  const volume=await x.evaluate(()=>{
    const r=q=>{const el=document.querySelector(q),b=el.getBoundingClientRect();return [b.x,b.y,b.width,b.height,b.bottom]};
    return ['.general','.security-lock','.truma-page>div:nth-child(4)','.truma-page>div:nth-child(5)','.truma-reference img','#nav'].map(r)
  });
  const [g,lock,heat,water,trumaImage,nav]=volume;
  assert(g[3]<heat[3]/2&&g[3]<water[3]/2, w+' general compact');
  assert(g[1]<=lock[1]+1&&lock[4]<=g[4]+1&&lock[3]>=58,w+' shield grows without overflow');
  assert(heat[0]+heat[2]<=water[0]+1&&water[4]<=nav[1]+1&&trumaImage[3]>=65,w+' panels side-by-side nominal size');
  await x.evaluate(()=>{
   const subs=[];
   ctl={connected:true,on(){},subscribe(...a){subs.push(a[0]);a.at(-1)(null,[{qos:1}])},publish(){throw Error('Control command prohibited for this test')}};
   ready=true;
   render(7);
   refresh();
  });
  await x.waitForFunction(()=>document.querySelector('.air-head b')?.textContent.includes('esperando datos recientes'));
  assert.match(await x.locator('.air-result').innerText(),/Esperando estado ONLINE y M5Stack ON/);
  assert(await x.locator('.air-power button').first().isDisabled());assert(await x.locator('.air-power button').last().isDisabled());
  await x.evaluate(()=>{
    live.conexion={value:'ONLINE',at:Date.now()};
    live.m5stack={value:'ON',at:Date.now()};
    refresh();
  });
  assert.match(await x.locator('.air-head b').innerText(),/MQTT conectado/);
  assert(await x.locator('.air-power button').first().isDisabled(),'without security, activation remains locked');
  assert.equal(await x.locator('.air-power button').last().isDisabled(),false,'OFF remains available with a confirmed online session');
  const boxes=await x.evaluate(()=>{
    const r=q=>{const el=document.querySelector(q),b=el.getBoundingClientRect();return [b.x,b.y,b.width,b.height,b.right,b.bottom]};
    return ['.air-gold','.air-device','.air-art','.air-broad svg','.air-box:has(.air-temp)','.air-temp button:nth-child(3)','.air-power button','#nav'].map(r)
  });
  const [air,device,ac,bl,temp,plus,power,anav]=boxes;
  assert(ac[0]>=device[0]&&bl[4]<=device[4]&&ac[4]<=bl[0]+1,'graphics proportioned in common column');
  assert(temp[0]<=plus[0]&&temp[4]>=plus[4],'plus key is not clipped');
  assert(power[3]>=56&&power[3]<=91,'power buttons keep practical height');
  assert(air[5]<=anav[1]+1,'Aire does not cover nav');
  assert.deepEqual(errors,[]);
  console.log(w+'×'+h+': controles visibles, proporciones, zoom 1, estados MQTT y bloqueo de encendido comprobados');
  await c.close();
 }
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exit(1)});

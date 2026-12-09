const assert=require('node:assert/strict'),{chromium,devices}=require('playwright'),fs=require('node:fs/promises'),path=require('node:path');
(async()=>{const root=path.resolve(process.argv[2]||'.');
const chromium=await require('playwright').chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--no-sandbox']});
const errors=[];
for(const [w,h] of [[1440,900],[900,1440],[1366,768],[1024,600]]){
 const page=await chromium.newPage({viewport:{width:w,height:h}});
 page.on('pageerror',err=>errors.push(err.message));
 await page.route('**/*',async r=>{const url=new URL(r.request().url());if(url.hostname!=='spity.test')return r.abort(); const filename=path.join(root,url.pathname==='/'?'index.html':url.pathname);
 try {return r.fulfill({contentType:({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp'})[path.extname(filename)]||'application/octet-stream',body:await fs.readFile(filename)});}catch{return r.fulfill({status:404})}});
 await page.goto('http://spity.test');
 await page.evaluate(()=>render(5,false));
 await page.locator('.gp47 .v156-action').first().waitFor({state:'visible'});
 const get=()=>page.evaluate(()=>{
 const d=document.querySelector('#view'),n=document.querySelector('#nav'),p=document.querySelector('.gp47');
 const buttons=[...p.querySelectorAll('button.ew6,button.meter49-state,button.garage53')];const arts=[...buttons.slice(0,2).map(b=>getComputedStyle(b,'::before').backgroundImage),getComputedStyle(p.querySelector('.v152meter')).backgroundImage,p.querySelector('.v164garage image').getAttribute('href')];const box=e=>{const b=e.getBoundingClientRect();return [Math.round(b.left),Math.round(b.top),Math.round(b.width),Math.round(b.height),Math.round(b.bottom)]};
 return {a:buttons.map(box),hit:buttons.map(b=>box(b.querySelector('.v156-action'))),allDisabled:buttons.every(b=>b.disabled), arts,view:box(d),nav:box(n)};
 });
 const dom=await get();
 assert.equal(dom.a.length,4);assert(dom.allDisabled);assert.equal(dom.a[0][2],dom.a[1][2]);assert.equal(dom.a[0][3],dom.a[1][3]); assert(dom.hit.every(x=>x[3]>=44));assert.equal(dom.arts[0],dom.arts[1]);assert(dom.arts[0].includes('warm.webp'));assert(dom.arts[2].includes('meter.webp'));assert(dom.arts[3].includes('garage.webp'));
 assert(dom.a.every(r=>r[0]>=dom.view[0]&&r[0]+r[2]<=dom.view[0]+dom.view[2]+2&&r[4]<=dom.nav[1]),'equipment fits above menu');
 await page.waitForTimeout(600);assert.deepEqual(await get(),dom,'stable after refresh');
 await page.evaluate(()=>render(6,false));
 await page.locator('.ew6settings').waitFor();
 const settings=await page.evaluate(()=>{
 const view=document.querySelector('#view'), panels=[...view.children];
 const rect=e=>e.getBoundingClientRect();
 return {panels:panels.map(e=>{let r=rect(e);return [r.left,r.right,r.top,r.bottom]}),nav:rect(document.querySelector('#nav')).top,viewBottom:rect(view).bottom,scroll:view.scrollHeight-view.clientHeight,controls:[...view.querySelectorAll('.chip-actions button')].map(e=>getComputedStyle(e,'::after').content)};
 });
 assert.equal(settings.panels.length,6);assert.deepEqual(settings.controls,['"ON"','"OFF"','"ON"','"OFF"']);
 assert(settings.viewBottom<=settings.nav,'scroll container ends before navigation');
 if(h>=900)assert(settings.scroll<=1,'full size settings panels visible');
 assert.deepEqual(errors,[]);
 console.log(w,h,'DOM equal lights, 4 reachable 44px targets, original assets, no layout drift; settings grid, readable ON/OFF, scroll needed:',settings.scroll);
 await page.close();
}
await chromium.close()})().catch(err=>{console.error(err);process.exit(1)});

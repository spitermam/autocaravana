const C='camper-v356-audit-r3';
const pages=['index.html','smart-display.html'].map(p=>new URL('./'+p,self.location).href);
const assets=new Set(["aire-gold.js","belaire-2000.svg","blue.webp","cabecera-benimar.webp","cabecera-by-spity.svg","cabecera-victron.webp","domotica-gold.png","garage.webp","gold57/battery.webp","gold57/bus.webp","gold57/gas.webp","gold57/header-rv.webp","gold57/ip22.webp","gold57/mp30.webp","gold57/mp50.webp","gold57/pv1.webp","gold57/pv2.webp","gold57/pv3.webp","gold57/reda.webp","gold57/rv.webp","gold57/victron.webp","gold57/watch-concept.webp","icon-192.png","icon-512.png","manifest.webmanifest","meter.webp","modo-calor.webp","modo-dry.webp","modo-frio.webp","modo-recirc.webp","modo-ventilacion.webp","power-off.webp","power-on.webp","warm.webp"].map(p=>new URL('./'+p,self.location).href));
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(C);
 for(const p of pages){try{const r=await fetch(p,{cache:'no-store'});if(!r.ok)throw Error('Page download failed');await c.put(p,r);}catch(e){if(p===pages[0])throw e;}}
 await Promise.allSettled([...assets].map(async p=>{const r=await fetch(p,{cache:'no-store'});if(r.ok)await c.put(p,r);}));
 await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 await self.clients.claim();
 for(const k of await caches.keys())if(k.startsWith('camper-')&&k!==C)await caches.delete(k);
})()));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET')return;
 const asset=new URL(e.request.url);asset.search='';asset.hash='';
 if(assets.has(asset.href)&&e.request.mode!=='navigate'){
  e.respondWith((async()=>{const c=await caches.open(C);try{const r=await fetch(e.request,{cache:'no-store'});if(r.ok){if(!new URL(e.request.url).search)try{await c.put(asset.href,r.clone())}catch{}return r;}throw Error('Asset download failed');}catch{return (await c.match(asset.href))||Response.error();}})());return;
 }
 if(e.request.mode!=='navigate')return;
 const u=new URL(e.request.url);
 if(u.origin!==self.location.origin)return;
 const root=new URL('./',self.location).pathname;
 if(![root,root+'index.html',root+'smart-display.html'].includes(u.pathname))return;
 const p=u.pathname.endsWith('/smart-display.html')?pages[1]:pages[0];
 e.respondWith((async()=>{
  const c=await caches.open(C);
  try{
   const r=await fetch(e.request,{cache:'no-store'});
   if(!r.ok)throw Error('network');
   try{if(!u.search){await c.put(p,r.clone());}}catch{}
   return r;
  }catch{
   const cached=await c.match(p);
   if(!cached)return new Response('Sin conexión. Vuelve a abrir la aplicación cuando tengas Internet.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
   const html=await cached.text();
   const banner='<div role="status" style="position:fixed;top:0;left:0;right:0;z-index:2147483647;background:#543800;color:white;text-align:center;padding:5px;font:12px system-ui">Copia guardada · No se pudo descargar la página actual</div>';
   return new Response(html.replace(/<body\b[^>]*>/i,m=>m+banner),{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
  }
 })());
});

const C='camper-v470-r2-security-local-launch-3112b';
const pages=['index.html','smart-display.html'].map(p=>new URL('./'+p,self.location).href);
const securityVisual=new URL('./seguridad-gold/visual.html',self.location).href;
const desktopStyles=new URL('./styles/desktop-v433.css',self.location).href;
const desktopDomStyles=new URL('./styles/domotica-v436.css',self.location).href;
const desktopFinish=new URL('./styles/desktop-v437.css',self.location).href;
const desktopSolarLed=new URL('./styles/solar-led-v438.css',self.location).href;
const desktopGarage=new URL('./assets/garage-desktop-v437.webp',self.location).href;
const airModule=new URL('./aire-gold.js?v=470.chorros20261213',self.location).href;
const mqttModule=new URL('./vendor/mqtt-5.10.4.min.js',self.location).href;
const alertModule=new URL('./alerts/engine.mjs?v=432',self.location).href;
const horizontalArt=['arte-horizontal.webp','tesla-horizontal.webp','gold57/mp50.webp','gold57/mp30.webp','gold57/reda.webp','gold57/ip22.webp','gold57/watch-concept.webp'].map(p=>new URL('./'+p,self.location).href);
// Dos archivos de mando deben corresponder al mismo paquete de seguridad.
const protectedAssets=new Map([[desktopStyles,'8a4ec58bbbf8af9a402eb826a8dadf79fca7222a2913b09b8af6e687ae70d5b2'],[pages[0],'c6f97aa6aeac64496b3d7e4bcb5ed2a47a88e00c7406fa3e8b4e755effb44606'],[pages[1],'f89352ded2711986fd59c91f8dd7fc5aef79d16fa0fbcda4a9620f6d34bb57aa'],[airModule,'42cadbe28e27493cbff27b3edcc241608636a5cfc86203d8f49dfde9f483814d'],[securityVisual,'951e80d97e3535cf24817c55df947eedfca3ba79063b8ac69e38b6262318eb08']]);
async function protectedAssetOK(path,response){
 if(!protectedAssets.has(path))return true;
 if(!response?.ok||!self.crypto?.subtle)return false;
 const bytes=await response.clone().arrayBuffer();
 const digest=new Uint8Array(await self.crypto.subtle.digest('SHA-256',bytes));
 return Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('')===protectedAssets.get(path);
}
const horizontalAssetOK=async r=>{
 const mime=r.headers.get('Content-Type')||'';
 if(!mime.toLowerCase().startsWith('image/webp'))return false;
 const bytes=await r.clone().arrayBuffer();
 if(bytes.byteLength<16)return false;
 const v=new DataView(bytes);
 return v.getUint32(0)===0x52494646&&v.getUint32(8)===0x57454250&&v.getUint32(4,true)+8===bytes.byteLength;
};
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(C);
 for(const p of [...pages,securityVisual,...horizontalArt,alertModule,airModule,mqttModule,desktopStyles,desktopDomStyles,desktopFinish,desktopSolarLed]){try{const r=await fetch(p,{cache:'no-store'});if(!r.ok||!await protectedAssetOK(p,r)||(horizontalArt.includes(p)&&!await horizontalAssetOK(r)))throw Error('Required asset download failed');await c.put(p,r);}catch(e){if(protectedAssets.has(p)||horizontalArt.includes(p))throw e;}}
 await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 await self.clients.claim();
 for(const k of await caches.keys())if(k.startsWith('camper-')&&k!==C)await caches.delete(k);
})()));
self.addEventListener('fetch',e=>{
 if(e.request.url===securityVisual||horizontalArt.includes(e.request.url)||e.request.url===mqttModule||e.request.url===alertModule||e.request.url===airModule||e.request.url===desktopStyles||e.request.url===desktopDomStyles||e.request.url===desktopFinish||e.request.url===desktopGarage||e.request.url===desktopSolarLed){
  e.respondWith((async()=>{
   const c=await caches.open(C);
   const asset=await c.match(e.request.url);
   if(asset&&await protectedAssetOK(e.request.url,asset))return asset;
   const r=await fetch(e.request);
   if(!await protectedAssetOK(e.request.url,r))return new Response('Módulo de mando no verificado',{status:503});
   if(r.ok&&(!horizontalArt.includes(e.request.url)||await horizontalAssetOK(r)))try{await c.put(e.request.url,r.clone())}catch{}
   return r;
  })());
  return;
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
   if(!r.ok||!await protectedAssetOK(p,r))throw Error('network or version mismatch');
   try{await c.put(p,r.clone());}catch{}
   return r;
  }catch{
   const cached=await c.match(p);
   if(!cached||!await protectedAssetOK(p,cached))return new Response('Sin conexión. Vuelve a abrir la aplicación cuando tengas Internet.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
   const html=(await cached.text()).replace(/<a href="shortcuts:\/\/run-shortcut\?name=SPITY%20(?:ARMAR|DESARMAR)">/g,'<a aria-disabled="true" tabindex="-1">').replace(/<a href="homeassistant:\/\/navigate\/spity-security-private\/(?:cam1|cam2|fotos)" class="(spitySecurityPrivateLink ssg-(?:camera|photo))"/g,'<a class="$1" aria-disabled="true" tabindex="-1"');
   const readonly=html.replace(/<a href="#" rel="noreferrer noopener" referrerpolicy="no-referrer" onclick="return spityPrivateOpen\(event\)" class="(spitySecurityPrivateLink ssg-(?:camera|photo))"/g,'<a class="$1" aria-disabled="true" tabindex="-1"').replace(/<button type="button" onclick="spityPrivate(?:Configure|Forget)\(\)">/g,'<button type="button" disabled aria-disabled="true">');
   const banner='<div role="status" style="position:fixed;top:0;left:0;right:0;z-index:2147483647;background:#543800;color:white;text-align:center;padding:5px;font:12px system-ui">Copia guardada · Solo lectura; recarga cuando vuelva Internet</div>';
   const headers=new Headers(cached.headers); for(const k of ['content-length','content-encoding','content-range','etag','last-modified','content-md5','digest','content-digest','repr-digest','accept-ranges','transfer-encoding'])headers.delete(k); headers.set('Content-Type','text/html; charset=utf-8');headers.set('Cache-Control','no-store');headers.append('Content-Security-Policy',"connect-src 'none'; form-action 'none'; object-src 'none'; frame-src 'self'; base-uri 'self'; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data:; manifest-src 'self'");return new Response(readonly.replace(/<body\b[^>]*>/i,m=>m+banner),{headers});
  }
 })());
});

/* Cache only generic connection help. Never cache authenticated pages, APIs,
   records, images uploaded by users, form bodies or mutation requests. */
const OFFLINE_CACHE='ff-connection-help-v1';
const OFFLINE_FILES=['/offline.html','/offline.css'];
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(OFFLINE_CACHE);
 await cache.addAll(OFFLINE_FILES);
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('ff-connection-help-')&&key!==OFFLINE_CACHE)await caches.delete(key);
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method!=='GET'||url.origin!==self.location.origin||url.pathname.startsWith('/api/'))return;
 if(OFFLINE_FILES.includes(url.pathname)){
  event.respondWith(fetch(request).catch(()=>caches.match(url.pathname)));return;
 }
 if(request.mode==='navigate')event.respondWith(fetch(request).catch(async()=>
  await caches.match('/offline.html')||new Response('FORM & FIRE is unavailable. Reconnect and refresh.',{status:503,headers:{'Content-Type':'text/plain'}})));
});

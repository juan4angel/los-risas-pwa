const CACHE='los-risas-shell-v2';
const SHELL=['/','/login.html','/chats.html','/llamadas.html','/estados.html','/recuerdos.html','/familia.html','/admin.html','/manifest.json','/css/variables.css','/css/base.css','/css/components.css','/css/layout.css','/css/responsive.css','/css/abuela.css','/js/api.js','/js/app.js','/js/auth.js','/assets/icons/icon-192.png','/assets/icons/icon-512.png','/service-worker.js'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  if(event.request.method!=='GET'||url.origin!==location.origin||url.pathname.startsWith('/api/')||url.pathname.startsWith('/socket.io/'))return;
  event.respondWith(fetch(event.request).then(response=>{if(response.ok){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(event.request,copy))}return response}).catch(()=>caches.match(event.request).then(cached=>cached||caches.match('/login.html'))));
});
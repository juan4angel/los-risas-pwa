const CACHE = 'los-risas-shell-v5';
const SHELL = [
  '/', '/login.html', '/chats.html', '/llamadas.html', '/estados.html',
  '/recuerdos.html', '/familia.html', '/perfil.html', '/manifest.json',
  '/css/variables.css', '/css/base.css', '/css/components.css', '/css/layout.css',
  '/css/responsive.css', '/css/abuela.css', '/js/api.js', '/js/app.js',
  '/js/auth.js', '/js/profile.js', '/js/change-password.js', '/css/risas-modern.css', '/admin.html', '/cambiar-clave.html', '/assets/icons/icon-192.png', '/assets/icons/icon-512.png'
];

self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  await Promise.allSettled(SHELL.map(url => cache.add(url)));
  await self.skipWaiting();
})()));

self.addEventListener('activate', event => event.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key)));
  await self.clients.claim();
})()));

function offlinePage() {
  return new Response(`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sin conexión · Los Risas</title><body style="font-family:system-ui,sans-serif;max-width:480px;margin:15vh auto;padding:24px;text-align:center;color:#173b48"><h1>Ahora mismo estás sin conexión</h1><p>Conéctate a internet para seguir usando Los Risas.</p><button onclick="location.reload()" style="padding:12px 20px;border:0;border-radius:12px;background:#176b87;color:white;font-weight:700">Reintentar</button></body></html>`, {
    status: 503,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }
  });
}

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/socket.io/') ||
      url.pathname === '/healthz' || url.pathname === '/admin.html') return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await fetch(request);
      if (response.ok && response.type !== 'opaque') await cache.put(request, response.clone());
      return response;
    } catch {
      const cached = await cache.match(request);
      if (cached) return cached;
      if (request.mode === 'navigate') return (await cache.match('/login.html')) || offlinePage();
      return new Response('', { status: 503, statusText: 'Sin conexión' });
    }
  })());
});


self.addEventListener('notificationclick', event => {
  event.notification.close();
  const targetUrl = new URL('/chats.html', self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      try {
        if ('navigate' in client) await client.navigate(targetUrl);
        return await client.focus();
      } catch {}
    }
    return self.clients.openWindow(targetUrl);
  })());
});

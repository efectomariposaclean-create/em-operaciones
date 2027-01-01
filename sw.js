const CACHE = 'em-ops-4.50.0';
const SHELL = ['./', 'index.html', 'styles.css?v=4.50.0', 'app.js?v=4.50.0', 'voz.js?v=4.50.0', 'img/equipo/em-ceo.webp', 'img/equipo/carmen.webp', 'config.js?v=4.48.1', 'manifest.webmanifest',
  'icons/logo-header.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/favicon.png', 'cliente.html', 'cliente.css?v=4.48.1', 'cliente.js?v=4.49.1', 'icons/watermark.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && !/^voces-/.test(k)).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin || /\/voz\//.test(new URL(req.url).pathname)) return;   // las voces llevan su propia caja
  // Pantallas: primero red (para recibir actualizaciones), si no hay conexión, la copia guardada.
  if (req.mode === 'navigate') {
    const key = /cliente\.html$/.test(new URL(req.url).pathname) ? 'cliente.html' : 'index.html';
    e.respondWith(fetch(req).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(key, c)); return r; }).catch(() => caches.match(key)));
    return;
  }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => {
    if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(req, c)); }
    return r;
  })));
});

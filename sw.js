// Cámara con rótulo: funciona sin señal y guarda el mapa satelital de la zona.
const APP = 'camrotulo-app-v2', TILES = 'camrotulo-tiles', FONTS = 'camrotulo-fonts';

self.addEventListener('install', e => {
  e.waitUntil(caches.open(APP).then(c => c.addAll(['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './apple-touch-icon.png'])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => ![APP, TILES, FONTS].includes(k)).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const withTimeout = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms))]);

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);

  // Mosaicos del mapa satelital: primero lo guardado, si no hay se descarga y se guarda.
  if (u.hostname === 'server.arcgisonline.com') {
    e.respondWith(caches.open(TILES).then(async c => {
      const hit = await c.match(req.url);
      if (hit) return hit;
      const r = await fetch(req);
      if (r.ok) c.put(req.url, r.clone());
      return r;
    }));
    return;
  }

  // Letras de Google Fonts: se guardan la primera vez.
  if (u.hostname.endsWith('googleapis.com') || u.hostname.endsWith('gstatic.com')) {
    e.respondWith(caches.open(FONTS).then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      const r = await fetch(req);
      if (r.ok || r.type === 'opaque') c.put(req, r.clone());
      return r;
    }));
    return;
  }

  // La app: intenta la versión nueva (máx. 4 s); sin señal usa la guardada.
  if (u.origin === self.location.origin) {
    e.respondWith(withTimeout(fetch(req), 4000)
      .then(r => { if (r.ok) { const cl = r.clone(); caches.open(APP).then(c => c.put(req, cl)); } return r; })
      .catch(async () => (await caches.match(req, { ignoreSearch: true })) || caches.match('./index.html')));
  }
});

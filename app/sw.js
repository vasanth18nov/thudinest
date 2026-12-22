/* Thudinest guest app service worker.
   Bump VERSION whenever you change files under /app/ so phones pick up the new copy. */
const VERSION = 'th-app-v9';
const SHELL = [
  '/app/', '/app/i18n.js', '/app/manifest.webmanifest',
  '/app/icons/icon-192.png', '/app/icons/icon-512.png',
  '/fonts/fraunces.woff2', '/fonts/fraunces-italic.woff2', '/fonts/instrument-sans.woff2',
  '/images/grain.png', '/favicon.svg?v=2'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;

  // Pages: try the network first so updates show, fall back to the saved copy offline.
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(res => {
      const copy = res.clone(); caches.open(VERSION).then(c => c.put('/app/', copy));
      return res;
    }).catch(() => caches.match('/app/')));
    return;
  }

  // Fonts, icons, images: saved copy first, refreshed in the background.
  e.respondWith(caches.match(req).then(hit => {
    const net = fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => hit);
    return hit || net;
  }));
});

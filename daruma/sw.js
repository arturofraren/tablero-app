importScripts('https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.sw.js');   // notificaciones (OneSignal)
// Guarda la "cáscara" de la app para que abra rápido y sin señal. Los datos NO se guardan aquí.
const CACHE = 'tablero-daruma-v11';
const ARCH = ['./', './index.html', './manifest.json', './logo.png', './icon-192.png', '../app.css?v=11', '../app.js?v=11', '../config.js?v=11'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCH)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('tablero-daruma-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;   // los datos (Google) nunca pasan por aquí
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
});

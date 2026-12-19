/* Service worker: aplikasi lapangan tetap terbuka walau tanpa sinyal.
   Naikkan VERSI setiap kali file aplikasi diubah supaya HP mengambil versi baru. */
const VERSI = "hpk-v10";
const FILES = ["./","index.html","css/app.css","js/config.js","js/api.js","js/app.js","manifest.webmanifest","icon.svg","icon-192.png","icon-512.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(VERSI).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSI).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if(e.request.method !== "GET" || u.origin !== location.origin) return;     // kiriman ke server tidak di-cache
  // network-first untuk file aplikasi (supaya update cepat masuk), cadangan dari cache saat offline
  const lambat = new Promise((_,rej) => setTimeout(() => rej(new Error("lambat")), 4000));   // sinyal lemah: cepat pindah ke cache
  e.respondWith(
    Promise.race([fetch(e.request), lambat]).then(r => { const copy = r.clone(); caches.open(VERSI).then(c => c.put(e.request, copy)); return r; })
      .catch(() => caches.match(e.request, {ignoreSearch:true}).then(r => r || caches.match("index.html")))
  );
});

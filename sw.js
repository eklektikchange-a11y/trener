const CACHE = "trener-v2";
const ASSETS = ["./", "index.html", "style.css", "app.js", "body.js", "layers.js", "data1.js", "data2.js", "manifest.webmanifest",
  "vendor/three/three.module.js", "vendor/three/three.core.js", "vendor/three/addons/OrbitControls.js",
  "vendor/three/addons/RoomEnvironment.js", "vendor/three/addons/RoundedBoxGeometry.js", "icons/icon-192.png", "icons/apple-touch-icon.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS))); self.skipWaiting(); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
// сначала сеть (чтобы обновления приходили сразу), при офлайне — кэш
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
});

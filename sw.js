const CACHE = "eklektik-body-v17";
const ASSETS = ["./", "index.html", "style.css", "app.js", "library.js", "data/exlib.json", "data/programs.json", "data1.js", "data2.js", "data3.js", "info.js", "cards.js", "names_ru.js", "sources.js", "persona.js", "figures.js", "organs.js", "lungs-state.js", "muscles-realism.js", "xray.js", "env-realism.js", "assets/muscles/muscle-detail.webp", "sfx.js", "env.js", "sfx/visit.mp3", "sfx/visit_off.mp3", "sfx/satpwr.mp3", "sfx/satpwr_off.mp3", "sfx/search.mp3", "sfx/home.mp3", "i18n/i18n.js", "i18n/ui.js", "i18n/names.js", "i18n/content-uk.js", "i18n/content-en.js", "manifest.webmanifest",
  "fruitbody/fruitbody.js", "fruitbody/fruitbody-geo.js", "fruitbody/fruitbody-fill.js", "fruitbody/fruitbody-data.js", "fruitbody/fruitbody-occ.js", "fruitbody/fruitbody-i18n.js", "fruitbody/fruitbody.css",
  "splash/splash.js", "splash/fruits.js", "splash/splash.css", "splash/poster.jpg", "splash/font/josefin-sans.woff", "splash/sfx/taps.m4a", "splash/sfx/taps.mp3", "splash/sfx/water.m4a", "splash/sfx/water.mp3", "splash/sfx/start.m4a", "splash/sfx/start.mp3",
  "vendor/three/three.module.js", "vendor/three/three.core.js", "vendor/three/addons/OrbitControls.js", "vendor/three/addons/RoomEnvironment.js",
  "vendor/three/addons/GLTFLoader.js", "vendor/three/addons/meshopt_decoder.module.js", "vendor/three/utils/BufferGeometryUtils.js",
  "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-192.png", "icons/icon-maskable-512.png", "icons/apple-touch-icon.png?v=4", "icons/favicon-32.png", "favicon.ico"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS))); self.skipWaiting(); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
// сначала сеть, офлайн — кэш (модели кэшируются после первой загрузки)
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || e.request.headers.has("range") || e.request.url.includes("/assets/music/")) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); } return r; }).catch(() => caches.match(e.request)));
});

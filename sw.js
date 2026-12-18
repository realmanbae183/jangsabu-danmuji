const CACHE_NAME = "jangsabu-danmuji-v1";
const PRECACHE_ASSETS = [
  "./",
  "./index.html",
  "./config.js",
  "./db.js",
  "./manifest.json",
  "./assets/character.png",
  "./assets/jangsabu-night.jpg",
  "./assets/jangsabu-day.jpg",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  // Never cache Firebase / external API calls
  if (url.origin !== self.location.origin) return;

  // Network-first for HTML/JS so updates reflect immediately, fallback to cache offline
  if (event.request.mode === "navigate" || url.pathname.endsWith(".js") || url.pathname.endsWith(".html")) {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          return res;
        })
        .catch(() => caches.match(event.request).then((r) => r || caches.match("./index.html")))
    );
    return;
  }

  // Cache-first for images/icons
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});

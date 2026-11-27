/* App-shell cache: local files work offline; remote photos and APIs
   remain network-only. Network-first keeps GitHub Pages deployments
   from being trapped behind a stale service-worker response. */
const CACHE_PREFIX = "consider-it-picked-";
const CACHE = "consider-it-picked-shell-v5";
const SHELL = [
  "./", "./index.html", "./styles.css", "./app.js", "./data.js",
  "./exercise-data.js", "./manifest.json", "./icon.svg", "./icon-192.png", "./icon-512.png"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE).map(key => caches.delete(key))
    ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return; // photos/APIs: network
  e.respondWith(
    fetch(e.request).then(response => {
      if (response.ok) {
        const copy = response.clone();
        caches.open(CACHE).then(cache => cache.put(e.request, copy));
      }
      return response;
    }).catch(async () => {
      const cached = await caches.match(e.request);
      if (cached) return cached;
      if (e.request.mode === "navigate") return caches.match("./index.html");
      return Response.error();
    })
  );
});

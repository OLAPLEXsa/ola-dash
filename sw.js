/* OLAPLEX SA dashboards service worker: opens fast and works on a weak signal.
   Pages and data always try the network first, so a new publish shows up straight away. */
const CACHE = "ola-dash-client-20261215121819";
self.addEventListener("install", e => { self.skipWaiting(); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  if (u.pathname.startsWith("/cdn-cgi/")) return;                                  // Cloudflare Access login: never cache
  if (u.pathname.startsWith("/api/")) return;                                      // team reports API: always live
  if (e.request.headers.get("range")) return;                                      // let video seeking go straight to the network
  const fresh = e.request.mode === "navigate" || /\.(html|json|js|css|webmanifest)$/.test(u.pathname) || u.pathname.endsWith("/");
  if (fresh) {
    e.respondWith(fetch(e.request).then(r => { if (r.ok && !r.redirected) { const c = r.clone(); caches.open(CACHE).then(k => k.put(e.request, c)); } return r; })
      .catch(() => caches.match(e.request).then(r => r || caches.match("./"))));
    return;
  }
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => {
    if (res.ok) { const c = res.clone(); caches.open(CACHE).then(k => k.put(e.request, c)); } return res; })));
});

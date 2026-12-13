/* tiny service worker: keeps photos and icons in the phone cache so pages open fast on slow networks. Everything else always comes fresh from the network. */
const C = "agripulse-img-v1";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(clients.claim()));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || !/^\/(images|icons)\//.test(u.pathname)) return;
  e.respondWith(caches.open(C).then((c) => c.match(e.request).then((hit) => hit || fetch(e.request).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; }))));
});

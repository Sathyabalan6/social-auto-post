const cacheName = "socialpulse-shell-1";
self.addEventListener("install", (e) =>
  e.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName);
      const page = await fetch("/");
      const html = await page.clone().text();
      await cache.addAll(
        [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(
          (m) => m[1],
        ),
      );
      await cache.put("/", page);
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (
    url.origin !== location.origin ||
    e.request.method !== "GET" ||
    !(url.pathname === "/" || url.pathname.startsWith("/assets/"))
  )
    return;
  e.respondWith(
    (async () => {
      const cache = await caches.open(cacheName);
      try {
        const r = await fetch(e.request);
        if (r.ok) await cache.put(e.request, r.clone());
        return r;
      } catch {
        return (await cache.match(e.request)) || Response.error();
      }
    })(),
  );
});

const CACHE_NAME = "saha-static-v16";
const OFFLINE_URL = "/offline.html";
const ASSET_PATH = /^\/assets\/.*-[\w-]+\.(?:js|css|png|svg|woff2?)$/;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME)
    .then((cache) => cache.add(OFFLINE_URL).catch(() => undefined))
    .then(() => self.skipWaiting()));
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("saha-static-") && key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/borc", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      const existing = clients.find((client) => "focus" in client);
      if (existing) {
        void existing.navigate(target);
        return existing.focus();
      }
      return self.clients.openWindow(target);
    }),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const response = await fetch(request, { cache: "no-store" });
          if (response.status < 500) return response;
        } catch { /* Retry once before showing the offline page. */ }
      }
      return (await (await caches.open(CACHE_NAME)).match(OFFLINE_URL)) ??
        new Response("Bağlantınızı kontrol edip yeniden deneyin.", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
    })());
    return;
  }
  if (!ASSET_PATH.test(url.pathname)) return;

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request);
      if (cached && !/text\/html/i.test(cached.headers.get("content-type") || "")) return cached;
      if (cached) await cache.delete(request);

      let response = await fetch(request);
      if (/text\/html/i.test(response.headers.get("content-type") || "")) {
        response = await fetch(request, { cache: "reload" });
        if (/text\/html/i.test(response.headers.get("content-type") || "")) {
          return new Response("Asset not found", { status: 404, headers: { "Cache-Control": "no-store" } });
        }
      }
      if (response.ok && !/text\/html/i.test(response.headers.get("content-type") || "")) {
        await cache.put(request, response.clone()).catch(() => undefined);
      }
      return response;
    }),
  );
});

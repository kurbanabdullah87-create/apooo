const CACHE_NAME = "saha-static-v19";
const OFFLINE_URL = "/offline.html";
const ASSET_PATH = /^\/assets\/.*-[\w-]+\.(?:js|css|png|svg|woff2?)$/;
const IOS_WORKER_DISABLED = /iPhone|iPad|iPod/i.test(self.navigator.userAgent || "");

self.addEventListener("install", (event) => {
  if (IOS_WORKER_DISABLED) {
    event.waitUntil(self.skipWaiting());
    return;
  }
  event.waitUntil((async () => {
    try {
      const response = await fetch(OFFLINE_URL, { cache: "no-store" });
      if (response.ok && !response.redirected && response.headers.get("content-type")?.includes("text/html")) {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(OFFLINE_URL, response);
        try { await cache.add("/offline.js"); } catch { /* The retry link works without JavaScript. */ }
      }
    } catch { /* Navigation still has a built-in offline response. */ }
    await self.skipWaiting();
  })());
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  if (IOS_WORKER_DISABLED) {
    event.waitUntil(self.clients.claim().then(() => self.registration.unregister()));
    return;
  }
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => /^saha-static-v\d+$/.test(key) && key !== CACHE_NAME)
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
  if (IOS_WORKER_DISABLED) return;
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    // Normally let the browser handle navigations and redirects natively.
    if (self.navigator.onLine !== false) return;
    event.respondWith((async () => {
      // iOS may report offline even when the site is reachable.
      // Only show the offline page after an actual network failure.
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      try {
        for (let attempt = 0; attempt < 2 && !controller.signal.aborted; attempt++) {
          try {
            const response = await fetch(request.url, {
              credentials: "same-origin", cache: "no-store", redirect: "follow", signal: controller.signal,
            });
            if (response.redirected) return Response.redirect(response.url, 302);
            if (response.ok) {
              if (response.status === 204) return response;
              const headers = new Headers(response.headers);
              headers.delete("content-encoding");
              headers.delete("content-length");
              return new Response(await response.arrayBuffer(), { status: response.status, headers });
            }
            if (response.status < 500) return response;
          } catch { /* Retry once before showing the offline page. */ }
        }
      } catch { /* Fall back only when the network request fails. */ }
      finally { clearTimeout(timeout); }
      try {
        const cached = await (await caches.open(CACHE_NAME)).match(OFFLINE_URL);
        if (cached) return new Response(await cached.text(), {
          status: 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
        });
      } catch { /* Storage may be unavailable in Safari. */ }
      return new Response('<!doctype html><html lang="tr"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Çevrimdışı</title><body><h1>Bağlantı kurulamadı</h1><a href="">Tekrar dene</a></body></html>', {
        status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
      });
    })());
    return;
  }
  if (!ASSET_PATH.test(url.pathname) && url.pathname !== "/offline.js") return;

  event.respondWith(
    (async () => {
      let cache;
      try {
        cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(request);
        if (cached) return cached;
      } catch { /* Cache is optional. */ }
      const response = await fetch(request);
      if (cache && response.ok && !response.redirected && !request.url.includes("?") &&
          !response.headers.get("content-type")?.includes("text/html")) {
        try { await cache.put(request, response.clone()); } catch { /* Keep the network response. */ }
      }
      return response;
    })(),
  );
});

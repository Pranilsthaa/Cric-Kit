// The production build prepends the release ID and immutable Expo asset paths.
const prefix = "dream-team-web-";
const cacheName = prefix + (self.releaseId || "base-v1");
const publicPages = new Set(["/", "/quick-match", "/quick-match-new", "/quick-score"]);
const assets = new Set([
  "/offline.html", "/manifest.webmanifest", "/install.js",
  "/icons/launcher-180.png", "/icons/launcher-192.png", "/icons/launcher-512.png",
  ...(self.expoAssets || []),
]);

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    const paths = [...assets];
    // Only cache anonymous HTML. Local match data lives in IndexedDB.
    if (self.releaseId) paths.push(...publicPages);
    for (let i = 0; i < paths.length; i += 12) {
      await cache.addAll(paths.slice(i, i + 12).map((path) =>
        new Request(path, { credentials: "omit", cache: "reload" })
      ));
    }
  })());
});

// Let open scoring sessions finish before replacing their worker.
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin ||
      /^\/api(?:\/|$)/.test(url.pathname) || request.headers.has("authorization")) return;

  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(async () => {
      const cache = await caches.open(cacheName);
      if (publicPages.has(url.pathname) && (!url.search || url.pathname === "/quick-score")) {
        const shell = await cache.match(url.pathname);
        if (shell) return shell;
      }
      return (await cache.match("/offline.html")) || Response.error();
    }));
  } else if (!url.search && assets.has(url.pathname)) {
    event.respondWith(caches.open(cacheName).then(async (cache) =>
      (await cache.match(request)) || fetch(request)
    ));
  }
});

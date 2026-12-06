// Service worker for Colour Studio. Bump VERSION when files without ?v= change.
const VERSION = "v5";
const PRE = "colour-pre-" + VERSION;   // precached shell
const RUN = "colour-run-" + VERSION;   // runtime cache

const PRECACHE = [
  "./", "./index.html", "./manifest.webmanifest",
  "assets/icons/icon-192.png", "assets/icons/icon-512.png",
  "assets/icons/icon-maskable-512.png", "assets/icons/apple-touch-icon.png",
  "assets/icons/favicon-32.png"
];

// Cross-origin hosts we may cache (everything else is left to the network).
const CDN_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com", "cdn.jsdelivr.net", "cdnjs.cloudflare.com", "unpkg.com"];

function cacheable(url) {
  if (CDN_HOSTS.includes(url.hostname)) return true;
  return url.hostname === "www.gstatic.com" && url.pathname.startsWith("/firebasejs/");
}

self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(PRE);
    for (const u of PRECACHE) {
      try { await cache.add(u); } catch (err) { /* one failure must not break install */ }
    }
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    const keep = [PRE, RUN];
    for (const k of await caches.keys()) {
      if (k.startsWith("colour-") && !keep.includes(k)) await caches.delete(k);
    }
    await self.clients.claim();
  })());
});

// Network first: fresh when online, cached copy when offline.
async function networkFirst(req) {
  try {
    const res = await fetch(req);
    if (res && res.status === 200) {
      const copy = res.clone();
      caches.open(RUN).then((c) => c.put(req, copy)).catch(() => {});
    }
    return res;
  } catch (err) {
    const hit = (await caches.match(req)) || (await caches.match("./index.html")) || (await caches.match("./"));
    if (hit) return hit;
    throw err;
  }
}

// Cache first: versioned (?v=) files never change, so the cache is always right.
async function cacheFirst(req) {
  const hit = await caches.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res && res.status === 200) {
    const copy = res.clone();
    caches.open(RUN).then((c) => c.put(req, copy)).catch(() => {});
  }
  return res;
}

// Stale-while-revalidate: answer from cache, refresh it in the background.
async function swr(req, allowOpaque) {
  const hit = await caches.match(req);
  const refresh = fetch(req).then((res) => {
    if (res && (res.status === 200 || (allowOpaque && res.type === "opaque"))) {
      const copy = res.clone();
      caches.open(RUN).then((c) => c.put(req, copy)).catch(() => {});
    }
    return res;
  }).catch(() => null);
  if (hit) return hit;
  const res = await refresh;
  return res || Response.error();
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.protocol !== "http:" && url.protocol !== "https:") return;

  if (url.origin === self.location.origin) {
    if (req.mode === "navigate" || url.pathname.endsWith(".html")) {
      e.respondWith(networkFirst(req));
    } else if (url.searchParams.has("v") || url.pathname.includes("/vendor/")) {
      e.respondWith(cacheFirst(req));   // vendor/: the face model and its runtime (about 18 MB); bump VERSION when they change
    } else {
      e.respondWith(swr(req, false));
    }
    return;
  }
  if (cacheable(url)) e.respondWith(swr(req, true));
  // anything else cross-origin (Firebase, auth, ...): not intercepted
});

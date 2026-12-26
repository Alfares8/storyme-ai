// StoryMe AI service worker: makes the site installable and opens fast / offline.
// Pages: network first, always asks the server again (no old copy from the browser cache), saved copy when offline. Files and pictures: saved copy first.
const V = "sm-v4", PICS = "sm-pics2";
self.addEventListener("install", (e) => { self.skipWaiting(); e.waitUntil(caches.open(V).then((c) => c.addAll(["/ar/", "/de/", "/en/", "/icon.svg"]).catch(() => {}))); });
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V && k !== PICS).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const r = e.request, u = new URL(r.url);
  // Story pictures from our worker: keep a copy, so a story read once opens fast and also without internet.
  // They are asked for with CORS: a copy without it can be shown, but not read, and then the PDF had drawings instead of pictures.
  // The story ticket (t) is left out of the name of the copy.
  if (r.method === "GET" && u.hostname === "storyme-img.storyme-ai.workers.dev" && u.pathname === "/" && u.searchParams.get("p")) {
    const key = r.url.replace(/&t=[^&]*/, "");
    e.respondWith(caches.open(PICS).then((c) => c.match(key).then((m) => m || fetch(r.url, { mode: "cors", credentials: "omit" }).then((res) => { if (res.ok) { c.put(key, res.clone()); c.keys().then((ks) => ks.length > 400 && c.delete(ks[0])); } return res; }))));
    return;
  }
  if (r.method !== "GET" || u.origin !== location.origin) return; // Firebase, payments: untouched
  if (r.mode === "navigate") {
    e.respondWith(fetch(r.url, { cache: "no-cache", credentials: "same-origin" }).then((res) => { const c = res.clone(); caches.open(V).then((x) => x.put(r, c)); return res; }).catch(() => caches.match(r).then((m) => m || caches.match("/ar/"))));
    return;
  }
  if (/^\/(assets|img|fonts)\//.test(u.pathname) || /\.(svg|png|webp|jpg|woff2)$/.test(u.pathname)) {
    e.respondWith(caches.match(r).then((m) => m || fetch(r).then((res) => { if (res.ok) { const c = res.clone(); caches.open(V).then((x) => x.put(r, c)); } return res; })));
  }
});

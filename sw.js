// 송폼 콘티: 인터넷이 될 때는 항상 최신 화면을 받고, 끊겼을 때만 보관해 둔 것을 보여 준다.
const CACHE = "sf-conti-v38";
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(["./", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "apple-touch-icon.png", "bg.jpg", "quantum.webp", "rain.webp"])).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const page = e.request.mode === "navigate" || new URL(e.request.url).pathname.endsWith("/index.html");
  e.respondWith(caches.open(CACHE).then(async c => {
    if (page) {            // 화면 자체는 새것 먼저
      try { const r = await fetch(e.request, { cache: "no-store" }); if (r && r.ok) c.put(e.request, r.clone()); return r; }
      catch (_) { return (await c.match(e.request)) || (await c.match("./")); }
    }
    const hit = await c.match(e.request);
    const net = fetch(e.request).then(r => { if (r && (r.ok || r.type === "opaque")) c.put(e.request, r.clone()); return r; }).catch(() => hit);
    return hit || net;     // 그림, 글꼴, 도구는 보관본 먼저
  }));
});

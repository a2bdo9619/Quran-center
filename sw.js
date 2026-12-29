// Keeps an offline copy of the app's own files. The students' data is in IndexedDB and localStorage; this file touches neither.
const VERSION = "68-e45267ad";
const PREFIX = "quran-center-";
const CACHE = PREFIX + VERSION;
const FILES = ["index.html", "manifest.webmanifest", "icon-180-v35.png", "icon-192-v35.png", "icon-512-v35.png", "icon-maskable-512-v35.png"];
// These keep their content for ever under their name
const FIXED = ["quran-qaloun-v21.json", "quran-qaloun-v21.ttf"];

self.addEventListener("install", event => event.waitUntil((async () => {
  const got = await Promise.all(FILES.map(f => fetch(f, { cache: "reload" })));
  if (got.some(r => !r.ok)) throw new Error("incomplete download");
  // The server may still hand out the previous page for a while. Refuse it, the browser tries again later.
  if (!(await got[0].clone().text()).includes(`content="${VERSION}"`)) throw new Error("page and worker differ");
  const fixed = await Promise.all(FIXED.map(async f => (await caches.match(f)) || fetch(f)));
  if (fixed.some(r => !r.ok)) throw new Error("incomplete download");
  const cache = await caches.open(CACHE);
  await Promise.all([...FILES.map((f, i) => cache.put(f, got[i])), ...FIXED.map((f, i) => cache.put(f, fixed[i]))]);
})()));

// A new version waits until the person presses the update button, or the app is closed
self.addEventListener("message", event => { if (event.data === "activate") self.skipWaiting(); });

self.addEventListener("activate", event => event.waitUntil((async () => {
  const names = await caches.keys(); // other sites on the same address keep theirs
  await Promise.all(names.filter(n => n.startsWith(PREFIX) && n !== CACHE).map(n => caches.delete(n)));
  await self.clients.claim();
})()));

self.addEventListener("fetch", event => {
  const { request } = event;
  if (request.method !== "GET" || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(request.mode === "navigate" ? "index.html" : request, { ignoreSearch: true });
    return hit || fetch(request);
  })());
});

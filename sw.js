// Offline support. Every app file is fetched from the network first and saved, so the
// saved copy is always the last version seen online. Releases are tracked in version.js,
// so this file doesn't need to change for them.
const SHELL_CACHE = 'totem-shell';
const FONTS = 'totem-fonts';
const SHELL = ['./', 'index.html', 'app.css', 'app.js', 'rules.js', 'version.js', 'manifest.webmanifest',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  // cache:'reload' skips the browser's HTTP cache, so a fresh install never saves stale files.
  e.waitUntil(caches.open(SHELL_CACHE)
    .then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== SHELL_CACHE && k !== FONTS).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  // The update check asks for no-store: let it go straight to the network, uncached.
  if (req.cache === 'no-store') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    // Network first so updates land at once; the saved copy answers when offline
    // or when the network takes more than 3 seconds.
    e.respondWith((async () => {
      const cache = await caches.open(SHELL_CACHE);
      const key = req.mode === 'navigate' ? 'index.html' : req;
      try {
        const res = await Promise.race([
          fetch(req, { cache: 'no-cache' }),
          new Promise((_, fail) => setTimeout(() => fail(new Error('slow')), 3000)),
        ]);
        if (res.ok && (req.mode === 'navigate' || !url.search)) cache.put(key, res.clone());
        return res;
      } catch {
        return (await cache.match(key, { ignoreSearch: true })) || fetch(req);
      }
    })());
  } else if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(FONTS).then(async cache => {
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok || res.type === 'opaque') cache.put(req, res.clone());
      return res;
    }));
  }
});

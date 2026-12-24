/* Service worker: makes the app open offline.
   App files are fetched fresh when online (so updates arrive right away), but if the network
   is slow (>2 s) or offline, the saved copy is used. Other sites (AI, food database) are never cached. */
const CACHE = 'life-progress-v87';
const APP_FILES = [
  './', 'index.html', 'styles.css', 'native.js', 'i18n.js', 'i18n-cs.js', 'app.js', 'habits.js', 'activity.js', 'coach.js',
  'nutrition.js', 'physique.js', 'ui.js', 'ux.js', 'diets.js', 'nutrients.js', 'health.js', 'weekplan.js', 'redesign.js', 'week.js', 'foodpage.js', 'youpage.js', 'pages.js', 'trainer.js', 'workout.js', 'meals.js', 'quick.js', 'recovery.js', 'growth.js', 'coachx.js', 'privacypolicy.html', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', e => {
  // Cache files one by one so a single failure doesn't break installation.
  // cache: 'reload' skips the browser's HTTP cache, so a new version never installs old copies.
  e.waitUntil(caches.open(CACHE)
    .then(c => Promise.all(APP_FILES.map(f => c.add(new Request(f, { cache: 'reload' })).catch(() => {}))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    // 'no-cache' revalidates with the server, so all app files come from the same version.
    // (a navigation request can't be cloned with options, so rebuild it from its URL)
    const netReq = req.mode === 'navigate' ? new Request(req.url, { cache: 'no-cache', credentials: 'same-origin' }) : new Request(req, { cache: 'no-cache' });
    const fromNet = fetch(netReq).then(res => {
      if (res.ok) e.waitUntil(cache.put(req, res.clone())); // keep the worker alive until saved
      return res;
    });
    fromNet.catch(() => {}); // handled below; avoid "unhandled rejection" noise when offline
    const cached = () => cache.match(req, { ignoreSearch: true }).then(hit => hit || (req.mode === 'navigate' ? cache.match('./') : null));
    // Prefer the network, but don't make the user wait more than 2 s for it.
    const timeout = new Promise(resolve => setTimeout(resolve, 2000)).then(cached);
    try {
      const winner = await Promise.race([fromNet, timeout]);
      if (winner) return winner;
      return await fromNet;
    } catch {
      return (await cached()) || Response.error();
    }
  })());
});

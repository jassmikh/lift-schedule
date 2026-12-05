// Lift offline support.
// Loads the newest version when you have signal, and falls back to the saved
// copy when you don't, so the app always opens at the gym. Your log is not
// stored here; it lives in the app's own storage on your phone.

const CACHE = 'lift-1.0';
const FILES = [
  './', './index.html', './manifest.json', './icon.png', './apple-touch-icon.png',
  './fonts/saira-condensed-latin-600-normal.woff2',
  './fonts/saira-condensed-latin-700-normal.woff2',
  './fonts/saira-condensed-latin-800-normal.woff2',
  './fonts/hanken-grotesk-latin-400-normal.woff2',
  './fonts/hanken-grotesk-latin-500-normal.woff2',
  './fonts/hanken-grotesk-latin-600-normal.woff2',
  './fonts/hanken-grotesk-latin-700-normal.woff2',
  './fonts/spline-sans-mono-latin-400-normal.woff2',
  './fonts/spline-sans-mono-latin-500-normal.woff2',
  './fonts/spline-sans-mono-latin-600-normal.woff2'
];
const WAIT_FOR_NETWORK_MS = 3000;

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(networkFirst(event, req));
});

async function networkFirst(event, req) {
  const cache = await caches.open(CACHE);
  const fromNetwork = fetch(req).then(res => {
    if (res && res.ok && res.type === 'basic' && !res.redirected) cache.put(req, res.clone());
    return res;
  });
  event.waitUntil(fromNetwork.catch(() => {}));   // keep refreshing the saved copy in the background

  const slow = new Promise(resolve => setTimeout(() => resolve(null), WAIT_FOR_NETWORK_MS));
  let res = null;
  try { res = await Promise.race([fromNetwork, slow]); } catch (err) { res = null; }
  if (res) return res;

  const saved = await cache.match(req, { ignoreSearch: true })
    || (req.mode === 'navigate' ? (await cache.match('./index.html')) || (await cache.match('./')) : null);
  return saved || fromNetwork;
}

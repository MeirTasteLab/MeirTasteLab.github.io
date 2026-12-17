const CACHE_PREFIX = `tastelab-shell:${self.registration.scope}:`;
const CACHE_NAME = CACHE_PREFIX + '2026-12-16-orange-r5';
const CORE = ['index.html', 'styles.css', 'app.js', 'manifest.json', 'icon.png', 'icon-192.png', 'icon1.png', 'recipe-placeholder.svg'];
const scope = new URL(self.registration.scope);
const urls = new Map(CORE.map(path => [new URL(path, scope).pathname, new URL(path, scope).href]));
const shell = new URL('index.html', scope).href;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll([...urls.values()].map(url => new Request(url, { cache: 'reload' })));
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) if (name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME) await caches.delete(name);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== scope.origin) return;
  const navigation = event.request.mode === 'navigate' && (url.pathname === scope.pathname || url.pathname === new URL(shell).pathname);
  const target = navigation ? shell : urls.get(url.pathname);
  if (!target) return;
  // Read the whole app from the same installed version. Unrelated paths and cloud traffic are never cached.
  event.respondWith(caches.open(CACHE_NAME).then(cache => cache.match(target)).then(result => result || fetch(event.request)));
});

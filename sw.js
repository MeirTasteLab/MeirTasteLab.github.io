const RELEASE = 'r20';
const SCOPE = new URL(self.registration.scope);
const PREFIX = `tastelab-shell:${self.registration.scope}:`;
const CACHE = PREFIX + '2026-12-17-orange-' + RELEASE;
const SHELL = new URL('index.html', SCOPE).href;
const VERSION_MARKER = `<meta name="tastelab-release" content="${RELEASE}" />`;
const CORE = ['index.html', 'app-r20.js', 'styles-r20.css', 'recovery.html', 'manifest.json', 'icon.png', 'icon-192.png', 'recipe-placeholder.svg', 'tomato-cucumber-salad.webp', 'mint-lemonade.webp', 'open-recipes-r19.json'];
const ASSETS = new Map(CORE.map(file => {
  const url = new URL(file, SCOPE);
  return [url.pathname, url.href];
}));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const options = { cache: 'reload', redirect: 'error' };
    const shell = await fetch(SHELL, options);
    if (!shell.ok || !(await shell.clone().text()).includes(VERSION_MARKER)) throw Error('Waiting for matching TasteLab release');
    await cache.addAll([...ASSETS.values()].filter(url => url !== SHELL).map(url => new Request(url, options)));
    await cache.put(SHELL, shell);
    // Existing tabs stay on the document they already loaded. The next navigation sees r20.
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) if (name !== CACHE && name.startsWith(PREFIX)) await caches.delete(name);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== SCOPE.origin) return;
  const navigation = event.request.mode === 'navigate' && (url.pathname === SCOPE.pathname || url.href === SHELL || url.pathname === new URL(SHELL).pathname);
  const target = navigation ? SHELL : ASSETS.get(url.pathname);
  if (!target) return;
  event.respondWith((async () => {
    try {
      const cache = await caches.open(CACHE);
      const response = await cache.match(target);
      if (response) return response;
    } catch { /* Use origin if the browser cannot open its cache. */ }
    return fetch(event.request);
  })());
});

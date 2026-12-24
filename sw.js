// TasteLab release installer. Versions are cache keys, never repository filenames.
const RELEASE = "r86";
const SCOPE = new URL(self.registration.scope);
const PREFIX = `tastelab-stable:${SCOPE.href}:`;
const LEGACY = `tastelab-shell:${SCOPE.href}:`;
const ENTRIES = {
  "app.js": {
    "url": "app.js?v=b979c8fda23201358bd3",
    "integrity": "sha256-uXnI/aIyATWL01iX4Nv8qivRC6taUODJYDbBzhlwzm4="
  },
  "icon-192.png": {
    "url": "icon-192.png",
    "integrity": "sha256-577jTWYy5v+tzOar39PcyvJx7JfpLhlWK7yQVRwroBA="
  },
  "icon.png": {
    "url": "icon.png",
    "integrity": "sha256-0onK6OSA+OvpIlnuTlx81weAqOEwvotkzam50PgS4Tk="
  },
  "index.html": {
    "url": "index.html",
    "integrity": "sha256-zquQ6lrpmb03xuBX31PGgk6rIlVBi8qDR6gviY/xlwk="
  },
  "manifest.json": {
    "url": "manifest.json",
    "integrity": "sha256-TWgrQkkhP3FSXKodECCnECXwZV9H0MtY4aTqHfA+DOI="
  },
  "open-recipes.json": {
    "url": "open-recipes.json?v=d9523901498394265259",
    "integrity": "sha256-2VI5AUmDlCZSWf1PMYL42/IRjw2HhPU/Vq5Ura2YYXU="
  },
  "recipe-placeholder.svg": {
    "url": "recipe-placeholder.svg",
    "integrity": "sha256-e5aI8UhFUCDOI32QtpBMatzjbkMxifUSmOV1QSMS+N8="
  },
  "recovery.html": {
    "url": "recovery.html",
    "integrity": "sha256-Q5nbZWuPUzoWjhiDuO+18fns/nmTAcyQqDMadvOOqN8="
  },
  "styles.css": {
    "url": "styles.css?v=29d04371f163cdf7f35c",
    "integrity": "sha256-KdBDcfFjzffzXIKA8LeL0ZAJ9n0FIaDlsYi2BpyHgRU="
  },
  "discover-source-frenchtoast.webp": {
    "url": "discover-source-frenchtoast.webp",
    "integrity": "sha256-xOc/uEuCBCIHhU4L/lCpAlCF21EOzs+3+j5sH4VVNAU="
  },
  "discover-source-hummus.webp": {
    "url": "discover-source-hummus.webp",
    "integrity": "sha256-qXyC15L4GalHlAkHsTzQuFIWr+6ogV/Ur7F3dpQpBtw="
  },
  "discover-source-mint.webp": {
    "url": "discover-source-mint.webp",
    "integrity": "sha256-Hm2jctVbrYLAXUJHtxRUgTC9Asugc1wL440UQOGbyOg="
  },
  "mint-lemonade.webp": {
    "url": "mint-lemonade.webp",
    "integrity": "sha256-RFh4YHCB5o99Y0ndwJsKqZppYBGhPbDib20jvSVKMIY="
  },
  "tomato-cucumber-salad.webp": {
    "url": "tomato-cucumber-salad.webp",
    "integrity": "sha256-e8CJAuc0oGR0VdI80LsrjtTmoMIe4q7k1MCAy4ohrvo="
  }
};
const CACHE = PREFIX + RELEASE + ':' + "cb39b54256b80207f7751a6a452ce5703652839edd0ae58b3aec70ea252a1d6c";
const absolute = file => new URL(file, SCOPE).href;
const SHELL = absolute('index.html');
const COMPLETE = absolute('__tastelab_ready__');
const PACK = absolute(ENTRIES['open-recipes.json'].url);
const LEGACY_PACK = "sha256-2VI5AUmDlCZSWf1PMYL42/IRjw2HhPU/Vq5Ura2YYXU=";
const ASSETS = new Set(Object.values(ENTRIES).map(entry => absolute(entry.url)));
const IN_SCOPE = url => url.origin === SCOPE.origin && url.pathname.startsWith(SCOPE.pathname);
const relative = url => url.pathname.slice(SCOPE.pathname.length);
const LEGACY_FILE = /^(?:app-r\d+\.js|styles-r\d+\.css|open-recipes-r19\.json)$/;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    if (!(await cache.match(COMPLETE))) {
      // Fetch and validate the complete release before publishing any entries.
      const items = await Promise.all(Object.values(ENTRIES).map(async entry => {
        const url = absolute(entry.url);
        const response = await fetch(url, { cache: 'reload', redirect: 'error', integrity: entry.integrity });
        if (!response.ok) throw Error('Waiting for the complete TasteLab release');
        return [url, response];
      }));
      for (const [url, response] of items) await cache.put(url, response);
      await cache.put(COMPLETE, new Response(RELEASE));
    }
    await self.skipWaiting();
  })());
});

// Only the active worker for a verified complete release reports its version.
self.addEventListener('message', event => {
  if (event.data?.type !== 'TASTELAB_RELEASE' || !event.ports[0]) return;
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    if (await cache.match(COMPLETE)) event.ports[0].postMessage({type:'TASTELAB_RELEASE',release:RELEASE});
  })());
});

// r73: timer notification click focuses/opens the app.
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of list) { if ('focus' in client) return client.focus(); }
    if (self.clients.openWindow) return self.clients.openWindow(new URL('./', SCOPE).href);
  })());
});

// Keep old caches while tabs/installations using their files can still be open.
self.addEventListener('activate', event => event.waitUntil((async()=>{await self.clients.claim();const names=await caches.keys();await Promise.all(names.filter(n=>n!==CACHE&&n!=='tastelab-src-images'&&(n.startsWith(PREFIX)||n.startsWith(LEGACY))).map(n=>caches.delete(n)));})()));

function navigationResponse(response) {
  const headers = new Headers(response.headers);
  // The complete shell is cached by the worker, not separately by HTTP navigation caches.
  headers.set('Cache-Control', 'no-store');
  headers.delete('Content-Encoding');
  headers.delete('Content-Length');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

async function respond(request, target, file, versioned, legacy, navigation) {
  try {
    const active = await caches.open(CACHE);
    const found = await active.match(target);
    if (found) return navigation ? navigationResponse(found) : found;
    if (legacy || versioned) {
      for (const name of (await caches.keys()).reverse()) {
        if (name === CACHE || !name.startsWith(legacy ? LEGACY : PREFIX)) continue;
        const old = await caches.open(name);
        if (!legacy && !(await old.match(COMPLETE))) continue;
        const hit = await old.match(legacy ? absolute(file) : target);
        if (hit) return hit;
      }
      if (legacy && file === 'open-recipes-r19.json' && ENTRIES['open-recipes.json'].integrity === LEGACY_PACK) {
        const alias = await active.match(PACK);
        if (alias) return alias;
      }
    }
  } catch { /* Fall through if storage has been evicted or is unavailable. */ }
  return fetch(request); // On a versioned request the caller still requires the expected integrity.
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // r73 Director's Cut pattern: cache-first the exact Firebase SDK modules so
  // repeat opens do not depend on the network for the SDK itself.
  if (url.origin === 'https://www.gstatic.com' && /^\/firebasejs\/10\.7\.1\/firebase-(app|auth|firestore)\.js$/.test(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open('tastelab-sdk');
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) { try { await cache.put(req, res.clone()); } catch {} }
      return res;
    })());
    return;
  }
  if (!IN_SCOPE(url)) {
    // r47: runtime cache for cross-origin source recipe images (incl. opaque
    // CORS-blocked responses) so a quota end never removes a shown photo.
    if (req.destination === 'image' || /\.(?:jpe?g|png|webp)(?:\?|$)/i.test(url.pathname)) {
      event.respondWith((async () => {
        const cache = await caches.open('tastelab-src-images');
        const hit = await cache.match(req);
        const refresh = fetch(req).then(async res => { if (res.ok || res.type === 'opaque') { try { await cache.put(req, res.clone()); } catch {} } return res; }).catch(() => hit);
        return hit || refresh;
      })());
    }
    return;
  }
  const file = relative(url);
  const navigation = req.mode === 'navigate' && (file === '' || file === 'index.html');
  const versioned = /^(?:app\.js|styles\.css|open-recipes\.json)$/.test(file) && /^\?v=[0-9a-f]{20}$/.test(url.search);
  const legacy = LEGACY_FILE.test(file);
  // Do not cache writes, third-party requests, user data, or other routes.
  const target = navigation ? SHELL : versioned ? url.href : absolute(file);
  if (navigation || ASSETS.has(target) || versioned || legacy) {
    event.respondWith(respond(req, target, file, versioned, legacy, navigation));
  }
});

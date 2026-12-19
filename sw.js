// TasteLab release installer. Versions are cache keys, never repository filenames.
const RELEASE = "r23";
const SCOPE = new URL(self.registration.scope);
const PREFIX = `tastelab-stable:${SCOPE.href}:`;
const LEGACY = `tastelab-shell:${SCOPE.href}:`;
const ENTRIES = {
  "app.js": {
    "url": "app.js?v=b7ce5107e49738aa5dd1",
    "integrity": "sha256-t85RB+SXOKpd0XQbmFUxmnLjvp9RdfyJCyApJWR01OA="
  },
  "icon-192.png": {
    "url": "icon-192.png",
    "integrity": "sha256-m3SOrezTx5MlcMNK3BSG0rXZuxh5k+rgAd6KRzxBeag="
  },
  "icon.png": {
    "url": "icon.png",
    "integrity": "sha256-0onK6OSA+OvpIlnuTlx81weAqOEwvotkzam50PgS4Tk="
  },
  "icon1.png": {
    "url": "icon1.png",
    "integrity": "sha256-nzxEogoQHjFOXKTSUGp3Is5aX29APtd/j9R2O/WXBMk="
  },
  "index.html": {
    "url": "index.html",
    "integrity": "sha256-FBOTY3bEtnAGWc9HzT2A8P4s5/iSYXq8xHNWj40pRsU="
  },
  "manifest.json": {
    "url": "manifest.json",
    "integrity": "sha256-TWgrQkkhP3FSXKodECCnECXwZV9H0MtY4aTqHfA+DOI="
  },
  "mint-lemonade.webp": {
    "url": "mint-lemonade.webp",
    "integrity": "sha256-RFh4YHCB5o99Y0ndwJsKqZppYBGhPbDib20jvSVKMIY="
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
    "integrity": "sha256-wbEInyUp2tsHI/N7Z01v1R3xt0PmTzEdNsHjgLrS08U="
  },
  "styles.css": {
    "url": "styles.css?v=cbbcf98c2461d743da14",
    "integrity": "sha256-y7z5jCRh10PaFB6xQuPT5wn9ddk9Dy1FY2qy9QfGqj8="
  },
  "tomato-cucumber-salad.webp": {
    "url": "tomato-cucumber-salad.webp",
    "integrity": "sha256-e8CJAuc0oGR0VdI80LsrjtTmoMIe4q7k1MCAy4ohrvo="
  }
};
const CACHE = PREFIX + RELEASE + ':' + "6ed2fa53e4139441b58c89fd910a757eb0e484fc8b097f2814f8e9d195a068bb";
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

// Keep old caches while tabs/installations using their files can still be open.
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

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
  if (!IN_SCOPE(url)) return;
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

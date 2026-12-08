const CACHE_NAME = 'MEIR TASTE LAB-v3.2';
const CORE_ASSETS = ['./', './index.html', './styles.css', './app.js', './manifest.json', './icon.png'];

// שכבת חסימת פרסומות ומעקב ברמת הרשת (לא נוגעת ב-Firebase, API מתכונים או תרגום)
const AD_BLOCK_HOSTS = [
  'doubleclick.net',
  'googlesyndication.com',
  'googleadservices.com',
  'adservice.google.com',
  'imasdk.googleapis.com',
  'pagead2.googlesyndication.com',
  '2mdn.net',
  'taboola.com',
  'outbrain.com',
  'adnxs.com',
  'criteo.com',
  'pubmatic.com',
  'rubiconproject.com',
  'amazon-adsystem.com',
  'moatads.com',
  'scorecardresearch.com',
  'innovid.com',
  'fwmrm.net',
  'ads-twitter.com'
];

function isBlockedAdUrl(url) {
  const host = url.hostname.toLowerCase();
  if (AD_BLOCK_HOSTS.some(h => host === h || host.endsWith('.' + h))) return true;
  if (host.includes('youtube') && (/\/pagead\//i.test(url.pathname) || /\/api\/stats\/ads/i.test(url.pathname))) return true;
  return false;
}

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE_NAME).then(c =>
      Promise.allSettled(
        CORE_ASSETS.map(async u => {
          const res = await fetch(new Request(u, { cache: 'no-cache' }));
          if (res && res.ok) await c.put(u, res.clone());
        })
      )
    )
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))));
  return self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);

  if (isBlockedAdUrl(url)) {
    e.respondWith(new Response(null, { status: 204, statusText: 'Blocked by TasteLab AdShield' }));
    return;
  }

  if (url.origin !== self.location.origin || url.pathname.startsWith('/__/')) return;

  e.respondWith(
    fetch(new Request(e.request, { cache: 'no-cache' }))
      .then(res => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(e.request, clone));
        }
        return res;
      })
      .catch(() => caches.match(e.request).then(r => r || (e.request.mode === 'navigate' ? caches.match('./index.html') : undefined)))
  );
});

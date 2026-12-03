const CACHE = 'app-v1';
const SHELL = ['./', './index.html', './manifest.json', './view.dat', './icons/icon-192.png', './data/calendar.json', './data/radar.json'];
const DATA_NAMES = ['news', 'calendar', 'radar', 'hotbar', 'hotbar_monthly', 'popup', 'day125', 'schedule', 'picks_results', 'standby', 'dona_love', 'pre_radar'];

function dataName(pathname){
  const m = /\/data\/([a-z0-9_]+)\.json$/.exec(pathname);
  return m && DATA_NAMES.indexOf(m[1]) >= 0 ? m[1] : '';
}
const isDoc = (req, url) => req.mode === 'navigate' || /\/index\.html$/.test(url.pathname) || url.pathname.endsWith('/');
const isView = url => /\/view\.dat$/.test(url.pathname);

function cacheKeyFor(req, url){
  if(isDoc(req, url)) return './index.html';
  if(isView(url)) return './view.dat';
  const n = dataName(url.pathname);
  return n ? './data/' + n + '.json' : req;
}

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(u => c.add(new Request(u, {cache:'reload'})).catch(() => {})))).catch(() => {}));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const doc = isDoc(req, url);
  const freshFirst = doc || isView(url) || !!dataName(url.pathname);

  e.respondWith((async () => {
    try {
      const fresh = await fetch(req, {cache: freshFirst ? 'no-store' : 'no-cache'});
      if (fresh && fresh.ok && (fresh.type === 'basic' || fresh.type === 'default')) {
        const copy = fresh.clone();
        caches.open(CACHE).then(c => c.put(cacheKeyFor(req, url), copy)).catch(() => {});
      }
      return fresh;
    } catch (err) {
      const hit = await caches.match(req, {ignoreSearch: true});
      if (hit) return hit;
      if (doc) {
        const shell = await caches.match('./index.html', {ignoreSearch: true});
        if (shell) return shell;
      }
      throw err;
    }
  })());
});

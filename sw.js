const CACHE_NAME = 'lak-wa-alayk-v37';
const CORE_ASSETS = [
  './',
  './index.html',
  './admin.html',
  './manifest.json',
  './D0E29A03-DAD3-4AD6-8247-F2032EAB8E8B.jpeg'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(
        CORE_ASSETS.map((url) =>
          fetch(url, { cache: 'no-store' })
            .then((res) => { if (res && res.ok) return cache.put(url, res); })
            .catch(() => {})
        )
      )
    )
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function fetchWithTimeout(req, ms = 4000, cacheMode = 'no-store') {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), ms);
    fetch(req, { cache: cacheMode })
      .then((res) => { clearTimeout(timer); resolve(res); })
      .catch(() => { clearTimeout(timer); resolve(null); });
  });
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const isHtml = req.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('/');

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);

    // للصفحات (index.html / admin.html): اجلب الأحدث من الشبكة أولاً ليتم التحديث من أول دخول
    if (isHtml) {
      const netRes = await fetchWithTimeout(req, 4000, 'no-store');
      if (netRes && netRes.status === 200) {
        cache.put(req, netRes.clone()).catch(() => {});
        return netRes;
      }
      const cachedHtml = (await cache.match(req, { ignoreSearch: true }))
        || (await cache.match(url.pathname.includes('admin') ? './admin.html' : './index.html'))
        || (await cache.match('./index.html'));
      if (cachedHtml) return cachedHtml;
      return new Response('لا يوجد اتصال بالإنترنت حالياً.', {
        status: 503,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      });
    }

    // لباقي الملفات (الصور والأيقونات): كاش أولاً مع تحديث بالخلفية
    const cached = await cache.match(req, { ignoreSearch: true });
    const bgUpdate = fetchWithTimeout(req, 5000, 'default').then((res) => {
      if (res && res.status === 200 && res.type === 'basic') {
        cache.put(req, res.clone()).catch(() => {});
      }
      return res;
    });
    if (cached) {
      event.waitUntil(bgUpdate);
      return cached;
    }
    const netRes = await bgUpdate;
    if (netRes) return netRes;
    return new Response('', { status: 504 });
  })());
});

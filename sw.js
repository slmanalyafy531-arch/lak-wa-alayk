const CACHE_NAME = 'lak-wa-alayk-v22';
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
          cache.add(new Request(url, { cache: 'reload' })).catch(() => {})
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

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // عدم اعتراض طلبات Firebase أو السيرفرات الخارجية
  if (url.origin !== self.location.origin) return;

  // استراتيجية الفتح الفوري (Cache-First + تحديث صامت في الخلفية)
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      const networkUpdate = fetch(req)
        .then((res) => {
          if (res && res.status === 200 && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => null);

      // افتح من الكاش فوراً بدون انتظار الإنترنت
      if (cached) {
        event.waitUntil(networkUpdate);
        return cached;
      }

      // في حال عدم وجوده بالكاش بعد، اجلبه من الشبكة أو ارجع للصفحة المخزنة
      return networkUpdate.then((res) => {
        if (res) return res;
        if (req.mode === 'navigate') {
          const fallback = url.pathname.includes('admin') ? './admin.html' : './index.html';
          return caches.match(fallback) || caches.match('./index.html');
        }
        return new Response('', { status: 503, statusText: 'Offline' });
      });
    })
  );
});

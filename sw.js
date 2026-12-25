const CACHE_NAME = 'lak-wa-alayk-v2';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json'
];

// تثبيت فوري وتفعيل النسخة الجديدة دون انتظار
self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS))
  );
});

// حذف أي ذاكرة مؤقتة (كاش) قديمة والسيطرة على الصفحات المفتوحة فوراً
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

// استراتيجية الشبكة أولاً (Network-First) لضمان وصول التحديثات دائماً
self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);

  // تجاهل الطلبات غير GET وطلبات Firebase ولوحة الإدارة
  if (
    req.method !== 'GET' ||
    url.hostname.includes('googleapis.com') ||
    url.hostname.includes('gstatic.com') ||
    url.pathname.includes('admin.html')
  ) {
    return;
  }

  event.respondWith(
    fetch(req)
      .then((networkRes) => {
        if (networkRes && networkRes.status === 200 && url.origin === self.location.origin) {
          const resClone = networkRes.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, resClone));
        }
        return networkRes;
      })
      .catch(() => caches.match(req).then((cached) => cached || caches.match('./index.html')))
  );
});

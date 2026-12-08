/* Offline: cả bộ file được cache theo phiên bản. Bản mới chờ người dùng bấm "Cập nhật".
 * Đổi bất kỳ file nào thì phải tăng CACHE (và VERSION trong app.js). */
const CACHE = 'mimi-studio-0.6.2';
const FILES = ['./', 'index.html', 'styles.css', 'registry.js', 'profile.js', 'store.js', 'app.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('message', e => { if (e.data === 'skip-waiting') self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(keys => Promise.all(keys.filter(k => k.startsWith('mimi-studio-') && k !== CACHE).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return;
  if (url.pathname.endsWith('.mobileconfig')) {
    e.respondWith(caches.open('mimi-profile').then(c => c.match(url.href))
      .then(r => r || new Response('Profile không còn. Quay lại app và tạo lại.', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })));
    return;
  }
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});

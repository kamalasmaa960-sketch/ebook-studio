// sw.js — caches the app shell so Ebook Studio works offline after the first load.
const CACHE = 'ebook-studio-v7';
const SHELL = [
  './',
  'index.html',
  'editor.html',
  'manifest.webmanifest',
  'app.css',
  'i18n.js',
  'db.js',
  'dashboard.js',
  'pdfutil.js',
  'pdf-import.js',
  'pdf-tools.js',
  'templates.js',
  'backup.js',
  'editor.js',
  'insert-tools.js',
  'tex-svg.js',
  'fabric.min.js',
  'jspdf.umd.min.js',
  'pdf.legacy.min.js',
  'pdf.worker.legacy.min.js',
  'pdf-lib.min.js',
  'Cairo.ttf',
  'icon-192.png',
  'icon-512.png',
  'gate.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.indexOf('control') >= 0 || url.pathname.endsWith('worker.js') || url.pathname.endsWith('wrangler.jsonc')) return;
  event.respondWith(
    caches.match(event.request, { ignoreSearch: event.request.mode === 'navigate' }).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(event.request, copy));
        }
        return response;
      }).catch(() => {
        if (event.request.mode === 'navigate') return caches.match('index.html');
        return Response.error();
      });
    })
  );
});

// Service worker: caches every app file so the app works offline.
// To release an update: change VERSION below (tests/sw.test.js checks the file list is complete).
const VERSION = 'jskt-v1';

const ASSETS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/styles.css',
  'js/app.js',
  'js/backup.js',
  'js/calc.js',
  'js/db.js',
  'js/files.js',
  'js/format.js',
  'js/reportdata.js',
  'js/reports.js',
  'js/screens/add.js',
  'js/screens/backup.js',
  'js/screens/budget.js',
  'js/screens/categories.js',
  'js/screens/history.js',
  'js/screens/home.js',
  'js/screens/reports.js',
  'js/screens/settings.js',
  'js/screens/util.js',
  'vendor/jspdf.plugin.autotable.min.js',
  'vendor/jspdf.umd.min.js',
  'vendor/xlsx.full.min.js',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
];

// First install activates at once. Later versions wait until the user taps "Update" in the app.
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(ASSETS)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      return fetch(req).catch(() => (req.mode === 'navigate' ? caches.match('index.html') : Response.error()));
    }),
  );
});

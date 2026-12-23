const CACHE_NAME = 'meteo-grenoble-v9.11';
const ASSETS = [
  './',
  './index.html',
  './tabs.html',
  './style.css',
  './tabs.css',
  './app.js',
  './tabs.js',
  './icons/moon/soleil.gif',
  './icons/moon/lune0.gif',
  './icons/moon/lune1.gif',
  './icons/moon/lune2.gif',
  './icons/moon/lune3.gif',
  './icons/moon/lune4.gif',
  './icons/moon/lune5.gif',
  './icons/moon/lune6.gif',
  './icons/moon/lune7.gif',
  './icon-meteociel.png',
  './icon-yrno.png',
  './icon-meteofrance.png',
  './icon-romma.png',
  './icon-meteoblue.png',
  './icon-webcam.png',
  './icon-meteotrace.svg',
  './manifest.json',
  './favicon.png',
  './favicon.ico',
  './favicon-16x16.png',
  './favicon-32x32.png',
  './favicon-48x48.png',
  './favicon-192x192.png',
  './favicon.svg'
];

self.addEventListener('install', (e) => {
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((k) => {
          if (k !== CACHE_NAME) return caches.delete(k);
        })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith('http')) return;
  const reqUrl = new URL(e.request.url);

  // Requêtes externes (API Météo, Géocodage, Tuiles Radar) : Réseau en direct
  if (reqUrl.origin !== self.location.origin) {
    return;
  }

  // Network-First pour les assets locaux de l'application (App Shell)
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(e.request, clone));
        }
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});


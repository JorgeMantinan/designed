/* global self, caches, fetch, URL */
/**
 * Service worker de designed.
 *
 * - En local (localhost/127.0.0.1) es un mero passthrough: sin caché, para
 *   no enturbiar el desarrollo (chunks sin hash) ni los tests E2E.
 * - En producción:
 *   - `/_next/static/*` (ficheros con hash, inmutables) → caché primero.
 *   - Navegaciones → red primero; sin red, la última copia visitada.
 *   - Todo lo demás (APIs, imágenes, CDNs externos) → solo red: nunca se
 *     cachearán sesiones ni diseños.
 */
const CACHE = 'designed-v1';
const IMMUTABLE = '/_next/static/';

const isLocal = ['localhost', '127.0.0.1'].includes(self.location.hostname);

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  if (isLocal) return;

  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    // Red primero; si falla, la última copia guardada de esa página.
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request)),
    );
    return;
  }

  if (url.pathname.startsWith(IMMUTABLE)) {
    // Assets con hash del build: caché primero (jamás cambian).
    event.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ??
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches.open(CACHE).then((cache) => cache.put(request, copy));
            }
            return response;
          }),
      ),
    );
  }
  // El resto (APIs, /uploads, favicon…) se resuelve por red: sin respondWith.
});

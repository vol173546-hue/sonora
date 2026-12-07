/**
 * Service worker SONORA — lecture hors ligne.
 *
 * Stratégie :
 * - Fichiers audio (/api/tracks/*/audio) et pochettes (/cover) : cache-first.
 *   Une fois joué/importé, un morceau reste disponible sans réseau.
 * - Pages et autres requêtes : réseau d'abord, repli sur le cache.
 * - Les fichiers d'application (_next) ne sont jamais interceptés en dev.
 */
const VERSION = 'v1';
const AUDIO_CACHE = `sonora-audio-${VERSION}`;
const MEDIA_CACHE = `sonora-media-${VERSION}`;
const SHELL_CACHE = `sonora-shell-${VERSION}`;
const MAX_AUDIO_ENTRIES = 400;

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(SHELL_CACHE));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((n) => n.startsWith('sonora-') && ![AUDIO_CACHE, MEDIA_CACHE, SHELL_CACHE].includes(n))
          .map((n) => caches.delete(n))
      );
      await self.clients.claim();
    })()
  );
});

/** Limite le nombre d'entrées d'un cache (FIFO). */
async function trimCache(name, max) {
  const cache = await caches.open(name);
  const keys = await cache.keys();
  if (keys.length <= max) return;
  for (const key of keys.slice(0, keys.length - max)) {
    await cache.delete(key);
  }
}

function isAudioRequest(url) {
  return url.origin === self.location.origin && /^\/api\/tracks\/[^/]+\/audio/.test(url.pathname);
}
function isMediaRequest(url) {
  return url.origin === self.location.origin && /\/cover(\?|$)|\/avatar(\?|$)/.test(url.pathname + url.search);
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  try {
    if (isAudioRequest(url)) {
      event.respondWith(
        (async () => {
          const cache = await caches.open(AUDIO_CACHE);
          const hit = await cache.match(req.url);
          if (hit) return hit;
          const res = await fetch(req);
          if (res.ok && (res.status === 200 || res.status === 206)) {
            // On ne met en cache que les réponses complètes (200).
            if (res.status === 200) {
              cache.put(req.url, res.clone());
              trimCache(AUDIO_CACHE, MAX_AUDIO_ENTRIES);
            }
          }
          return res;
        })()
      );
      return;
    }

    if (isMediaRequest(url)) {
      event.respondWith(
        (async () => {
          const cache = await caches.open(MEDIA_CACHE);
          const hit = await cache.match(req.url);
          if (hit) return hit;
          const res = await fetch(req);
          if (res.ok && res.status === 200) cache.put(req.url, res.clone());
          return res;
        })()
      );
      return;
    }

    // Navigation : réseau d'abord, repli cache (consultation hors ligne).
    if (req.mode === 'navigate') {
      event.respondWith(
        (async () => {
          try {
            const res = await fetch(req);
            if (res.ok) {
              const cache = await caches.open(SHELL_CACHE);
              cache.put(req, res.clone());
            }
            return res;
          } catch {
            const cache = await caches.open(SHELL_CACHE);
            return (await cache.match(req)) || Response.error();
          }
        })()
      );
    }
  } catch {
    /* ne jamais casser la requête */
  }
});

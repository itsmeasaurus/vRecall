/**
 * vRecall - Service Worker
 * Handles offline caching and background notifications
 */

const CACHE_NAME = 'vrecall-v1';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/css/styles.css',
  '/js/db.js',
  '/js/api.js',
  '/js/notifications.js',
  '/js/app.js',
  '/manifest.json',
  '/icons/icon-72.png',
  '/icons/icon-96.png',
  '/icons/icon-128.png',
  '/icons/icon-144.png',
  '/icons/icon-152.png',
  '/icons/icon-192.png',
  '/icons/icon-384.png',
  '/icons/icon-512.png'
];

// Install event - cache static assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('Caching static assets');
        return cache.addAll(STATIC_ASSETS);
      })
      .then(() => self.skipWaiting())
  );
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames
            .filter((name) => name !== CACHE_NAME)
            .map((name) => caches.delete(name))
        );
      })
      .then(() => self.clients.claim())
  );
});

// Fetch event - serve from cache, fallback to network
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET requests
  if (request.method !== 'GET') {
    return;
  }

  // API requests - network first, no cache
  if (url.hostname === 'api.dictionaryapi.dev') {
    event.respondWith(
      fetch(request)
        .catch(() => {
          return new Response(
            JSON.stringify({ error: 'Network unavailable' }),
            {
              status: 503,
              headers: { 'Content-Type': 'application/json' }
            }
          );
        })
    );
    return;
  }

  // Static assets - cache first, fallback to network
  event.respondWith(
    caches.match(request)
      .then((cachedResponse) => {
        if (cachedResponse) {
          return cachedResponse;
        }

        return fetch(request)
          .then((response) => {
            // Don't cache non-successful responses
            if (!response || response.status !== 200 || response.type !== 'basic') {
              return response;
            }

            // Clone the response
            const responseToCache = response.clone();

            caches.open(CACHE_NAME)
              .then((cache) => {
                cache.put(request, responseToCache);
              });

            return response;
          });
      })
  );
});

// Handle notification clicks
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const wordId = event.notification.tag.replace('review-', '');

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        // If app is already open, focus it
        for (const client of clientList) {
          if (client.url.includes('/') && 'focus' in client) {
            client.focus();
            client.postMessage({
              type: 'NOTIFICATION_CLICK',
              wordId: wordId
            });
            return;
          }
        }

        // Otherwise open a new window
        if (clients.openWindow) {
          return clients.openWindow('/');
        }
      })
  );
});

// Handle messages from main thread
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// Periodic background sync (if supported)
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'check-reviews') {
    event.waitUntil(checkDueReviews());
  }
});

// Background sync for failed requests
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-words') {
    event.waitUntil(syncPendingWords());
  }
});

/**
 * Check for due reviews (called from periodic sync)
 * Note: This requires IndexedDB access from service worker
 */
async function checkDueReviews() {
  try {
    // Open IndexedDB
    const db = await openDB();
    const dueWords = await getDueWords(db);

    if (dueWords.length > 0) {
      // Show notification for first due word
      const word = dueWords[0];
      await self.registration.showNotification('vRecall', {
        body: `${word.word}\n${word.definition}`,
        icon: '/icons/icon-192.png',
        badge: '/icons/icon-96.png',
        tag: `review-${word.id}`,
        requireInteraction: false
      });
    }
  } catch (error) {
    console.error('Error checking due reviews:', error);
  }
}

/**
 * Open IndexedDB from service worker
 */
function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('vRecallDB', 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

/**
 * Get due words from IndexedDB
 */
function getDueWords(db) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(['vocabulary'], 'readonly');
    const store = transaction.objectStore('vocabulary');
    const index = store.index('nextReviewAt');
    const now = Date.now();
    const range = IDBKeyRange.upperBound(now);
    const request = index.getAll(range);

    request.onsuccess = () => {
      const words = (request.result || []).filter(w => w.status === 'active');
      resolve(words);
    };
    request.onerror = () => reject(request.error);
  });
}

/**
 * Sync pending words (placeholder for future implementation)
 */
async function syncPendingWords() {
  // Future: sync with backend when implemented
  console.log('Background sync triggered');
}

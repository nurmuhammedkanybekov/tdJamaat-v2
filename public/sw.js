// tdJamaat service worker — makes the site installable and fast to open.
//
//  - Page (navigation): network first, so everyone always gets the latest
//    version when online; the cached copy is only used offline.
//  - Built assets (/assets/*, hashed file names) and fonts/icons: cache
//    first — their names change on every deploy, so a cached copy is never
//    stale.
//  - The Quran text and its translations (/quran/…) never change: cache
//    first, so a surah opened once can be read with no connection.
//  - The Jawshan text (/cevsen/…) never changes either: cache first.
//  - The duas (/dua/…) and the boot script: network first, kept for offline.
//  - Supabase (the data) is never cached here: scores must always be live.
const CACHE = 'tdjamaat-v5';
const SHELL = ['/', '/boot.js', '/favicon.svg', '/manifest.webmanifest'];

self.addEventListener('install', event => {
    event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', event => {
    const req = event.request;
    if (req.method !== 'GET') return;
    const url = new URL(req.url);
    if (url.origin !== self.location.origin) return; // Supabase, external links: straight to network
    if (url.pathname.startsWith('/api/')) return;

    if (req.mode === 'navigate') {
        event.respondWith(
            fetch(req)
                .then(res => {
                    const copy = res.clone();
                    caches.open(CACHE).then(cache => cache.put('/', copy));
                    return res;
                })
                .catch(() => caches.match('/'))
        );
        return;
    }

    // The duas (/dua/…): network first, the copy kept for reading offline
    // (the collection may grow, so a cached copy is not served first).
    if (url.pathname.startsWith('/dua/') || url.pathname === '/boot.js') {
        event.respondWith(
            fetch(req).then(res => {
                if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(cache => cache.put(req, copy)); }
                return res;
            }).catch(() => caches.match(req))
        );
        return;
    }

    event.respondWith(
        caches.match(req).then(hit => hit || fetch(req).then(res => {
            if (res.ok && (url.pathname.startsWith('/assets/') || /\.(svg|png|woff2?|webmanifest)$/.test(url.pathname) || /^\/quran\/(?:(?:ky|en|ru)\/)?(?:index|juz|\d+)\.json$/.test(url.pathname) || url.pathname.startsWith('/cevsen/'))) {
                const copy = res.clone();
                caches.open(CACHE).then(cache => cache.put(req, copy));
            }
            return res;
        }))
    );
});

// The page hands over the files it loaded before this worker ran (the first
// visit): keep them, one by one, so a missing one does not stop the rest.
self.addEventListener('message', event => {
    const d = event.data;
    if (!d || d.type !== 'keep' || !Array.isArray(d.urls)) return;
    const urls = d.urls.filter(u => typeof u === 'string' && new URL(u).origin === self.location.origin && new URL(u).pathname.startsWith('/assets/'));
    event.waitUntil(caches.open(CACHE).then(cache => Promise.all(urls.map(u =>
        cache.match(u).then(hit => hit || fetch(u).then(res => { if (res.ok) return cache.put(u, res); }).catch(() => undefined))))));
});

// A notification (new message in the house, an announcement): open the site there.
self.addEventListener('notificationclick', event => {
    event.notification.close();
    const url = (event.notification.data && event.notification.data.url) || '/';
    event.waitUntil(
        self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
            for (const client of list) {
                if ('focus' in client) { client.navigate(url).catch(() => undefined); return client.focus(); }
            }
            return self.clients.openWindow(url);
        })
    );
});

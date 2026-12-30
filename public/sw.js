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
    if (url.origin !== self.location.origin) return;
    if (url.pathname.startsWith('/api/')) return;

    if (req.mode === 'navigate') {
        event.respondWith(
            fetch(req)
                .then(res => {
                    // a refused or broken answer must never become the page people see without internet
                    if (res.ok && (res.headers.get('content-type') || '').includes('text/html')) { const copy = res.clone(); caches.open(CACHE).then(cache => cache.put('/', copy)); }
                    return res;
                })
                .catch(() => caches.match('/'))
        );
        return;
    }

    if (url.pathname.startsWith('/dua/') || url.pathname === '/boot.js') {
        event.respondWith(
            fetch(req).then(res => {
                if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(cache => cache.put(req, copy)); }
                return res;
            }).catch(() => caches.match(req))
        );
        return;
    }

    // Texts open at once from the phone and are refreshed behind, so a correction reaches everyone.
    if (/^\/(?:quran|cevsen)\/.*\.json$/.test(url.pathname)) {
        const fresh = fetch(req).then(res => {
            if (res.ok) { const copy = res.clone(); return caches.open(CACHE).then(cache => cache.put(req, copy)).then(() => res); }
            return res;
        });
        event.waitUntil(fresh.catch(() => undefined));
        event.respondWith(caches.match(req).then(hit => hit || fresh));
        return;
    }

    event.respondWith(
        caches.match(req).then(hit => hit || fetch(req).then(res => {
            if (res.ok && (url.pathname.startsWith('/assets/') || /\.(svg|png|woff2?|webmanifest)$/.test(url.pathname))) {
                const copy = res.clone();
                caches.open(CACHE).then(cache => cache.put(req, copy));
            }
            return res;
        }))
    );
});

self.addEventListener('message', event => {
    const d = event.data;
    if (!d || d.type !== 'keep' || !Array.isArray(d.urls)) return;
    const urls = d.urls.filter(u => typeof u === 'string' && new URL(u).origin === self.location.origin && new URL(u).pathname.startsWith('/assets/'));
    event.waitUntil(caches.open(CACHE).then(cache => Promise.all(urls.map(u =>
        cache.match(u).then(hit => hit || fetch(u).then(res => { if (res.ok) return cache.put(u, res); }).catch(() => undefined))))));
});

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

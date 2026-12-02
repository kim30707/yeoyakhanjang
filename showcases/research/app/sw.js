const CACHE_PREFIX = "yeoyakhanjang.field-app:research:";
const CACHE_NAME = CACHE_PREFIX + "adb20b501ff80ed1ea58";
const SCOPE = new URL(self.registration.scope);
const APP_URL = new URL("./", SCOPE);
const INDEX_URL = new URL("./index.html", SCOPE);
const ASSETS = ["./", "./manifest.webmanifest", "./icon192.png", "./icon512.png", "./apple-touch-icon.png", "../../assets/field-app.js", "../../assets/field-app.css", "../../assets/install-app.js", "../../assets/source-links.js", "../../assets/previous-app-tools.js", "../surface-light/brief.txt", "../reused-material/brief.txt", "../touch-library/brief.txt"].map(path => new URL(path, SCOPE).href);
const ALLOWED = new Set(ASSETS);

self.addEventListener("install", event => {
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE_NAME);
        const requests = ASSETS.map(url => new Request(url, {
            cache: "reload",
            credentials: "same-origin",
            redirect: "error"
        }));
        await cache.addAll(requests);
        await self.skipWaiting();
    })());
});

self.addEventListener("activate", event => {
    event.waitUntil((async () => {
        const keys = await caches.keys();
        await Promise.all(keys
            .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
            .map(key => caches.delete(key)));
        await self.clients.claim();
    })());
});

self.addEventListener("fetch", event => {
    const request = event.request;
    const url = new URL(request.url);
    if (request.method !== "GET" || url.origin !== APP_URL.origin || request.headers.has("range")) {
        return;
    }

    const isAppPage = request.mode === "navigate" &&
        (url.pathname === APP_URL.pathname || url.pathname === INDEX_URL.pathname);
    const cacheKey = isAppPage ? APP_URL.href : url.href;
    if (!ALLOWED.has(cacheKey)) {
        return;
    }

    event.respondWith((async () => {
        const cache = await caches.open(CACHE_NAME);
        const response = await cache.match(cacheKey);
        return response || fetch(request);
    })());
});

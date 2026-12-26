/* Organize AI — service worker (app shell cache + push hooks) */
const CACHE = "organizeai-v35";
const SHELL = [
  "design-a28.html",
  "manifest.webmanifest",
  "icon.svg",
  "icon-192.png",
  "icon-512.png",
  "icon-180.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => Promise.allSettled(SHELL.map((url) => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  /* NEVER intercept cross-origin requests — API calls (Supabase etc.) must
     always hit the network. (The old handler cached API GETs and matched
     them ignoring the query string, which poisoned the real app's data.) */
  if (url.origin !== self.location.origin) return;
  const isDoc = event.request.mode === "navigate" || url.pathname.endsWith(".html");
  if (isDoc) {
    /* documents: network-first so new versions land immediately */
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put(event.request, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(event.request).then((hit) => (hit && hit.ok) ? hit : caches.match("design-a28.html")))
    );
    return;
  }
  /* static assets: cache-first, exact URL (query string counts) */
  event.respondWith(
    caches.match(event.request).then((hit) => {
      if (hit && hit.ok) return hit;
      return fetch(event.request).then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(event.request, copy)).catch(() => {});
        }
        return res;
      });
    })
  );
});

/* Push: show the notification with the text the server sent */
self.addEventListener("push", (event) => {
  let text = "Organize AI";
  try { if (event.data) text = event.data.text(); } catch (e) {}
  event.waitUntil(
    self.registration.showNotification("Organize AI", {
      body: text,
      icon: "icon-192.png",
      badge: "icon-192.png"
    })
  );
});

/* Tapping the notification focuses the app (or opens it) */
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ("focus" in client) return client.focus();
      }
      if (clients.openWindow) return clients.openWindow("design-a28.html");
    })
  );
});

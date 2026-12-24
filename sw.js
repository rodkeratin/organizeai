/* Organize AI — service worker (app shell cache + push hooks) */
const CACHE = "organizeai-v26";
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
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((hit) => {
      if (hit && hit.ok) return hit;
      return fetch(event.request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put(event.request, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match("design-a28.html").then((shell) => (shell && shell.ok) ? shell : Response.error()));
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

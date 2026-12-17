const CACHE_NAME = "sidekick-shell-v8";
const NETWORK_FIRST_PATHS = new Set(["/app.js", "/extras.js", "/manifest.webmanifest"]);
const PRECACHE = [
  "./",
  "./index.html",
  "./app.js",
  "./extras.js",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon.svg"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(PRECACHE)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Never intercept backend APIs, SSE streams, or Firebase/Google Auth requests
  if (url.pathname.startsWith("/api/")) return;
  if (url.origin !== self.location.origin) {
    // Allow caching Google Fonts stylesheets/font files for offline crisp typography
    if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
      event.respondWith(
        caches.open(CACHE_NAME).then(cache =>
          cache.match(req).then(cached => {
            const net = fetch(req).then(res => {
              if (res && res.ok) cache.put(req, res.clone());
              return res;
            }).catch(() => cached);
            return cached || net;
          })
        )
      );
    }
    return;
  }

  // App shell navigations: network-first, fallback to cached index.html when offline
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(c => c.put("./index.html", copy));
          }
          return res;
        })
        .catch(() => caches.match("./index.html"))
    );
    return;
  }

  // Unhashed same-origin scripts/manifest: network-first so app updates apply immediately when online
  if (NETWORK_FIRST_PATHS.has(url.pathname)) {
    event.respondWith(
      fetch(req)
        .then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(c => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  // Hashed static assets (/assets/*, icons): stale-while-revalidate
  event.respondWith(
    caches.open(CACHE_NAME).then(cache =>
      cache.match(req).then(cached => {
        const net = fetch(req)
          .then(res => {
            if (res && res.ok) cache.put(req, res.clone());
            return res;
          })
          .catch(() => cached);
        return cached || net;
      })
    )
  );
});

self.addEventListener("push", event => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { title: "Reminder · Sidekick", body: event.data ? event.data.text() : "" };
  }
  const title = payload.title || "Reminder · Sidekick";
  const body = payload.body || "You have a scheduled task.";
  const taskId = payload.taskId || "";
  const url = payload.url || "./?tab=today";
  const options = {
    body,
    icon: "./icons/icon-192.png",
    badge: "./icons/icon-192.png",
    tag: payload.tag || (taskId ? "sk-rem-" + taskId : "sk-push"),
    renotify: true,
    data: { url, taskId },
    actions: taskId ? [{ action: "done", title: "Done" }, { action: "snooze", title: "+5m Snooze" }] : []
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const data = (event.notification && event.notification.data) || {};
  const action = event.action || "";
  const taskId = data.taskId || "";
  const baseUrl = data.url || "./?tab=today";
  const targetUrl = action && taskId
    ? `${baseUrl}${baseUrl.includes("?") ? "&" : "?"}notifAction=${encodeURIComponent(action)}&tid=${encodeURIComponent(taskId)}`
    : baseUrl;

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(clientList => {
      for (const client of clientList) {
        if ("focus" in client) {
          client.focus();
          if (action && taskId) {
            client.postMessage({ type: "sk-notif-action", action, taskId });
          }
          return;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});

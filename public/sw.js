const CACHE_NAME = "todo-shell-v2";
const SHARE_DB = "todo-share-db";
const SHARE_STORE = "pending";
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

function savePendingShare(payload) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(SHARE_DB, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(SHARE_STORE)) db.createObjectStore(SHARE_STORE);
    };
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction(SHARE_STORE, "readwrite");
      tx.objectStore(SHARE_STORE).put(payload, "latest");
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => { db.close(); reject(tx.error); };
    };
  });
}

self.addEventListener("fetch", event => {
  const req = event.request;
  const url = new URL(req.url);

  // Web Share Target POST receiver: store shared text/links/posters/files in IndexedDB and redirect into app
  if (req.method === "POST" && url.origin === self.location.origin && url.pathname.endsWith("/share-target")) {
    event.respondWith((async () => {
      try {
        const formData = await req.formData();
        const title = String(formData.get("title") || "").trim();
        const text = String(formData.get("text") || "").trim();
        const sharedUrl = String(formData.get("url") || "").trim();
        const rawFiles = formData.getAll("media").filter(f => f && typeof f === "object" && "arrayBuffer" in f && f.size > 0);
        const files = [];
        for (const f of rawFiles.slice(0, 3)) {
          if (f.size <= 8 * 1024 * 1024) {
            const buf = await f.arrayBuffer();
            files.push({
              name: f.name || "shared-file",
              type: f.type || "application/octet-stream",
              size: f.size,
              buffer: buf
            });
          }
        }
        await savePendingShare({ title, text, url: sharedUrl, files, receivedAt: Date.now() });
      } catch {}
      return Response.redirect("./?share=1&tab=comps", 303);
    })());
    return;
  }

  if (req.method === "GET" && url.origin === self.location.origin && url.pathname.endsWith("/share-target")) {
    event.respondWith(Response.redirect("./?tab=comps", 302));
    return;
  }

  if (req.method !== "GET") return;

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
    payload = { title: "Reminder · TODO", body: event.data ? event.data.text() : "" };
  }
  const title = payload.title || "Reminder · TODO";
  const body = payload.body || "You have a scheduled task.";
  const taskId = payload.taskId || "";
  const url = payload.url || "./?tab=today";
  const options = {
    body,
    icon: "./icons/icon-192.png",
    badge: "./icons/icon-192.png",
    tag: payload.tag || (taskId ? "todo-rem-" + taskId : "todo-push"),
    renotify: true,
    silent: !!payload.silent,
    requireInteraction: !!payload.requireInteraction,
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

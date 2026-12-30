import { Capacitor } from "@capacitor/core";

const AUTH_KEY = "sk_auth";
const SERVER_KEY = "sk_server";
const CLIENT_ID = Math.random().toString(36).slice(2, 10);

export function getServerUrl() {
  try {
    const saved = (localStorage.getItem(SERVER_KEY) || "").trim().replace(/\/+$/, "");
    if (saved) return saved;
  } catch {}
  const envUrl = (typeof import.meta !== "undefined" && import.meta.env && import.meta.env.VITE_API_URL) || "";
  return String(envUrl).trim().replace(/\/+$/, "");
}

export function setServerUrl(url) {
  const clean = String(url || "").trim().replace(/\/+$/, "");
  try {
    if (clean) localStorage.setItem(SERVER_KEY, clean);
    else localStorage.removeItem(SERVER_KEY);
  } catch {}
  return clean;
}

export function isApiAvailable() {
  if (getServerUrl()) return true;
  if (typeof location !== "undefined" && (location.protocol === "http:" || location.protocol === "https:") && !Capacitor.isNativePlatform()) {
    return true;
  }
  return false;
}

function readAuth() {
  try { return JSON.parse(localStorage.getItem(AUTH_KEY) || "null"); } catch { return null; }
}

function writeAuth(v) {
  try {
    if (v) localStorage.setItem(AUTH_KEY, JSON.stringify(v));
    else localStorage.removeItem(AUTH_KEY);
  } catch {}
}

function outboxKey(uid) { return "sk_outbox:" + uid; }
function readOutbox(uid) {
  try { return JSON.parse(localStorage.getItem(outboxKey(uid)) || "[]"); } catch { return []; }
}
function writeOutbox(uid, list) {
  try {
    if (list.length) localStorage.setItem(outboxKey(uid), JSON.stringify(list));
    else localStorage.removeItem(outboxKey(uid));
  } catch {}
}

function apiErr(status, data, fallback) {
  const err = new Error((data && data.error) || fallback || ("HTTP " + status));
  if (data && data.code) err.code = data.code;
  err.status = status;
  return err;
}

export function createApiBackend() {
  let authCb = null;
  let current = readAuth();
  let sse = null;
  const listeners = new Map(); // col -> Set<{ cb, err }>
  const sharedListeners = new Set(); // Set<{ onComp, onRemoved, onInvite }>
  let serverHealth = { checked: false, ok: false, aiServerConfigured: false };

  function urlFor(path) {
    return getServerUrl() + path;
  }

  async function req(path, opts = {}) {
    const headers = Object.assign({ "Content-Type": "application/json", "X-Client-Id": CLIENT_ID }, opts.headers || {});
    if (current && current.token) headers.Authorization = "Bearer " + current.token;
    const res = await fetch(urlFor(path), Object.assign({}, opts, { headers }));
    let data = null;
    try { data = await res.json(); } catch {}
    if (!res.ok) throw apiErr(res.status, data);
    return data;
  }

  function notifyUser(u) {
    if (authCb) authCb(u);
  }

  async function refreshHealth() {
    if (!isApiAvailable()) { serverHealth = { checked: true, ok: false, aiServerConfigured: false }; return serverHealth; }
    try {
      const h = await req("/api/health", { method: "GET" });
      serverHealth = { checked: true, ok: !!h.ok, aiServerConfigured: !!h.aiServerConfigured };
    } catch {
      serverHealth = { checked: true, ok: false, aiServerConfigured: false };
    }
    return serverHealth;
  }

  function closeSse() {
    if (sse) { try { sse.close(); } catch {} sse = null; }
  }

  function ensureSse() {
    if (sse || !current || !current.token || typeof EventSource === "undefined" || !isApiAvailable()) return;
    const streamUrl = urlFor("/api/sync/events?token=" + encodeURIComponent(current.token) + "&clientId=" + encodeURIComponent(CLIENT_ID));
    sse = new EventSource(streamUrl);
    sse.addEventListener("doc", ev => {
      try {
        const msg = JSON.parse(ev.data);
        const set = listeners.get(msg.col);
        if (set) {
          set.forEach(l => l.cb([{ id: msg.id, data: msg.data, pending: false }]));
        }
      } catch {}
    });
    sse.addEventListener("shared", ev => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg && msg.comp) sharedListeners.forEach(l => l.onComp && l.onComp(msg.comp));
      } catch {}
    });
    sse.addEventListener("shared_removed", ev => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg && msg.sharedId) sharedListeners.forEach(l => l.onRemoved && l.onRemoved(msg.sharedId));
      } catch {}
    });
    sse.addEventListener("invite", ev => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg && msg.invite) sharedListeners.forEach(l => l.onInvite && l.onInvite(msg.invite));
      } catch {}
    });
    sse.onerror = () => {
      // EventSource reconnects automatically; do not fail permanently when temporarily offline
    };
  }

  async function flushOutbox(uid) {
    const q = readOutbox(uid);
    if (!q.length) return;
    const rest = [];
    for (let i = 0; i < q.length; i++) {
      const item = q[i];
      try {
        await req(`/api/sync/${encodeURIComponent(item.col)}/${encodeURIComponent(item.id)}`, {
          method: "PUT",
          body: JSON.stringify(item.data)
        });
      } catch (e) {
        if (!e.status) {
          rest.push(...q.slice(i));
          break;
        }
      }
    }
    writeOutbox(uid, rest);
  }

  return {
    mode: "server",
    get configured() { return isApiAvailable(); },
    get healthInfo() { return serverHealth; },
    get currentUser() { return current ? current.user : null; },
    refreshHealth,
    calendarFeedUrl() {
      if (!current || !current.user || !current.user.calToken) return "";
      const base = getServerUrl() || (typeof location !== "undefined" ? location.origin : "");
      return base + "/api/calendar/" + encodeURIComponent(current.user.calToken) + ".ics";
    },
    onUser(cb) {
      authCb = cb;
      refreshHealth();
      if (!current || !current.token) {
        setTimeout(() => notifyUser(null), 0);
        return () => { authCb = null; };
      }
      req("/api/auth/me", { method: "GET" })
        .then(r => {
          current = { token: current.token, user: r.user };
          writeAuth(current);
          notifyUser(r.user);
        })
        .catch(err => {
          if (err && err.status === 401) {
            current = null;
            writeAuth(null);
            notifyUser(null);
          } else {
            // Network error / offline: allow offline access with cached session
            notifyUser(current.user);
          }
        });
      return () => { authCb = null; };
    },
    async signIn(email, password) {
      const r = await req("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
      current = { token: r.token, user: r.user };
      writeAuth(current);
      notifyUser(r.user);
      return r.user;
    },
    async signUp(email, password) {
      const r = await req("/api/auth/signup", { method: "POST", body: JSON.stringify({ email, password }) });
      current = { token: r.token, user: r.user };
      writeAuth(current);
      notifyUser(r.user);
      return r.user;
    },
    async reset(email) {
      return await req("/api/auth/reset-request", { method: "POST", body: JSON.stringify({ email }) });
    },
    async confirmReset(resetCode, newPassword) {
      const r = await req("/api/auth/reset-confirm", { method: "POST", body: JSON.stringify({ resetCode, newPassword }) });
      current = { token: r.token, user: r.user };
      writeAuth(current);
      notifyUser(r.user);
      return r.user;
    },
    async changePassword(oldPassword, newPassword) {
      const r = await req("/api/auth/change-password", { method: "POST", body: JSON.stringify({ oldPassword, newPassword }) });
      current = { token: r.token, user: r.user };
      writeAuth(current);
      return r.user;
    },
    async deleteAccount() {
      await req("/api/auth/account", { method: "DELETE" });
      if (current && current.user) writeOutbox(current.user.uid, []);
      closeSse();
      current = null;
      writeAuth(null);
      notifyUser(null);
    },
    async signOut() {
      try { await req("/api/auth/logout", { method: "POST" }); } catch {}
      closeSse();
      current = null;
      writeAuth(null);
      notifyUser(null);
    },
    async settle() {
      if (current && current.user) await flushOutbox(current.user.uid);
    },
    async extractUrl(url, today) {
      return await req("/api/extract-url", { method: "POST", body: JSON.stringify({ url, today }) });
    },
    async aiChat(payload) {
      return await req("/api/ai/chat", { method: "POST", body: JSON.stringify(payload) });
    },
    async aiExtractFile(payload) {
      return await req("/api/ai/extract-file", { method: "POST", body: JSON.stringify(payload) });
    },
    async aiExtractSchedule(payload) {
      return await req("/api/ai/extract-schedule", { method: "POST", body: JSON.stringify(payload) });
    },
    async aiTest(model) {
      return await req("/api/ai/test", { method: "POST", body: JSON.stringify({ model }) });
    },
    shared: {
      list: async () => await req("/api/shared", { method: "GET" }),
      listen(handlers) {
        sharedListeners.add(handlers);
        ensureSse();
        return () => {
          sharedListeners.delete(handlers);
          if (!listeners.size && !sharedListeners.size) closeSse();
        };
      },
      share: async (id, data) => (await req("/api/shared", { method: "POST", body: JSON.stringify({ id, data }) })).comp,
      push: async (sharedId, data) => (await req("/api/shared/" + encodeURIComponent(sharedId), { method: "PUT", body: JSON.stringify({ data }) })).comp,
      joinByCode: async code => (await req("/api/shared/join", { method: "POST", body: JSON.stringify({ code }) })).comp,
      inviteEmail: async (sharedId, _compName, _code, email) => await req(`/api/shared/${encodeURIComponent(sharedId)}/invite`, { method: "POST", body: JSON.stringify({ email }) }),
      respondInvite: async (inviteId, accept) => await req(`/api/shared/invites/${encodeURIComponent(inviteId)}/respond`, { method: "POST", body: JSON.stringify({ accept }) }),
      leave: async sharedId => await req(`/api/shared/${encodeURIComponent(sharedId)}/leave`, { method: "DELETE" }),
      unshare: async sharedId => await req(`/api/shared/${encodeURIComponent(sharedId)}`, { method: "DELETE" })
    },
    adapter(uid) {
      return {
        fetchAll: async col => {
          await flushOutbox(uid);
          const r = await req(`/api/sync/${encodeURIComponent(col)}`, { method: "GET" });
          return r.docs || [];
        },
        listen: (col, cb, err) => {
          let set = listeners.get(col);
          if (!set) { set = new Set(); listeners.set(col, set); }
          const entry = { cb, err };
          set.add(entry);
          ensureSse();
          return () => {
            set.delete(entry);
            if (!set.size) listeners.delete(col);
            if (!listeners.size) closeSse();
          };
        },
        set: async (col, id, data) => {
          const bodyStr = JSON.stringify(data);
          if (typeof navigator !== "undefined" && navigator.onLine === false) {
            const q = readOutbox(uid).filter(x => !(x.col === col && x.id === id));
            q.push({ col, id, data });
            writeOutbox(uid, q);
            return;
          }
          try {
            await flushOutbox(uid);
            const useKeepalive = typeof document !== "undefined" && document.visibilityState === "hidden" && bodyStr.length < 60000;
            const r = await req(`/api/sync/${encodeURIComponent(col)}/${encodeURIComponent(id)}`, Object.assign({
              method: "PUT",
              body: bodyStr
            }, useKeepalive ? { keepalive: true } : {}));
            if (r && r.conflict === "kept_newer" && r.doc) {
              queueMicrotask(() => {
                const set = listeners.get(col);
                if (set) set.forEach(l => l.cb([{ id, data: r.doc, pending: false }]));
              });
            }
          } catch (e) {
            if (!e.status) {
              const q = readOutbox(uid).filter(x => !(x.col === col && x.id === id));
              q.push({ col, id, data });
              writeOutbox(uid, q);
              return;
            }
            throw e;
          }
        }
      };
    }
  };
}

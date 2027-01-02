import { createSync, hash } from "./sync.js";
import { fb, authMessage, getPublicWebUrl } from "./firebase.js";
import { getServerUrl, setServerUrl } from "./api.js";
import { askGemini, extractFromUrl, extractFromFile, extractScheduleFromFile, testKey, DEFAULT_MODEL } from "./ai.js";
import { bytesToBase64, decodeUtf8, detectQrUrlFromImage, extractPdfFallbackText, isIcsFile, isSpreadsheetFile, isTextLikeFile, isXlsxFile, normalizeAiMeta, normalizeScheduleResult, parseDelimitedRows, parseIcsEvents, parseScheduleRows, parseXlsxRows, prepareImageForUpload, readPendingShare } from "./share.js";
import { syncGoogleCalendar, formatGcalError } from "./gcal.js";
import { dataUrlToBase64, docExtBadge, formatBytes, formatDuration, getBlob, getCachedUrl, hydrateDom, MAX_FILE_BYTES, packNoteAttData, prepareAttachment, readFileAsDataUrl, saveAudioDataUrl, saveDoodleDataUrl, unpackNoteAttData } from "./note-media.js";
import { createDiscoverUi } from "./discover-ui.js";
import * as nat from "./native.js";

const W = window, $ = id => document.getElementById(id), A = W.A, sleep = ms => new Promise(r => setTimeout(r, ms));
let user = null, sync = null, syncState = "off", syncErr = "", pendingN = 0, mode = localStorage.getItem("sk_mode") || "", auMode = "login", auErr = "", auInfo = "", auReset = false, auResetCode = "", auGoogleSetup = false, authReady = false, busy = false;
const GOOGLE_WEB_CID_KEY = "sk_google_web_cid";
const envGoogleWebCid = (typeof import.meta !== "undefined" && import.meta.env && import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID) || "";
function getGoogleWebClientId() {
  try {
    const saved = (localStorage.getItem(GOOGLE_WEB_CID_KEY) || "").trim();
    if (saved) return saved;
  } catch {}
  if (nat.gauth && nat.gauth.clientId) return nat.gauth.clientId;
  return String(envGoogleWebCid || "").trim();
}
function formatNativeGoogleError(rawErr) {
  const s = String(rawErr || "");
  if (/developer|28444|\[10\]|\b10\b|reauth|invalid.*client|mismatch|sha-?1/i.test(s)) {
    return "Google Sign-In isn’t authorized for this APK yet. In Firebase Console (project todo-6a80f), add Android app app.todo.planner with SHA-1 2D:35:6C:69:F3:D7:A8:D0:09:9B:1D:4D:88:A0:67:93:B4:CD:4C:69 and SHA-256 67:FA:91:AD:73:C8:F7:5D:7A:14:DD:20:C0:0D:E5:9A:90:33:84:6A:A6:5C:21:48:E4:AA:9A:2E:B0:2F:E2:D4, then retry.";
  }
  return s || "Google Sign-In failed. Check your connection and try again.";
}
let beginSeq = 0, activeUid = "", startingUid = "";
let sharedUnsub = null, sharedKnown = {}, sharedTimer = null, sharedPushing = false, sharedQueued = false, shareBusy = {}, pendingInvites = [], pendingInviteCode = "", pendingSharePayload = null, pendingShortcutAction = "", shareReviewState = null, scheduleReviewState = null, selTeammate = "";
const delSharedKey = () => "sk_deleted_shared:" + ((user && user.uid) || "");
let deletedShared = {}, pendingSharedDelTimers = {};
function loadDeletedShared() {
  if (!user || !user.uid) { deletedShared = {}; return; }
  try { deletedShared = JSON.parse(localStorage.getItem(delSharedKey()) || "{}") || {}; } catch { deletedShared = {}; }
}
function saveDeletedShared() {
  if (!user || !user.uid) return;
  try {
    if (Object.keys(deletedShared).length) localStorage.setItem(delSharedKey(), JSON.stringify(deletedShared));
    else localStorage.removeItem(delSharedKey());
  } catch {}
}
async function commitSharedDelete(sid) {
  clearTimeout(pendingSharedDelTimers[sid]);
  delete pendingSharedDelTimers[sid];
  const rec = deletedShared[sid];
  if (!rec || !fb.shared || !user) return;
  try {
    if (rec.action === "unshare") await fb.shared.unshare(sid);
    else await fb.shared.leave(sid);
    rec.synced = true;
    saveDeletedShared();
  } catch {}
}
function flushPendingSharedDeletes() {
  return Promise.all(Object.keys(deletedShared).filter(sid => !deletedShared[sid].synced || pendingSharedDelTimers[sid]).map(sid => commitSharedDelete(sid)));
}
const REPO_URL = "https://github.com/BhvyaVaish/TODO#readme";
const APK_DOWNLOAD_URL = "https://github.com/BhvyaVaish/TODO/releases/latest/download/TODO.apk";
const envVapidPub = (typeof import.meta !== "undefined" && import.meta.env && import.meta.env.VITE_VAPID_PUBLIC_KEY) || "";
let webPushCfg = { checked: false, enabled: !!envVapidPub, publicKey: envVapidPub }, webPushSub = null;

/* ---------------- Google Calendar real-time sync ---------------- */
const GCAL_TOK_KEY = "sk_gcal_tok", GCAL_ON_KEY = "sk_gcal_on";
let gcalTok = (() => { try { return JSON.parse(sessionStorage.getItem(GCAL_TOK_KEY) || "null"); } catch { return null; } })();
let gcalBusy = false, gcalErr = "", gcalStat = { lastAt: 0, count: 0 }, gcalTimer = null, gcalQueued = null, suppressGcal = false, lastGcalPull = 0;
const gcalMapKey = () => "sk_gcal_map:" + ((user && user.uid) || "guest");
const gcalWasOn = () => { try { return localStorage.getItem(GCAL_ON_KEY) === "1"; } catch { return false; } };
const gcalConnected = () => !!(gcalTok && gcalTok.accessToken && (!gcalTok.expiresAt || gcalTok.expiresAt > Date.now()));
function setGcalTok(t) {
  gcalTok = t || null;
  try {
    if (gcalTok) sessionStorage.setItem(GCAL_TOK_KEY, JSON.stringify(gcalTok));
    else sessionStorage.removeItem(GCAL_TOK_KEY);
  } catch {}
}
function loadGcalMap() { try { return JSON.parse(localStorage.getItem(gcalMapKey()) || "{}"); } catch { return {}; } }
function saveGcalMap(m) { try { localStorage.setItem(gcalMapKey(), JSON.stringify(m || {})); } catch {} }

async function runGcalSync({ pull = false } = {}) {
  if (!gcalConnected() || !W.S) return null;
  if (gcalBusy) {
    gcalQueued = { pull: (gcalQueued && gcalQueued.pull) || pull };
    return null;
  }
  gcalBusy = true; gcalErr = "";
  if (W.tab === "you") W.render();
  try {
    if (pull) lastGcalPull = Date.now();
    const res = await syncGoogleCalendar({
      S: W.S,
      token: gcalTok.accessToken,
      map: loadGcalMap(),
      pull,
      importMeetings: !!(W.S.set && W.S.set.gcalIn),
      uidFn: () => W.uid && W.uid()
    });
    saveGcalMap(res.map);
    gcalStat = { lastAt: Date.now(), count: res.total };
    if (res.localChanged) {
      suppressGcal = true;
      W.ens(); W.persistLocal();
      if (sync) sync.saved();
      suppressGcal = false;
      W.render();
    }
    return res;
  } catch (err) {
    gcalErr = formatGcalError(err);
    if (err && err.status === 401) setGcalTok(null);
    return null;
  } finally {
    gcalBusy = false;
    if (W.tab === "you") W.render();
    if (gcalQueued) {
      const q = gcalQueued; gcalQueued = null;
      runGcalSync(q).catch(() => {});
    }
  }
}
function scheduleGcalPush() {
  if (suppressGcal || !gcalConnected()) return;
  clearTimeout(gcalTimer);
  gcalTimer = setTimeout(() => { runGcalSync({ pull: false }).catch(() => {}); }, 600);
}

const readLocalAi = () => { try { const p = JSON.parse(localStorage.getItem("sk_ai") || "{}"); return { key: String((p && p.key) || "").trim(), model: String((p && p.model) || DEFAULT_MODEL).trim() || DEFAULT_MODEL }; } catch (e) { return { key: "", model: DEFAULT_MODEL }; } };
const writeLocalAi = c => { try { localStorage.setItem("sk_ai", JSON.stringify({ key: String((c && c.key) || "").trim(), model: String((c && c.model) || DEFAULT_MODEL).trim() || DEFAULT_MODEL })); } catch {} };
const aiCfg = () => {
  const sAi = W.S && W.S.set && W.S.set.ai;
  if (sAi && typeof sAi === "object") {
    const k = String(sAi.key || "").trim();
    const m = String(sAi.model || DEFAULT_MODEL).trim() || DEFAULT_MODEL;
    if (k || user) return { key: k, model: m };
  }
  return readLocalAi();
};
const aiSave = (c, persistSync = true) => {
  const clean = { key: String((c && c.key) || "").trim(), model: String((c && c.model) || DEFAULT_MODEL).trim() || DEFAULT_MODEL };
  writeLocalAi(clean);
  if (user && user.uid) { try { localStorage.setItem("sk_ai_migrated:" + user.uid, "1"); } catch {} }
  if (W.S && W.S.set) {
    W.S.set.ai = clean;
    if (persistSync && W.save) W.save();
    else if (W.persistLocal) W.persistLocal();
  }
};
function syncAiDomFromState() {
  if (!W.S || !W.S.set || !W.S.set.ai) return;
  const c = { key: String(W.S.set.ai.key || "").trim(), model: String(W.S.set.ai.model || DEFAULT_MODEL).trim() || DEFAULT_MODEL };
  writeLocalAi(c);
  if (typeof document === "undefined") return;
  const ae = document.activeElement;
  const kEl = document.querySelector('[data-ai="key"]');
  if (kEl && ae !== kEl && kEl.value !== c.key) kEl.value = c.key;
  const mEl = document.querySelector('[data-ai="model"]');
  if (mEl && ae !== mEl && mEl.value !== c.model) mEl.value = c.model;
  if ($("sch_kbox")) $("sch_kbox").innerHTML = scheduleKeyBlockHtml();
}

let hasShareQuery = false;
try {
  const sp = new URLSearchParams(location.search);
  const inv = (sp.get("invite") || "").trim().toUpperCase();
  hasShareQuery = sp.get("share") === "1";
  if (inv || hasShareQuery) {
    if (inv) {
      pendingInviteCode = inv;
      sessionStorage.setItem("sk_pending_invite", inv);
    }
    sp.delete("invite");
    sp.delete("share");
    const q = sp.toString();
    history.replaceState(null, "", location.pathname + (q ? "?" + q : "") + location.hash);
  } else {
    pendingInviteCode = sessionStorage.getItem("sk_pending_invite") || "";
  }
} catch {}

/* ---------------- PWA registration & install ---------------- */
if (!nat.isNative && typeof navigator !== "undefined" && "serviceWorker" in navigator && (location.protocol === "http:" || location.protocol === "https:")) {
  addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}
addEventListener("appinstalled", () => {
  W.toast("TODO installed");
});

/* ---------------- shared team competitions ---------------- */
const SHARED_FIELDS = ["name", "kind", "org", "date", "time", "loc", "desc", "status", "link", "fee", "prize", "eff", "team", "ms", "chk", "subs", "refl"];
function sharedPayload(c) {
  const o = { id: c.sharedId || c.id, u: c.u || Date.now() };
  SHARED_FIELDS.forEach(k => { if (c[k] !== undefined) o[k] = c[k]; });
  return JSON.parse(JSON.stringify(o));
}
function sharedHash(c) {
  const o = {};
  SHARED_FIELDS.forEach(k => { o[k] = c[k]; });
  return hash(JSON.stringify(o));
}
function reconcileCompTasks(c) {
  const S = W.S; if (!S) return;
  const msIds = new Set((c.ms || []).map(m => m.id));
  S.tasks = S.tasks.filter(t => !(t.cid === c.id && t.mid && !msIds.has(t.mid)));
  (c.ms || []).forEach(m => {
    const matches = S.tasks.filter(t => t.mid === m.id);
    if (matches.length > 1) {
      const keep = matches[0];
      S.tasks = S.tasks.filter(t => t.mid !== m.id || t === keep);
    }
    const existing = S.tasks.find(t => t.mid === m.id);
    if (existing) {
      existing.t = c.name + ": " + m.type;
      existing.date = m.date;
      existing.done = !!m.done;
      existing.link = c.link || "";
    } else if (!m.done && m.date >= W.td()) {
      S.tasks.push({
        id: "ms_" + m.id,
        t: c.name + ": " + m.type,
        time: "",
        dur: 0,
        link: c.link || "",
        notes: "",
        date: m.date,
        rep: "",
        hist: [],
        sub: [],
        ord: S.tasks.length,
        done: false,
        mid: m.id,
        cid: c.id
      });
    }
  });
}
function applySharedComp(sc, silent) {
  if (!sc || !sc.sharedId || !W.S || deletedShared[sc.sharedId]) return null;
  const S = W.S;
  let c = S.comps.find(x => x.sharedId === sc.sharedId || x.id === sc.sharedId);
  const d = sc.data || {};
  const remoteDataU = Number(d.u !== undefined ? d.u : sc.u) || 0;
  if (!c) {
    c = Object.assign(
      { id: sc.sharedId, name: "", org: "", date: "", status: "Interested", link: "", fee: "", prize: "", eff: 0, team: [], ms: [], chk: [], subs: [], refl: "" },
      JSON.parse(JSON.stringify(d)),
      { id: sc.sharedId, sharedId: sc.sharedId, shareCode: sc.inviteCode, ownerUid: sc.ownerUid, members: sc.members || [], u: remoteDataU || Date.now() }
    );
    S.comps.push(c);
    reconcileCompTasks(c);
    W.ens(); W.persistLocal();
    sharedKnown[sc.sharedId] = sharedHash(c);
    nat.scheduleSoon();
    if (!silent) { if (W.dc === c.id) W.drawComp(); W.render(); }
    return c;
  }
  const dirty = sharedKnown[sc.sharedId] && sharedKnown[sc.sharedId] !== sharedHash(c);
  const metaChanged = c.sharedId !== sc.sharedId ||
    (sc.inviteCode && c.shareCode !== sc.inviteCode) ||
    (sc.ownerUid && c.ownerUid !== sc.ownerUid) ||
    JSON.stringify(c.members || []) !== JSON.stringify(sc.members || []);
  c.sharedId = sc.sharedId;
  c.shareCode = sc.inviteCode || c.shareCode;
  c.ownerUid = sc.ownerUid || c.ownerUid;
  c.members = sc.members || c.members || [];
  if (!dirty && remoteDataU >= (c.u || 0)) {
    SHARED_FIELDS.forEach(k => { if (d[k] !== undefined) c[k] = JSON.parse(JSON.stringify(d[k])); });
    c.u = remoteDataU || c.u;
    reconcileCompTasks(c);
    W.ens(); W.persistLocal();
    sharedKnown[sc.sharedId] = sharedHash(c);
    nat.scheduleSoon();
  } else if (metaChanged) {
    W.persistLocal();
  }
  if (!silent) { if (W.dc === c.id) W.drawComp(); W.render(); }
  return c;
}
function removeSharedMeta(sharedId) {
  const c = W.S && W.S.comps.find(x => x.sharedId === sharedId || x.id === sharedId);
  if (!c) return;
  delete c.sharedId; delete c.shareCode; delete c.ownerUid; delete c.members;
  delete sharedKnown[sharedId];
  if (W.save) W.save(); else W.persistLocal();
  nat.scheduleSoon();
  if (W.dc === c.id) W.drawComp();
  W.render();
}
function stopSharedSync() {
  if (sharedUnsub) { try { sharedUnsub(); } catch {} sharedUnsub = null; }
  clearTimeout(sharedTimer);
  sharedTimer = null;
  sharedQueued = false;
  sharedKnown = {};
  pendingInvites = [];
  Object.keys(pendingSharedDelTimers).forEach(sid => { clearTimeout(pendingSharedDelTimers[sid]); });
  pendingSharedDelTimers = {};
  deletedShared = {};
}
async function joinPendingInviteIfAny() {
  if (!pendingInviteCode || !fb.shared || !user) return;
  const code = pendingInviteCode;
  pendingInviteCode = "";
  try { sessionStorage.removeItem("sk_pending_invite"); } catch {}
  try {
    const sc = await fb.shared.joinByCode(code);
    const c = applySharedComp(sc);
    if (c) {
      W.save();
      W.tab = "comps";
      W.openComp(c.id);
      W.toast("Joined team: " + c.name);
    }
  } catch (e) {
    W.toast((e && e.message) || "Couldn’t join team invite");
  }
}
async function startSharedSync() {
  stopSharedSync();
  if (!fb.shared || !user) return;
  loadDeletedShared();
  try {
    const res = await fb.shared.list();
    pendingInvites = (res && res.invites) || [];
    const remoteComps = (res && res.comps) || [];
    const remoteIds = new Set(remoteComps.map(x => x && x.sharedId).filter(Boolean));
    let delChanged = false;
    for (const sid of Object.keys(deletedShared)) {
      if (remoteIds.has(sid)) {
        await commitSharedDelete(sid);
      } else {
        delete deletedShared[sid];
        delChanged = true;
      }
    }
    if (delChanged) saveDeletedShared();
    remoteComps.forEach(sc => applySharedComp(sc, true));
    W.render();
  } catch {}
  sharedUnsub = fb.shared.listen({
    onComp: sc => applySharedComp(sc, false),
    onRemoved: sharedId => removeSharedMeta(sharedId),
    onInvite: inv => {
      if (inv && !pendingInvites.some(x => x.id === inv.id)) {
        pendingInvites.unshift(inv);
        W.toast("Team invite: " + inv.compName);
        W.render();
      }
    }
  });
  await joinPendingInviteIfAny();
  await flushSharedPush();
  drainPendingShare();
}
function bumpDirtySharedComps() {
  if (!fb.shared || !user || !W.S) return;
  let bumped = false;
  const t = Date.now();
  for (const c of W.S.comps) {
    if (!c.sharedId) continue;
    const h = sharedHash(c);
    if (sharedKnown[c.sharedId] !== h) {
      c.u = Math.max(t, (c.u || 0) + 1);
      bumped = true;
    }
  }
  if (bumped) W.persistLocal();
}
async function flushSharedPush() {
  clearTimeout(sharedTimer);
  sharedTimer = null;
  if (!fb.shared || !user || !W.S) return;
  if (sharedPushing) { sharedQueued = true; return; }
  sharedPushing = true;
  try {
    for (const c of W.S.comps) {
      if (!c.sharedId) continue;
      const h = sharedHash(c);
      if (sharedKnown[c.sharedId] !== h) {
        c.u = Math.max(Date.now(), (c.u || 0) + 1);
        W.persistLocal();
        try {
          await fb.shared.push(c.sharedId, sharedPayload(c));
          sharedKnown[c.sharedId] = h;
        } catch {}
      }
    }
  } finally {
    sharedPushing = false;
    if (sharedQueued) { sharedQueued = false; flushSharedPush(); }
  }
}
function scheduleSharedPush() {
  if (!fb.shared || !user || !W.S) return;
  clearTimeout(sharedTimer);
  sharedTimer = setTimeout(() => { flushSharedPush().catch(() => {}); }, 500);
}

/* ---------------- sync lifecycle ---------------- */
function wrapMediaAdapter(base) {
  return {
    async fetchAll(col) {
      const docs = await base.fetchAll(col);
      if (col !== "notes" || !Array.isArray(docs)) return docs;
      return Promise.all(docs.map(async d => (d && d.data ? Object.assign({}, d, { data: await unpackNoteAttData(d.data) }) : d)));
    },
    listen(col, cb, err) {
      if (col !== "notes") return base.listen(col, cb, err);
      return base.listen(col, changes => {
        if (!Array.isArray(changes) || !changes.length) { cb(changes); return; }
        Promise.all(changes.map(async ch => (ch && ch.data ? Object.assign({}, ch, { data: await unpackNoteAttData(ch.data) }) : ch)))
          .then(clean => cb(clean))
          .catch(() => cb(changes));
      }, err);
    },
    async set(col, id, data) {
      if (col === "notes" && data) {
        const packed = await packNoteAttData(data);
        return base.set(col, id, packed);
      }
      return base.set(col, id, data);
    }
  };
}
function makeSync(uid) {
  return createSync({
    getS: () => W.S, persist: () => W.persistLocal(), normalize: () => W.ens(),
    changed: () => {
      if (W.cur) { const n = W.getN(W.cur.id); if (n) W.cur = n; }
      W.applySet && W.applySet();
      syncAiDomFromState();
      nat.scheduleSoon();
      W.render();
      if (W.cur && $("natts") && W.noteAttsHtml) {
        $("natts").innerHTML = W.noteAttsHtml(W.cur);
        hydrateDom($("natts"));
      }
      if (W.dc && W.getC && W.getC(W.dc) && W.drawComp) {
        const ae = typeof document !== "undefined" ? document.activeElement : null;
        if (!ae || !ae.closest || !ae.closest("#cd")) W.drawComp();
      }
    },
    adapter: wrapMediaAdapter(fb.adapter(uid)), online: () => navigator.onLine,
    status: (s, i) => { syncState = s; pendingN = (i && i.pending) || 0; syncErr = (i && i.error) || ""; chrome(); },
    storage: { get: k => localStorage.getItem(k), set: (k, v) => localStorage.setItem(k, v) },
    retryLater: fn => {
      const h = () => { removeEventListener("online", h); fn(); };
      addEventListener("online", h);
      return () => removeEventListener("online", h);
    }
  });
}
function wipeLocal(clearAi = false) {
  const set = Object.assign({}, (W.S && W.S.set) || {});
  if (clearAi) {
    set.ai = { key: "", model: DEFAULT_MODEL };
    try { localStorage.removeItem("sk_ai"); } catch {}
  }
  W.S = { tasks: [], comps: [], goals: [], notes: [], chat: [], stats: {}, focus: {}, mu: 0, set };
  W.ens(); W.persistLocal(); nat.scheduleSoon(); W.render(1);
}
async function maybeConsumeGcalToken(u) {
  if (!fb.consumeGoogleToken) return;
  try {
    const tok = await fb.consumeGoogleToken();
    if (tok && tok.accessToken && user && user.uid === u.uid) {
      setGcalTok({ accessToken: tok.accessToken, expiresAt: Date.now() + (tok.expiresIn || 3300) * 1000, email: tok.email || u.email || "" });
      if (gcalWasOn()) runGcalSync({ pull: true }).catch(() => {});
    }
  } catch {}
}
async function begin(u) {
  if (sync && (activeUid === u.uid || startingUid === u.uid)) {
    await maybeConsumeGcalToken(u);
    return;
  }
  const seq = ++beginSeq;
  startingUid = u.uid;
  const prev = localStorage.getItem("sk_uid");
  const switchedAccount = !!(prev && prev !== u.uid);
  if (switchedAccount) { localStorage.removeItem("sk_known:" + prev); wipeLocal(true); }
  localStorage.setItem("sk_uid", u.uid); localStorage.setItem("sk_mode", ""); mode = "";
  if (sync) sync.stop();
  const s = makeSync(u.uid);
  sync = s;
  W.SKH.sync = s;
  await s.start(u.uid);
  if (seq !== beginSeq || !user || user.uid !== u.uid) {
    if (sync !== s) s.stop();
    return;
  }
  activeUid = u.uid;
  startingUid = "";
  // One-time migration: carry an existing device-only Gemini key up to the account if cloud has none yet.
  if (!switchedAccount) {
    const migKey = "sk_ai_migrated:" + u.uid;
    const localAi = readLocalAi();
    const cloudKey = String((W.S && W.S.set && W.S.set.ai && W.S.set.ai.key) || "").trim();
    if (!cloudKey && localAi.key && !localStorage.getItem(migKey)) {
      aiSave(localAi, true);
    } else if (cloudKey) {
      try { localStorage.setItem(migKey, "1"); } catch {}
      syncAiDomFromState();
    }
  }
  await startSharedSync();
  if (seq !== beginSeq || !user || user.uid !== u.uid) return;
  await maybeConsumeGcalToken(u);
  if (seq !== beginSeq || !user || user.uid !== u.uid) return;
  nat.scheduleSoon(); W.render();
  if (pendingShortcutAction) runShortcutAction(pendingShortcutAction);
  maybeAutoPromptPermissions();
}
function onUser(u) {
  authReady = true; user = u;
  if (u) { hideGate(); begin(u); }
  else {
    beginSeq++;
    activeUid = "";
    startingUid = "";
    stopSharedSync();
    if (sync) { sync.stop(); sync = null; W.SKH.sync = null; }
    if (!mode || pendingInviteCode || pendingSharePayload) showGate();
  }
  chrome(); W.render();
}
function statusText() {
  return ({
    synced: "Synced",
    syncing: pendingN ? "Syncing " + pendingN + " change" + (pendingN > 1 ? "s" : "") + "…" : "Syncing…",
    offline: "Offline · changes sync when you’re back online",
    error: syncErr ? "Sync problem (" + syncErr.slice(0, 80) + ") · retrying…" : "Sync problem. Retrying automatically.",
    off: "Not syncing"
  })[syncState] || "";
}
function chrome() {
  document.querySelectorAll("[data-sdot]").forEach(e => { e.className = "sdot s-" + syncState; e.title = statusText(); });
  document.querySelectorAll("[data-ss]").forEach(e => { e.textContent = statusText(); });
}

/* ---------------- auth gate ---------------- */
const GOOGLE_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.8-5.5 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.8 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.8 9.1-9.2 0-.6-.1-1.1-.2-1.6H12z"/></svg>';
function gateHtml(keepE, keepP) {
  if (auReset) {
    return '<div class="aub"><div class="brand" style="font-size:40px">TODO</div><div class="mu" style="margin:4px 0 16px">Reset your password.</div>' +
      (auInfo ? '<div class="sg" style="background:color-mix(in srgb,var(--sg) 22%,transparent);border-left-color:var(--sg)">' + W.esc(auInfo) + '</div>' : "") +
      '<div class="fld"><label>Reset code</label><input id="au_rc" value="' + W.esc(auResetCode) + '" placeholder="Paste reset code"></div>' +
      '<div class="fld"><label>New password</label><input id="au_np" type="password" autocomplete="new-password" placeholder="At least 6 characters"></div>' +
      (auErr ? '<div class="sg">' + W.esc(auErr) + '</div>' : "") +
      '<button class="btn" data-a="auresetok" style="width:100%;margin-top:6px">' + (busy ? "Please wait…" : "Set new password") + '</button>' +
      '<div class="row" style="justify-content:center;margin-top:14px"><button class="chip" data-a="auresetback">back to sign in</button></div></div>';
  }
  return '<div class="aub"><div class="brand" style="font-size:40px">TODO</div><div class="mu" style="margin:4px 0 16px">Your planner, synced across your devices.</div>' +
    (pendingInviteCode ? '<div class="sg" style="background:color-mix(in srgb,var(--sg) 22%,transparent);border-left-color:var(--sg)">Sign in to join team competition <b>' + W.esc(pendingInviteCode) + '</b>.</div>' : "") +
    (pendingSharePayload ? '<div class="sg" style="background:color-mix(in srgb,var(--sg) 22%,transparent);border-left-color:var(--sg)">Sign in (or continue as guest) to save your shared item.</div>' : "") +
    '<button class="gbtn" data-a="augoogle">' + GOOGLE_SVG + '<span>Continue with Google</span></button>' +
    (auGoogleSetup && nat.isNative
      ? '<div class="gn2" style="margin-top:10px;border:1.5px solid var(--ln);border-radius:12px;padding:10px 12px">' +
          '<div class="mu" style="margin-bottom:6px"><b>One-time Google Sign-In setup:</b> Add Android app <code>app.todo.planner</code> with SHA-1 in Firebase Console (<code>todo-6a80f</code>), then paste your <b>Web client ID</b> (from Authentication → Sign-in method → Google → Web SDK configuration).</div>' +
          '<input id="au_gcid" value="' + W.esc(getGoogleWebClientId()) + '" placeholder="123456-abc.apps.googleusercontent.com" style="margin-bottom:8px;font-size:13px">' +
          '<div class="row" style="gap:6px"><button type="button" class="btn f1" data-a="augcidsave">Save &amp; continue</button><button type="button" class="btn s" data-a="augcidhide">Close</button></div>' +
        '</div>'
      : "") +
    '<div class="auor">or use email</div>' +
    '<div class="seg"><button class="' + (auMode == "login" ? "on" : "") + '" data-a="aumode" data-i="login">Sign in</button><button class="' + (auMode == "signup" ? "on" : "") + '" data-a="aumode" data-i="signup">Create account</button></div>' +
    '<div class="fld"><label>Email</label><input id="au_e" type="email" autocomplete="email" inputmode="email" value="' + W.esc(keepE || "") + '"></div>' +
    '<div class="fld"><label>Password</label><input id="au_p" type="password" autocomplete="' + (auMode == "login" ? "current-password" : "new-password") + '" value="' + W.esc(keepP || "") + '"></div>' +
    (auErr ? '<div class="sg">' + W.esc(auErr) + '</div>' : "") +
    '<button class="btn" data-a="ausub" style="width:100%;margin-top:6px">' + (busy ? "Please wait…" : auMode == "login" ? "Sign in" : "Create account") + '</button>' +
    '<div class="row" style="justify-content:center;margin-top:14px;flex-wrap:wrap"><button class="chip" data-a="aureset">forgot password</button><button class="chip" data-a="auguest">continue without account</button></div>' +
    '<div class="row" style="justify-content:center;margin-top:8px;gap:8px;flex-wrap:wrap">' +
      (!nat.isNative ? '<a class="chip g" href="' + APK_DOWNLOAD_URL + '" download="TODO.apk" rel="noopener noreferrer" style="text-decoration:none">Download Android app (.apk)</a>' : "") +
      '<a class="chip" href="' + REPO_URL + '" target="_blank" rel="noopener noreferrer" style="text-decoration:none">Full info &amp; README ↗</a>' +
    '</div></div>';
}
function drawGate() { const e = $("au_e"), p = $("au_p"); $("au").innerHTML = gateHtml(e && e.value, p && p.value); $("au").className = "o"; }
function showGate() { if (!fb.configured) return; auErr = ""; auInfo = ""; auReset = false; auGoogleSetup = false; drawGate(); }
function hideGate() { $("au").className = ""; $("au").innerHTML = ""; auReset = false; auInfo = ""; auGoogleSetup = false; }
A.aumode = i => { auMode = i; auErr = ""; drawGate(); };
A.aushow = () => { showGate(); };
A.auguest = () => { mode = "guest"; localStorage.setItem("sk_mode", "guest"); hideGate(); W.render(); drainPendingShare(); if (pendingShortcutAction) runShortcutAction(pendingShortcutAction); maybeAutoPromptPermissions(); };
A.augcidhide = () => { auGoogleSetup = false; auErr = ""; drawGate(); };
A.augcidsave = async () => {
  const v = ($("au_gcid") && $("au_gcid").value.trim()) || "";
  if (!v || !v.includes(".apps.googleusercontent.com")) {
    auErr = "Paste a valid Google Web client ID ending in .apps.googleusercontent.com.";
    drawGate();
    return;
  }
  try { localStorage.setItem(GOOGLE_WEB_CID_KEY, v); } catch {}
  auGoogleSetup = false;
  auErr = "";
  await A.augoogle();
};
A.augoogle = async () => {
  if (busy) return;
  if (nat.isNative) {
    if (!fb.signInWithGoogleToken) {
      auErr = "Native Google Sign-In requires Firebase Auth to be configured.";
      drawGate();
      return;
    }
    await nat.refreshGoogleAuth();
    const cid = getGoogleWebClientId();
    if (!cid) {
      auGoogleSetup = true;
      auErr = "Finish one-time Google Sign-In setup below (or sign in with Email & Password).";
      drawGate();
      return;
    }
    busy = true; auErr = ""; auGoogleSetup = false; drawGate();
    try {
      const r = await nat.googleSignIn(cid);
      if (r && r.ok && r.idToken) {
        await fb.signInWithGoogleToken(r.idToken);
      } else if (r && r.canceled) {
        auErr = "";
      } else if (r && r.needsConfig) {
        auGoogleSetup = true;
        auErr = r.error || "Enter your Firebase Web Client ID below.";
      } else {
        auErr = formatNativeGoogleError(r && r.error);
      }
    } catch (err) {
      auErr = authMessage(err);
    }
    busy = false; if (!user) drawGate();
    return;
  }
  if (!fb.signInWithGoogle) {
    auErr = "Google Sign-In requires Firebase Auth config in src/firebase-config.js (and enabling Google in Firebase Console). Email/password and Guest mode work right now.";
    drawGate();
    return;
  }
  busy = true; auErr = ""; drawGate();
  try { await fb.signInWithGoogle(); }
  catch (err) { auErr = authMessage(err); }
  busy = false; if (!user) drawGate();
};
A.ausub = async () => {
  if (busy) return; const e = $("au_e").value.trim(), p = $("au_p").value;
  if (!e || !p) { auErr = "Enter your email and password."; drawGate(); return; }
  busy = true; auErr = ""; drawGate();
  try { await (auMode == "login" ? fb.signIn(e, p) : fb.signUp(e, p)); }
  catch (err) { auErr = authMessage(err); }
  busy = false; if (!user) drawGate();
};
A.aureset = async () => {
  const e = $("au_e") && $("au_e").value.trim(); if (!e) { auErr = "Type your email above first."; drawGate(); return; }
  try {
    const r = await fb.reset(e);
    auErr = "";
    if (fb.mode === "server" && r && r.resetCode) {
      auReset = true; auResetCode = r.resetCode; auInfo = "Reset code generated for " + e + ". Choose a new password below.";
      drawGate();
    } else if (fb.mode === "server") {
      auReset = true; auResetCode = ""; auInfo = "If that account exists, check with your server admin or paste your reset code.";
      drawGate();
    } else {
      drawGate(); W.toast("If that account exists, a reset link is on its way.");
    }
  } catch (err) { auErr = authMessage(err); drawGate(); }
};
A.auresetback = () => { auReset = false; auErr = ""; auInfo = ""; drawGate(); };
A.auresetok = async () => {
  if (busy || !fb.confirmReset) return;
  const rc = $("au_rc").value.trim(), np = $("au_np").value;
  if (!rc || !np) { auErr = "Enter the reset code and new password."; drawGate(); return; }
  busy = true; auErr = ""; drawGate();
  try { await fb.confirmReset(rc, np); W.toast("Password updated"); }
  catch (err) { auErr = authMessage(err); }
  busy = false; if (!user) drawGate();
};
A.signout = () => W.sheet('<h2>Sign out?</h2><div class="mu" style="margin-bottom:12px">Your data stays safe in your account and comes back when you sign in. It will be removed from this device.</div><div class="row"><button class="btn s f1" data-a="close">Cancel</button><button class="btn f1" data-a="signoutok">Sign out</button></div>');
A.signoutok = async () => {
  W.close(); W.toast("Signing out…");
  beginSeq++; activeUid = ""; startingUid = "";
  await flushPendingSharedDeletes();
  stopSharedSync();
  if (sync) await Promise.race([sync.flush(), sleep(6000)]);
  try { await Promise.race([fb.settle(), sleep(6000)]); } catch (e) {}
  if (sync) { sync.forget(); sync.stop(); sync = null; W.SKH.sync = null; }
  localStorage.removeItem("sk_uid"); wipeLocal(true);
  if (nat.isNative) await nat.googleSignOut();
  try { await fb.signOut(); } catch (e) {}
};
A.syncnow = () => {
  if (sync) { sync.flush(); sync.setStatus(); }
  flushSharedPush().catch(() => {});
  if (fb.mode === "server" && fb.settle) fb.settle().catch(() => {});
  W.toast("Syncing…");
};

/* ---------------- shared team UI & actions ---------------- */
function invitesHtml() {
  if (!user || !pendingInvites.length) return "";
  return '<div class="nt" style="background:var(--mint);margin:16px 0 4px">' +
    '<span class="lb" style="color:inherit;opacity:.75">Team invites</span>' +
    pendingInvites.map(inv =>
      '<div style="margin-top:8px;padding-top:8px;border-top:1px dashed var(--ln)">' +
        '<b>' + W.esc(inv.compName) + '</b><div class="mu" style="color:inherit;opacity:.8">From ' + W.esc(inv.inviterEmail) + '</div>' +
        '<div class="row" style="margin-top:6px"><button class="btn" style="padding:6px 12px" data-a="cinvacc" data-i="' + W.esc(inv.id) + '">Accept</button><button class="btn s" style="padding:6px 12px" data-a="cinvdec" data-i="' + W.esc(inv.id) + '">Decline</button></div>' +
      '</div>'
    ).join("") +
    '</div>';
}
function savedTeammates() {
  const list = W.S && W.S.set && Array.isArray(W.S.set.teammates) ? W.S.set.teammates : [];
  return list.filter(m => m && m.email).map(m => ({ name: String(m.name || "").trim(), email: String(m.email || "").trim().toLowerCase() }));
}
function parseTeammateInput(rawEmail, rawName) {
  let em = String(rawEmail || "").trim();
  let nm = String(rawName || "").trim();
  const m = em.match(/^([^<>]+?)\s*<([^<>\s]+@[^<>\s]+)>$/);
  if (m) {
    if (!nm) nm = m[1].trim().replace(/^["']|["']$/g, "");
    em = m[2].trim();
  }
  return { email: em.toLowerCase(), name: nm };
}
function upsertSavedTeammate(rawEmail, rawName) {
  const { email, name } = parseTeammateInput(rawEmail, rawName);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  if (!W.S) return null;
  W.S.set = W.S.set || {};
  if (!Array.isArray(W.S.set.teammates)) W.S.set.teammates = [];
  const idx = W.S.set.teammates.findIndex(m => m && String(m.email || "").trim().toLowerCase() === email);
  if (idx >= 0) {
    const cur = W.S.set.teammates[idx];
    W.S.set.teammates[idx] = { name: name || String(cur.name || "").trim(), email };
    return W.S.set.teammates[idx];
  }
  const rec = { name, email };
  W.S.set.teammates.push(rec);
  return rec;
}
function removeSavedTeammate(email) {
  const clean = String(email || "").trim().toLowerCase();
  if (!clean || !W.S || !W.S.set || !Array.isArray(W.S.set.teammates)) return false;
  const before = W.S.set.teammates.length;
  W.S.set.teammates = W.S.set.teammates.filter(m => !m || String(m.email || "").trim().toLowerCase() !== clean);
  return W.S.set.teammates.length !== before;
}
function shareHtml(c) {
  if (!fb.shared) return "";
  let out = W.sec("Team &amp; sharing", c.sharedId ? ((c.members && c.members.length) || 1) + " joined" : "");
  if (!user) {
    return out + '<div class="mu">Sign in from <b>You → Account</b> to share this competition and collaborate with teammates.</div>';
  }
  if (!c.sharedId) {
    return out + '<div class="mu" style="margin-bottom:8px">Share milestones, checklists, and submissions with your team in real time.</div>' +
      '<button class="btn s" data-a="cshare" data-i="' + c.id + '">Share with team</button>';
  }
  const isOwner = !c.ownerUid || c.ownerUid === user.uid;
  const mems = (c.members && c.members.length) ? c.members : [{ uid: user.uid, email: user.email, role: "owner" }];
  const saved = savedTeammates();
  const activeSel = saved.some(m => m.email === selTeammate) ? selTeammate : "";
  const selRec = saved.find(m => m.email === activeSel);
  return out +
    '<div class="row sp" style="flex-wrap:wrap;margin-bottom:8px">' +
      '<span>Invite code: <code>' + W.esc(c.shareCode || "") + '</code></span>' +
      '<div class="row" style="gap:6px"><button class="chip" data-a="ccodecopy" data-i="' + W.esc(c.shareCode || "") + '">copy code</button><button class="chip g" data-a="cinvcopy" data-i="' + W.esc(c.shareCode || "") + '">copy invite link</button></div>' +
    '</div>' +
    '<div style="margin-bottom:10px">' + mems.map(m => '<span class="chip" style="margin-right:6px">' + W.esc(m.email || m.uid) + (m.role === "owner" ? " (owner)" : "") + '</span>').join("") + '</div>' +
    (saved.length
      ? '<div class="fld" style="margin:8px 0"><label for="cinv_sel">Saved teammates (autofill)</label><div class="row" style="gap:6px">' +
          '<select id="cinv_sel" class="f1" style="font-size:13px;padding:9px 10px"><option value="">Choose saved teammate…</option>' +
          saved.map(m => '<option value="' + W.esc(m.email) + '"' + (m.email === activeSel ? " selected" : "") + '>' + W.esc(m.name ? m.name + " · " + m.email : m.email) + '</option>').join("") +
          '</select>' +
          '<button type="button" id="cinv_del_btn" class="btn s" data-a="tmdel" style="padding:9px 12px"' + (activeSel ? "" : " disabled") + '>Delete</button>' +
        '</div></div>'
      : "") +
    '<div class="fld" style="margin:8px 0"><label for="cinv_nm">Invite teammate</label>' +
      '<div class="row" style="gap:6px;margin-bottom:6px"><input id="cinv_nm" class="f1" placeholder="Teammate name (optional)" value="' + W.esc(selRec ? selRec.name : "") + '"><button type="button" class="btn s" data-a="tmsave" style="padding:9px 12px">Save</button></div>' +
      '<div class="row" style="gap:8px"><input id="cinv_em" type="email" list="cinv_dl" autocomplete="email" data-ent placeholder="teammate@email.com" value="' + W.esc(selRec ? selRec.email : "") + '"><button class="btn s" data-a="cinvsend" data-i="' + c.id + '">Invite</button></div>' +
      '<datalist id="cinv_dl">' + saved.map(m => '<option value="' + W.esc(m.email) + '" label="' + W.esc(m.name ? m.name + " · " + m.email : m.email) + '"></option>').join("") + '</datalist>' +
    '</div>' +
    '<div>' + (isOwner
      ? '<button class="ib" data-a="cunshare" data-i="' + c.id + '">Stop sharing</button>'
      : '<button class="ib" data-a="cleave" data-i="' + c.id + '">Leave team</button>') + '</div>';
}

A.cjoin = () => {
  if (!user) { W.toast("Sign in first to join a team competition"); showGate(); return; }
  W.sheet('<h2>Join team competition</h2><div class="mu" style="margin-bottom:10px">Paste the invite code (like <code>SK-A4K92B</code>) or invite link from your teammate.</div><div class="fld"><label>Invite code or link</label><input id="cj_code" placeholder="SK-XXXXXX"></div><div class="row" style="margin-top:12px"><button class="btn s f1" data-a="close">Cancel</button><button class="btn f1" data-a="cjoingo">Join</button></div>');
  setTimeout(() => { if ($("cj_code")) $("cj_code").focus(); }, 40);
};
A.cjoingo = async () => {
  if (!fb.shared) return;
  const raw = ($("cj_code") && $("cj_code").value.trim()) || "";
  if (!raw) { W.toast("Enter an invite code"); return; }
  try {
    const sc = await fb.shared.joinByCode(raw);
    const c = applySharedComp(sc);
    W.close();
    if (c) { W.save(); W.openComp(c.id); W.toast("Joined " + c.name); }
  } catch (e) { W.toast((e && e.message) || "Couldn’t join team"); }
};
A.cshare = async i => {
  if (!fb.shared || !user) { W.toast("Sign in first"); return; }
  const c = W.getC(i); if (!c || c.sharedId || shareBusy[i]) return;
  shareBusy[i] = true;
  try {
    const sc = await fb.shared.share(c.id, sharedPayload(c));
    c.sharedId = sc.sharedId;
    c.shareCode = sc.inviteCode;
    c.ownerUid = sc.ownerUid;
    c.members = sc.members;
    c.u = sc.u;
    sharedKnown[sc.sharedId] = sharedHash(c);
    W.save(); W.drawComp(); W.render();
    W.toast("Shared! Code: " + sc.inviteCode);
  } catch (e) { W.toast((e && e.message) || "Couldn’t share competition"); }
  finally { delete shareBusy[i]; }
};
A.tmsave = () => {
  const { email, name } = parseTeammateInput($("cinv_em") && $("cinv_em").value, $("cinv_nm") && $("cinv_nm").value);
  if (!email) { W.toast("Enter a teammate email first"); return; }
  const rec = upsertSavedTeammate(email, name);
  if (!rec) { W.toast("Enter a valid teammate email"); return; }
  selTeammate = rec.email;
  W.save();
  if (W.dc && W.drawComp) W.drawComp();
  W.toast("Saved teammate for autofill");
};
A.tmdel = () => {
  const picked = ($("cinv_sel") && $("cinv_sel").value.trim().toLowerCase()) || selTeammate || (($("cinv_em") && $("cinv_em").value.trim().toLowerCase()) || "");
  if (!picked || !savedTeammates().some(m => m.email === picked)) {
    W.toast("Select a saved teammate to delete");
    return;
  }
  removeSavedTeammate(picked);
  if (selTeammate === picked) selTeammate = "";
  if ($("cinv_em") && $("cinv_em").value.trim().toLowerCase() === picked) $("cinv_em").value = "";
  if ($("cinv_nm")) $("cinv_nm").value = "";
  W.save();
  if (W.dc && W.drawComp) W.drawComp();
  W.toast("Deleted saved teammate");
};
A.cinvsend = async i => {
  if (!fb.shared || !user) return;
  const c = W.getC(i);
  const { email: em, name: nm } = parseTeammateInput($("cinv_em") && $("cinv_em").value, $("cinv_nm") && $("cinv_nm").value);
  if (!c || !c.sharedId) return;
  if (!em) { W.toast("Enter a teammate email"); return; }
  const low = em.toLowerCase();
  if ((c.members || []).some(m => (m.email || "").toLowerCase() === low)) {
    upsertSavedTeammate(low, nm);
    W.save();
    W.toast("That teammate is already in the team");
    return;
  }
  try {
    const r = await fb.shared.inviteEmail(c.sharedId, c.name, c.shareCode, low);
    const savedRec = upsertSavedTeammate(low, nm);
    if (savedRec && savedRec.name && Array.isArray(c.team) && !c.team.some(x => String(x || "").toLowerCase() === savedRec.name.toLowerCase())) {
      c.team.push(savedRec.name);
    }
    selTeammate = "";
    if ($("cinv_em")) $("cinv_em").value = "";
    if ($("cinv_nm")) $("cinv_nm").value = "";
    W.save();
    if (W.dc && W.drawComp) W.drawComp();
    W.toast(r && r.alreadySent ? "Invite already pending for " + low : "Invite sent to " + low);
  } catch (e) { W.toast((e && e.message) || "Couldn’t send invite"); }
};
A.cinvacc = async i => {
  if (!fb.shared) return;
  try {
    const r = await fb.shared.respondInvite(i, true);
    pendingInvites = pendingInvites.filter(x => x.id !== i);
    if (r && r.comp) {
      const c = applySharedComp(r.comp);
      W.save();
      if (c) W.openComp(c.id);
    }
    W.render();
    W.toast("Joined team competition");
  } catch (e) { W.toast((e && e.message) || "Couldn’t accept invite"); }
};
A.cinvdec = async i => {
  if (!fb.shared) return;
  try {
    await fb.shared.respondInvite(i, false);
    pendingInvites = pendingInvites.filter(x => x.id !== i);
    W.render();
    W.toast("Invite declined");
  } catch (e) { W.toast((e && e.message) || "Couldn’t decline invite"); }
};
A.ccodecopy = code => {
  try { navigator.clipboard.writeText(code).then(() => W.toast("Code copied: " + code), () => W.xSheet("Invite code", "Share this code with your teammates.", code)); }
  catch { W.xSheet("Invite code", "Share this code with your teammates.", code); }
};
A.cinvcopy = code => {
  const base = nat.isNative ? getPublicWebUrl() + "/" : location.origin + location.pathname;
  const link = base + "?invite=" + encodeURIComponent(code);
  try { navigator.clipboard.writeText(link).then(() => W.toast("Invite link copied"), () => W.xSheet("Invite link", "Send this link to your teammates.", link)); }
  catch { W.xSheet("Invite link", "Send this link to your teammates.", link); }
};
A.cleave = async i => {
  if (!fb.shared) return;
  const c = W.getC(i); if (!c || !c.sharedId) return;
  const sid = c.sharedId;
  deletedShared[sid] = { action: "leave", at: Date.now(), synced: false };
  saveDeletedShared();
  try {
    await fb.shared.leave(sid);
    deletedShared[sid].synced = true;
    saveDeletedShared();
    W.S.comps = W.S.comps.filter(x => x.id !== c.id);
    W.S.tasks = W.S.tasks.filter(t => t.cid !== c.id);
    delete sharedKnown[sid];
    W.save(); W.cdClose(); W.toast("Left team competition");
  } catch (e) {
    delete deletedShared[sid];
    saveDeletedShared();
    W.toast((e && e.message) || "Couldn’t leave team");
  }
};
A.cunshare = async i => {
  if (!fb.shared) return;
  const c = W.getC(i); if (!c || !c.sharedId) return;
  try {
    await fb.shared.unshare(c.sharedId);
    removeSharedMeta(c.sharedId);
    W.save(); W.toast("Stopped sharing");
  } catch (e) { W.toast((e && e.message) || "Couldn’t stop sharing"); }
};

/* ---------------- account management ---------------- */
A.chpwd = () => W.sheet('<h2>Change password</h2><div class="fld"><label>Current password</label><input id="cp_old" type="password" autocomplete="current-password"></div><div class="fld"><label>New password</label><input id="cp_new" type="password" autocomplete="new-password" placeholder="At least 6 characters"></div><div class="row"><button class="btn s f1" data-a="close">Cancel</button><button class="btn f1" data-a="chpwdok">Update</button></div>');
A.chpwdok = async () => {
  if (!fb.changePassword) return;
  const o = $("cp_old").value, n = $("cp_new").value;
  if (!o || !n) { W.toast("Fill in both fields"); return; }
  try { await fb.changePassword(o, n); W.close(); W.toast("Password updated"); }
  catch (e) { W.toast(authMessage(e)); }
};
A.delacc = () => W.sheet('<h2>Delete account?</h2><div class="mu" style="margin-bottom:12px">This permanently deletes your account and all synced cloud data. This cannot be undone.</div><div class="row"><button class="btn s f1" data-a="close">Cancel</button><button class="btn f1" data-a="delaccok">Delete permanently</button></div>');
A.delaccok = async () => {
  if (!fb.deleteAccount) return;
  W.close(); W.toast("Deleting account…");
  try {
    stopSharedSync();
    if (sync) { sync.forget(); sync.stop(); sync = null; W.SKH.sync = null; }
    await fb.deleteAccount();
    localStorage.removeItem("sk_uid");
    wipeLocal(true);
    W.toast("Account deleted");
  } catch (e) { W.toast(authMessage(e)); }
};
A.srvsave = async () => {
  const inp = $("srv_url"); if (!inp) return;
  setServerUrl(inp.value);
  if (fb.refreshHealth) await fb.refreshHealth();
  W.toast("Server address saved");
  W.render();
};
A.copycal = () => {
  if (!fb.calendarFeedUrl) return;
  const url = fb.calendarFeedUrl();
  if (!url) return;
  try { navigator.clipboard.writeText(url).then(() => W.toast("Calendar feed URL copied"), () => W.xSheet("Calendar feed URL", "Paste this link into Google Calendar (From URL) or Apple Calendar to subscribe.", url)); }
  catch { W.xSheet("Calendar feed URL", "Paste this link into Google Calendar (From URL) or Apple Calendar to subscribe.", url); }
};

/* ---------------- Share to TODO ---------------- */
const LINK_PREV_CACHE_KEY = "sk_lprev_v1";
function readLinkPrevCache() { try { return JSON.parse(localStorage.getItem(LINK_PREV_CACHE_KEY) || "{}") || {}; } catch { return {}; } }
function writeLinkPrevCache(map) {
  try {
    const keys = Object.keys(map);
    if (keys.length > 120) keys.sort((a, b) => (map[a].at || 0) - (map[b].at || 0)).slice(0, keys.length - 120).forEach(k => delete map[k]);
    localStorage.setItem(LINK_PREV_CACHE_KEY, JSON.stringify(map));
  } catch {}
}
async function fetchLinkPreviewMeta(rawUrl) {
  const u = String(rawUrl || "").trim();
  if (!/^https?:\/\//i.test(u)) return null;
  const cache = readLinkPrevCache();
  const hit = cache[u];
  if (hit && hit.at && Date.now() - hit.at < 7 * 864e5) return hit;
  let domain = "";
  try { domain = new URL(u).hostname.replace(/^www\./, ""); } catch { return null; }
  let title = domain, image = "";
  try {
    let meta = null;
    if (fb.extractUrl) {
      meta = await fb.extractUrl(u, W.td());
    } else {
      const base = nat.isNative ? getPublicWebUrl() : "";
      const r = await fetch(base + "/api/extract-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: u, today: W.td() })
      });
      if (r.ok) meta = await r.json();
    }
    if (meta && typeof meta === "object") {
      if (meta.name) title = String(meta.name).trim().slice(0, 120);
      if (meta.domain) domain = String(meta.domain).trim().replace(/^www\./, "");
      if (meta.image && /^https?:\/\//i.test(meta.image)) image = String(meta.image).trim();
    }
  } catch {}
  const prev = { url: u, title: title || domain, domain, image, at: Date.now() };
  cache[u] = prev;
  writeLinkPrevCache(cache);
  return prev;
}

async function extractUrlDetails(u) {
  let meta = null;
  if (fb.extractUrl) {
    try { meta = await fb.extractUrl(u, W.td()); } catch {}
  }
  const hasDates = meta && Array.isArray(meta.dates) && meta.dates.length > 0;
  const cfg = aiCfg();
  if ((!meta || !hasDates) && cfg.key) {
    try {
      const jsonStr = await extractFromUrl({ key: cfg.key, model: cfg.model, url: u });
      const raw = JSON.parse(jsonStr);
      const aiMeta = normalizeAiMeta(raw, u);
      if (aiMeta) {
        if (!meta) meta = aiMeta;
        else {
          meta = Object.assign({}, meta, {
            name: aiMeta.name || meta.name,
            organizer: aiMeta.organizer || meta.organizer,
            fee: aiMeta.fee || meta.fee,
            prize: aiMeta.prize || meta.prize,
            dates: (aiMeta.dates && aiMeta.dates.length) ? aiMeta.dates : meta.dates
          });
        }
      }
    } catch {}
  }
  if (!meta) throw new Error("Couldn’t read that URL.");
  return meta;
}

async function runAiFileExtract({ name, mimeType, base64 }) {
  const cfg = aiCfg();
  const today = W.td();
  if (cfg.key) {
    const raw = await extractFromFile({ key: cfg.key, model: cfg.model, name, mimeType, base64, today });
    return normalizeAiMeta(raw);
  }
  if (serverAiReady() && fb.aiExtractFile) {
    const raw = await fb.aiExtractFile({ model: cfg.model, name, mimeType, base64, today });
    return normalizeAiMeta(raw);
  }
  return null;
}

async function extractFileDetails(fileObj) {
  const name = fileObj.name || "shared-file";
  const mime = String(fileObj.type || "").toLowerCase();
  const buf = fileObj.buffer || (typeof fileObj.arrayBuffer === "function" ? await fileObj.arrayBuffer() : null);
  if (!buf) return { kind: "review", name, needAiHint: false };

  let decodedText = "";
  if (isTextLikeFile(name, mime) || isIcsFile(name, mime, "")) {
    try { decodedText = decodeUtf8(buf); } catch {}
    if (isIcsFile(name, mime, decodedText)) {
      const events = parseIcsEvents(decodedText);
      if (events.length) return { kind: "ics", events };
    }
    if (/\.html?$/i.test(name) || mime.includes("text/html")) {
      decodedText = decodedText.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    }
    return { kind: "text", text: decodedText.slice(0, 12000), name };
  }

  const isImg = mime.startsWith("image/") || /\.(png|jpe?g|webp|gif)$/i.test(name);
  if (isImg) {
    const prep = await prepareImageForUpload(buf, mime || "image/png");
    if (aiReady()) {
      try {
        const meta = await runAiFileExtract({ name, mimeType: prep.mimeType, base64: prep.base64 });
        if (meta) return { kind: "meta", meta, previewUrl: prep.previewUrl };
      } catch {}
    }
    const qrUrl = await detectQrUrlFromImage(buf, mime || "image/png");
    if (qrUrl) {
      try {
        const meta = await extractUrlDetails(qrUrl);
        return { kind: "meta", meta, previewUrl: prep.previewUrl };
      } catch {
        return { kind: "review", name, previewUrl: prep.previewUrl, link: qrUrl, needAiHint: !aiReady() };
      }
    }
    return { kind: "review", name, previewUrl: prep.previewUrl, needAiHint: !aiReady() };
  }

  const isPdf = mime === "application/pdf" || /\.pdf$/i.test(name);
  if (isPdf) {
    if (aiReady()) {
      try {
        const meta = await runAiFileExtract({ name, mimeType: "application/pdf", base64: bytesToBase64(buf) });
        if (meta) return { kind: "meta", meta };
      } catch {}
    }
    const fbPdf = extractPdfFallbackText(buf);
    if (fbPdf.urls.length && W.findDates(fbPdf.text).length === 0) {
      try {
        const meta = await extractUrlDetails(fbPdf.urls[0]);
        return { kind: "meta", meta };
      } catch {}
    }
    if (fbPdf.text.trim() || fbPdf.urls.length) {
      return { kind: "text", text: [fbPdf.text, fbPdf.urls[0]].filter(Boolean).join("\n"), name };
    }
    return { kind: "review", name, needAiHint: !aiReady() };
  }

  return { kind: "review", name, needAiHint: false };
}

function openShareReviewSheet(opts) {
  shareReviewState = opts || {};
  const previewHtml = opts.previewUrl
    ? '<div style="margin:6px 0 10px;text-align:center"><img src="' + W.esc(opts.previewUrl) + '" alt="Shared poster preview" style="max-width:100%;max-height:190px;border-radius:10px;border:1.5px solid var(--ink)"></div>'
    : "";
  const hintHtml = opts.needAiHint
    ? '<div class="sg" style="margin-bottom:10px">Tip: Add a free Gemini API key in <b>You → AI</b> to read posters and PDFs automatically.</div>'
    : "";
  const kd = opts.kind || "competition";
  W.sheet(
    '<h2>Shared to TODO</h2>' +
    previewHtml + hintHtml +
    '<div class="fld"><label for="sh_kd">Save as</label><select id="sh_kd"><option value="competition"' + (kd === "competition" ? " selected" : "") + '>Competition / Hackathon</option><option value="event"' + (kd === "event" ? " selected" : "") + '>Event / Session</option><option value="task"' + (kd === "task" ? " selected" : "") + '>Task</option><option value="note"' + (kd === "note" ? " selected" : "") + '>Note</option></select></div>' +
    '<div class="fld"><label for="sh_nm">Title</label><input id="sh_nm" value="' + W.esc(opts.name || "") + '" placeholder="Event, hackathon, or task name"></div>' +
    '<div class="grid2"><div class="fld"><label for="sh_dt">Date</label><input id="sh_dt" type="date" value="' + W.esc(opts.date || W.plus(7)) + '"></div><div class="fld"><label for="sh_tm">Time (optional)</label><input id="sh_tm" type="time" value="' + W.esc(opts.time || "") + '"></div></div>' +
    '<div class="fld"><label for="sh_lk">Link (optional)</label><input id="sh_lk" value="' + W.esc(opts.link || "") + '" placeholder="https://"></div>' +
    '<div class="fld"><label for="sh_ds">Details / notes</label><textarea id="sh_ds" rows="3" placeholder="Any extracted text or details…">' + W.esc(opts.description || "") + '</textarea></div>' +
    '<div class="row" style="margin-top:12px"><button type="button" class="btn s" data-a="close">Cancel</button><button type="button" class="btn f1" data-a="shsave">Save to TODO</button></div>'
  );
  setTimeout(() => { if ($("sh_nm")) $("sh_nm").focus(); }, 40);
}

A.shsave = () => {
  const kind = ($("sh_kd") && $("sh_kd").value) || "competition";
  const name = ($("sh_nm") && $("sh_nm").value.trim()) || "Shared item";
  const date = ($("sh_dt") && $("sh_dt").value) || W.td();
  const time = ($("sh_tm") && $("sh_tm").value) || "";
  const link = ($("sh_lk") && $("sh_lk").value.trim()) || "";
  const desc = ($("sh_ds") && $("sh_ds").value.trim()) || "";
  if (kind === "task") {
    W.newTask({ t: name, date, time, link, notes: desc });
    W.save(); W.close(); W.tab = "today"; W.render(1);
    W.toast("Saved task: " + name);
  } else if (kind === "note") {
    const n = W.mkNote([desc, link].filter(Boolean).join("\n\n"));
    n.title = name;
    W.save(); W.close(); W.tab = "notes"; W.openNote(n.id);
    W.toast("Saved note: " + name);
  } else {
    const c = W.newComp({ name, kind: kind === "event" ? "event" : "competition", time, link, desc, status: "Interested" });
    W.addMs(c, kind === "event" ? "Event" : "Submission", date);
    W.save(); W.close(); W.tab = "comps"; W.openComp(c.id);
    W.toast("Saved to Dates: " + name);
  }
  shareReviewState = null;
};

/* ---------------- Schedule photo & Excel import ---------------- */
async function runAiScheduleExtract({ name, mimeType, base64, extraText }) {
  const cfg = aiCfg();
  const today = W.td();
  if (cfg.key) {
    const raw = await extractScheduleFromFile({ key: cfg.key, model: cfg.model, name, mimeType, base64, today, extraText });
    return normalizeScheduleResult(raw, today);
  }
  if (serverAiReady() && fb.aiExtractSchedule) {
    const raw = await fb.aiExtractSchedule({ model: cfg.model, name, mimeType, base64, today, extraText });
    return normalizeScheduleResult(raw, today);
  }
  return null;
}

function isExistingDuplicateTask(item) {
  if (!W.S || !Array.isArray(W.S.tasks) || !item) return false;
  const wantTitle = String(item.title || "").trim().toLowerCase();
  if (!wantTitle) return false;
  return W.S.tasks.some(t => !t.rep && !t.done && t.date === item.date && String(t.t || "").trim().toLowerCase() === wantTitle);
}

function remAtForScheduleItem(item, defTime, leadMin) {
  const tm = item.time || defTime || "09:00";
  const parts = String(tm).split(":");
  const dObj = W.dt(item.date || W.td());
  dObj.setHours(Math.max(0, Math.min(23, +parts[0] || 0)), Math.max(0, Math.min(59, +parts[1] || 0)), 0, 0);
  const subMs = item.time ? Math.max(0, Number(leadMin) || 0) * 60000 : 0;
  return dObj.getTime() - subMs;
}

function parseFreeformScheduleLines(text, today) {
  const lines = String(text || "").split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const out = [];
  let lastDate = today || W.td();
  for (const rawLine of lines) {
    const line = rawLine.replace(/^[-•*▪▫]\s*/, "").replace(/^\d+[.)]\s+/, "").trim();
    if (!line) continue;
    const fds = W.findDates ? W.findDates(line) : [];
    const strippedDate = fds.length ? line.replace(fds[0].x, "").replace(/[:–—-]+$/, "").trim() : "";
    if (fds.length && !strippedDate) { lastDate = fds[0].s; continue; }
    const p = W.nlParse ? W.nlParse(line) : { t: line, date: lastDate, time: "", dur: 0, prio: 0 };
    const hasExplicitDate = fds.length > 0 || /\b(today|tonight|tomorrow|tmrw|tmr|in\s+\d+\s+days?|next\s+week|sun|mon|tue|wed|thu|fri|sat)\b/i.test(line);
    const d = hasExplicitDate ? p.date : lastDate;
    if (hasExplicitDate) lastDate = d;
    if (!p.t) continue;
    out.push({ title: p.t.slice(0, 140), date: d, time: p.time || "", dur: p.dur || 0, prio: p.prio || 0, notes: "", done: false });
  }
  return { title: "", tasks: out };
}

async function parseScheduleFileObj(fileObj, extraText) {
  const name = fileObj.name || "schedule";
  const baseTitle = name.replace(/\.[a-z0-9]{1,6}$/i, "").replace(/[-_]+/g, " ").trim();
  const mime = String(fileObj.type || "").toLowerCase();
  const buf = fileObj.buffer || (typeof fileObj.arrayBuffer === "function" ? await fileObj.arrayBuffer() : null);
  if (!buf) return { title: baseTitle, tasks: [], previewUrl: "" };
  const today = W.td();

  if (isXlsxFile(name, mime)) {
    const rows = await parseXlsxRows(buf);
    const parsed = parseScheduleRows(rows, { today, title: baseTitle });
    return { title: parsed.title || baseTitle, tasks: parsed.tasks, previewUrl: "" };
  }

  if (isSpreadsheetFile(name, mime)) {
    const rows = parseDelimitedRows(decodeUtf8(buf));
    const parsed = parseScheduleRows(rows, { today, title: baseTitle });
    return { title: parsed.title || baseTitle, tasks: parsed.tasks, previewUrl: "" };
  }

  const isImg = mime.startsWith("image/") || /\.(png|jpe?g|webp|gif|heic)$/i.test(name);
  if (isImg) {
    const prep = await prepareImageForUpload(buf, mime || "image/png", 2048);
    if (!aiReady()) return { title: baseTitle, tasks: [], previewUrl: prep.previewUrl, needAi: true };
    const parsed = await runAiScheduleExtract({ name, mimeType: prep.mimeType, base64: prep.base64, extraText });
    return { title: (parsed && parsed.title) || baseTitle, tasks: (parsed && parsed.tasks) || [], previewUrl: prep.previewUrl };
  }

  const isPdf = mime === "application/pdf" || /\.pdf$/i.test(name);
  if (isPdf) {
    if (aiReady()) {
      const parsed = await runAiScheduleExtract({ name, mimeType: "application/pdf", base64: bytesToBase64(buf), extraText });
      if (parsed && parsed.tasks.length) return { title: parsed.title || baseTitle, tasks: parsed.tasks, previewUrl: "" };
    }
    const fbPdf = extractPdfFallbackText(buf);
    if (fbPdf.text.trim()) {
      const parsed = parseFreeformScheduleLines(fbPdf.text, today);
      if (parsed.tasks.length) return { title: baseTitle, tasks: parsed.tasks, previewUrl: "" };
    }
    return { title: baseTitle, tasks: [], previewUrl: "", needAi: !aiReady() };
  }

  if (isTextLikeFile(name, mime)) {
    const txt = decodeUtf8(buf);
    const parsed = await parsePastedScheduleText(txt);
    return { title: parsed.title || baseTitle, tasks: parsed.tasks, previewUrl: "" };
  }

  return { title: baseTitle, tasks: [], previewUrl: "" };
}

async function parsePastedScheduleText(rawText) {
  const txt = String(rawText || "").trim();
  const today = W.td();
  if (!txt) return { title: "", tasks: [] };
  const hasTable = /[\t;]|,.*,/.test(txt);
  if (hasTable) {
    const rows = parseDelimitedRows(txt);
    const r = parseScheduleRows(rows, { today });
    if (r.tasks.length) return r;
  }
  const ff = parseFreeformScheduleLines(txt, today);
  if (ff.tasks.length) return ff;
  if (aiReady()) {
    const r = await runAiScheduleExtract({ name: "pasted-schedule.txt", mimeType: "", base64: "", extraText: txt });
    if (r && r.tasks.length) return r;
  }
  return { title: "", tasks: [] };
}

function scheduleKeyBlockHtml() {
  if (aiReady()) {
    return '<div class="chip g" style="margin-bottom:8px">AI vision ready for handwritten &amp; screenshot photos</div>';
  }
  return '<div class="sg" style="margin-bottom:10px">' +
    '<b>Excel (.xlsx), CSV, TSV &amp; pasted tables work instantly with no key.</b><br>' +
    'To scan handwritten notes or Excel screenshots, add a free Gemini API key once (syncs across your signed-in devices):' +
    '<div class="row" style="margin-top:8px"><input id="sch_key" type="password" placeholder="AIza…" autocomplete="off"><button type="button" class="btn s" data-a="schkeysave">Save</button></div>' +
  '</div>';
}

A.schimp = () => {
  W.sheet(
    '<h2>Scan schedule</h2>' +
    '<div class="mu" style="margin-bottom:8px">Upload handwritten diary/whiteboard photos, Excel/Sheets screenshots, or <code>.xlsx</code> / <code>.csv</code> / <code>.tsv</code> files. I’ll extract every task and date for you to review and schedule with reminders.</div>' +
    '<div id="sch_kbox">' + scheduleKeyBlockHtml() + '</div>' +
    '<div class="fld"><label for="sch_f">Schedule photo(s), Excel (.xlsx), CSV, or PDF</label><input id="sch_f" type="file" multiple accept="image/*,.xlsx,.csv,.tsv,.pdf,.txt,.md,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/pdf,text/*"></div>' +
    '<div class="fld"><label for="sch_tx">Or paste Excel rows / schedule notes (optional context)</label><textarea id="sch_tx" rows="4" placeholder="Date&#9;Time&#9;Task&#9;Priority\n25 Dec&#9;10:00&#9;Submit lab report&#9;High\n26 Dec&#9;14:00-15:30&#9;Study DBMS&#9;Med"></textarea></div>' +
    '<div class="row" style="margin-top:12px"><button type="button" class="btn s" data-a="close">Cancel</button><button type="button" class="btn f1" data-a="schgo">Scan &amp; preview</button></div>'
  );
};

A.schkeysave = () => {
  const inp = $("sch_key");
  const key = inp ? inp.value.trim() : "";
  if (!key) { W.toast("Paste your Gemini API key first"); return; }
  const c = aiCfg();
  c.key = key;
  aiSave(c);
  if ($("sch_kbox")) $("sch_kbox").innerHTML = scheduleKeyBlockHtml();
  W.toast("Gemini key saved — tap Scan & preview");
};

A.schgo = async () => {
  const fEl = $("sch_f");
  const txEl = $("sch_tx");
  const files = fEl && fEl.files ? Array.from(fEl.files) : [];
  const extraText = txEl ? txEl.value.trim() : "";
  if (!files.length && !extraText) {
    W.toast("Choose a photo/file or paste your schedule first");
    return;
  }
  const hasVisual = files.some(f => !isSpreadsheetFile(f.name || "", f.type || "") && !isTextLikeFile(f.name || "", f.type || ""));
  if (hasVisual && !aiReady()) {
    W.toast("Add a free Gemini API key above to read schedule photos");
    if ($("sch_key")) $("sch_key").focus();
    return;
  }
  const btn = document.querySelector('#sh [data-a="schgo"]');
  if (btn) { btn.disabled = true; btn.textContent = "Reading…"; }
  try {
    const tasks = [];
    const previews = [];
    let title = "";
    let sawVisual = false;
    for (const f of files.slice(0, 6)) {
      const isSp = isSpreadsheetFile(f.name || "", f.type || "");
      const isTx = isTextLikeFile(f.name || "", f.type || "");
      if (!isSp && !isTx) sawVisual = true;
      const r = await parseScheduleFileObj(f, sawVisual ? extraText : "");
      if (r.needAi) {
        W.toast("Add a free Gemini API key in You → AI to read photos/PDFs");
        return;
      }
      if (!title && r.title) title = r.title;
      if (r.previewUrl) previews.push(r.previewUrl);
      if (Array.isArray(r.tasks)) tasks.push(...r.tasks);
    }
    if (!files.length || (!sawVisual && extraText)) {
      const r2 = await parsePastedScheduleText(extraText);
      if (!title && r2.title) title = r2.title;
      if (Array.isArray(r2.tasks)) tasks.push(...r2.tasks);
    }
    if (!tasks.length) {
      W.toast("No dated tasks found. Try a clearer photo or include dates.");
      return;
    }
    openScheduleReviewSheet({ title, tasks, previews });
  } catch (e) {
    W.toast((e && e.message) || "Couldn’t read that schedule.");
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = "Scan & preview"; }
  }
};

function scheduleReviewSummary() {
  if (!scheduleReviewState) return { selCount: 0, dayCount: 0 };
  const picked = scheduleReviewState.tasks.filter(t => t.sel && String(t.title || "").trim());
  const daysSet = new Set(picked.map(t => t.date).filter(Boolean));
  return { selCount: picked.length, dayCount: daysSet.size };
}

function updateScheduleReviewHeader() {
  const { selCount, dayCount } = scheduleReviewSummary();
  const sumEl = $("sch_sum");
  if (sumEl) sumEl.textContent = selCount + " selected of " + (scheduleReviewState ? scheduleReviewState.tasks.length : 0) + (dayCount ? " across " + dayCount + " day" + (dayCount === 1 ? "" : "s") : "");
  const btn = $("sch_save_btn");
  if (btn) {
    btn.disabled = selCount === 0;
    btn.textContent = selCount ? "Add " + selCount + " task" + (selCount === 1 ? "" : "s") + (scheduleReviewState && scheduleReviewState.notif ? " & notify" : "") : "Select tasks to add";
  }
}

function openScheduleReviewSheet(opts) {
  const defTime = (W.S && W.S.set && W.S.set.rem) || "09:00";
  const incoming = Array.isArray(opts.tasks) ? opts.tasks : [];
  const tasks = incoming.map(it => {
    const clean = {
      title: String(it.title || "").trim(),
      date: it.date || W.td(),
      time: it.time || "",
      dur: Math.max(0, parseInt(it.dur, 10) || 0),
      prio: Math.max(0, Math.min(2, parseInt(it.prio, 10) || 0)),
      notes: String(it.notes || "").trim(),
      done: !!it.done
    };
    const dup = isExistingDuplicateTask(clean);
    return Object.assign(clean, { dup, sel: !clean.done && !dup });
  }).sort((a, b) => (a.date > b.date ? 1 : a.date < b.date ? -1 : ((b.prio - a.prio) || (a.time || "99").localeCompare(b.time || "99"))));
  scheduleReviewState = {
    title: String(opts.title || "").trim(),
    tasks,
    previews: Array.isArray(opts.previews) ? opts.previews : [],
    notif: true,
    alarm: false,
    defTime,
    lead: 10
  };
  renderScheduleReviewSheet(true);
}

function renderScheduleReviewSheet(initial) {
  const st = scheduleReviewState;
  if (!st) return;
  const shBody = document.querySelector("#sh > div");
  const prevScroll = (!initial && shBody) ? shBody.scrollTop : 0;
  const { selCount, dayCount } = scheduleReviewSummary();
  const prevHtml = st.previews.length
    ? '<div class="sch-prev">' + st.previews.map((u, i) => '<img src="' + W.esc(u) + '" alt="Schedule page ' + (i + 1) + '">').join("") + '</div>'
    : "";
  const notifHint = (!nat.isNative && typeof Notification !== "undefined" && Notification.permission === "default")
    ? '<div style="margin:6px 0"><button type="button" class="chip g" data-a="gnotif">Allow browser popup alerts</button></div>'
    : "";
  const rowsHtml = st.tasks.map((t, idx) => (
    '<div class="sch-row' + (t.sel ? "" : " off") + '">' +
      '<div class="row" style="gap:8px;align-items:center">' +
        '<input type="checkbox" data-a="schtog" data-i="' + idx + '"' + (t.sel ? " checked" : "") + ' style="width:18px;height:18px;flex:none;accent-color:var(--vm)">' +
        '<input class="f1" data-schf="title" data-schidx="' + idx + '" value="' + W.esc(t.title) + '" placeholder="Task title">' +
        '<button type="button" class="ib" data-a="schdel" data-i="' + idx + '" aria-label="Remove row">✕</button>' +
      '</div>' +
      (t.dup || t.done ? '<div style="margin:4px 0 0 26px">' + (t.dup ? '<span class="chip w">already scheduled</span> ' : "") + (t.done ? '<span class="chip">marked done</span>' : "") + '</div>' : "") +
      '<div class="sch-meta">' +
        '<input type="date" data-schf="date" data-schidx="' + idx + '" value="' + W.esc(t.date) + '">' +
        '<input type="time" data-schf="time" data-schidx="' + idx + '" value="' + W.esc(t.time) + '">' +
        '<input class="sch-dur" type="number" min="0" step="5" data-schf="dur" data-schidx="' + idx + '" value="' + (t.dur || "") + '" placeholder="min">' +
      '</div>' +
      '<div class="row sp" style="margin-top:7px;flex-wrap:wrap;gap:6px">' +
        '<div class="sch-pr">' +
          [[0, "Normal"], [1, "Med"], [2, "★ High"]].map(p => '<button type="button" class="' + (t.prio === p[0] ? "on " : "") + 'v' + p[0] + '" data-a="schpri" data-i="' + idx + '|' + p[0] + '">' + p[1] + '</button>').join("") +
        '</div>' +
        (t.notes ? '<span class="mu" style="font-size:11.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:180px" title="' + W.esc(t.notes) + '">' + W.esc(t.notes) + '</span>' : "") +
      '</div>' +
    '</div>'
  )).join("");

  const html =
    '<h2>Review schedule' + (st.title ? ' · <em>' + W.esc(st.title.slice(0, 26)) + '</em>' : "") + '</h2>' +
    '<div id="sch_sum" class="mu" style="margin-bottom:6px">' + selCount + ' selected of ' + st.tasks.length + (dayCount ? ' across ' + dayCount + ' day' + (dayCount === 1 ? "" : "s") : "") + '</div>' +
    prevHtml +
    '<div class="gn2" style="margin:6px 0 8px;padding:10px 12px">' +
      '<label class="sw" style="margin:0"><input id="sch_notif" type="checkbox"' + (st.notif ? " checked" : "") + '> Notify me for scheduled tasks</label>' +
      '<label class="sw" style="margin:4px 0 0"><input id="sch_alarm" type="checkbox"' + (st.alarm ? " checked" : "") + '> Ring like alarm (off = silent notification)</label>' +
      notifHint +
      '<div class="grid2" style="margin-top:8px">' +
        '<div class="fld" style="margin:0"><label for="sch_def_tm">Untimed alert at</label><input id="sch_def_tm" type="time" value="' + W.esc(st.defTime) + '"></div>' +
        '<div class="fld" style="margin:0"><label for="sch_lead">Timed task alert</label><select id="sch_lead">' +
          [[0, "At start time"], [10, "10 min before"], [15, "15 min before"], [30, "30 min before"]].map(o => '<option value="' + o[0] + '"' + (st.lead === o[0] ? " selected" : "") + '>' + o[1] + '</option>').join("") +
        '</select></div>' +
      '</div>' +
    '</div>' +
    '<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:6px">' +
      '<button type="button" class="chip" data-a="schall" data-i="1" style="margin:0">Select all</button>' +
      '<button type="button" class="chip" data-a="schall" data-i="0" style="margin:0">None</button>' +
      '<button type="button" class="chip g" data-a="schadd" style="margin:0">+ Add missing task</button>' +
    '</div>' +
    '<div id="sch_list">' + rowsHtml + '</div>' +
    '<div class="row" style="margin-top:12px;position:sticky;bottom:0;background:var(--pp);padding-top:8px">' +
      '<button type="button" class="btn s" data-a="close">Cancel</button>' +
      '<button id="sch_save_btn" type="button" class="btn f1" data-a="schsave"' + (selCount === 0 ? " disabled" : "") + '>' + (selCount ? "Add " + selCount + " task" + (selCount === 1 ? "" : "s") + (st.notif ? " & notify" : "") : "Select tasks to add") + '</button>' +
    '</div>';
  if (initial) W.sheet(html); else W.fill(html);
  const bodyAfter = document.querySelector("#sh > div");
  if (!initial && bodyAfter) bodyAfter.scrollTop = prevScroll;
}

A.schtog = (i, b) => {
  if (!scheduleReviewState) return;
  const idx = +i, it = scheduleReviewState.tasks[idx];
  if (!it) return;
  it.sel = b ? !!b.checked : !it.sel;
  const row = b && b.closest(".sch-row");
  if (row) row.classList.toggle("off", !it.sel);
  updateScheduleReviewHeader();
};
A.schall = i => {
  if (!scheduleReviewState) return;
  const on = i === "1";
  scheduleReviewState.tasks.forEach(t => { t.sel = on; });
  renderScheduleReviewSheet(false);
};
A.schdel = i => {
  if (!scheduleReviewState) return;
  scheduleReviewState.tasks.splice(+i, 1);
  renderScheduleReviewSheet(false);
};
A.schadd = () => {
  if (!scheduleReviewState) return;
  const last = scheduleReviewState.tasks[scheduleReviewState.tasks.length - 1];
  scheduleReviewState.tasks.push({ title: "", date: (last && last.date) || W.td(), time: "", dur: 0, prio: 0, notes: "", done: false, dup: false, sel: true });
  renderScheduleReviewSheet(false);
  const inputs = document.querySelectorAll('#sch_list input[data-schf="title"]');
  const lastIn = inputs[inputs.length - 1];
  if (lastIn && lastIn.focus) lastIn.focus();
};
A.schpri = i => {
  if (!scheduleReviewState) return;
  const [idxS, prS] = String(i || "").split("|");
  const idx = +idxS, it = scheduleReviewState.tasks[idx];
  if (!it) return;
  it.prio = Math.max(0, Math.min(2, parseInt(prS, 10) || 0));
  renderScheduleReviewSheet(false);
};
A.schsave = () => {
  const st = scheduleReviewState;
  if (!st) return;
  const picked = st.tasks.filter(t => t.sel && String(t.title || "").trim());
  if (!picked.length) { W.toast("Select at least one task with a title"); return; }
  W.snap();
  const now = Date.now();
  let earliest = "";
  picked.forEach(it => {
    const d = it.date || W.td();
    if (!earliest || d < earliest) earliest = d;
    const remAt = st.notif ? remAtForScheduleItem(it, st.defTime, st.lead) : 0;
    W.newTask({
      t: String(it.title).trim(),
      date: d,
      time: it.time || "",
      dur: Math.max(0, parseInt(it.dur, 10) || 0),
      prio: Math.max(0, Math.min(2, parseInt(it.prio, 10) || 0)),
      notes: String(it.notes || "").trim(),
      rem: st.notif ? 1 : 0,
      remAt,
      alarm: st.notif && st.alarm ? 1 : 0,
      nf: st.notif && remAt > now - 30000 ? 0 : 1
    });
  });
  scheduleReviewState = null;
  if (W.A && W.A.sday && earliest) W.A.sday(earliest);
  W.save();
  W.close();
  W.tab = "today";
  W.render(1);
  W.toast("Scheduled " + picked.length + " task" + (picked.length === 1 ? "" : "s") + (st.notif ? " with reminders" : ""), 1);
};

async function handleIncomingShare(payload) {
  if (!payload || !W.S) return;
  const title = String(payload.title || "").trim();
  const text = String(payload.text || "").trim();
  const rawUrl = String(payload.url || "").trim();
  const files = Array.isArray(payload.files) ? payload.files : [];
  const combinedHead = [title, text].filter(Boolean).join("\n");
  const u = rawUrl || (combinedHead.match(/https?:\/\/[^\s)]+/) || [""])[0];

  if (files.length) {
    const f0 = files[0];
    if (isSpreadsheetFile(f0.name || "", f0.type || "")) {
      W.toast("Reading schedule spreadsheet…");
      try {
        const res = await parseScheduleFileObj(f0, text);
        if (res.tasks.length) {
          openScheduleReviewSheet({ title: res.title, tasks: res.tasks, previews: [] });
          W.toast("Found " + res.tasks.length + " task" + (res.tasks.length === 1 ? "" : "s") + " — review & schedule");
          return;
        }
        W.toast("No dated tasks found in that spreadsheet.");
        A.schimp();
        return;
      } catch (e) {
        W.toast((e && e.message) || "Couldn’t read that spreadsheet.");
        return;
      }
    }
    W.toast("Reading shared file…");
    const res = await extractFileDetails(files[0]);
    if (res.kind === "ics") {
      let firstComp = null;
      let count = 0;
      for (const ev of res.events.slice(0, 5)) {
        const r = W.compFromMeta(ev, ev.link || u);
        if (!firstComp) firstComp = r.c;
        count++;
      }
      W.close();
      if (firstComp) { W.tab = "comps"; W.openComp(firstComp.id); }
      W.toast("Imported " + count + " event" + (count === 1 ? "" : "s") + " from calendar");
      return;
    }
    if (res.kind === "meta") {
      const m = res.meta;
      if (m.type === "task") {
        const dt = (m.dates[0] && m.dates[0].date) || W.td();
        W.newTask({ t: m.name, date: dt, time: m.time || "", link: m.link || u || "", notes: m.description || "" });
        W.save(); W.close(); W.tab = "today"; W.render(1);
        W.toast("Added task: " + m.name);
        return;
      }
      const r = W.compFromMeta(m, m.link || u);
      W.close(); W.tab = "comps"; W.openComp(r.c.id);
      W.toast(r.found ? "Extracted “" + r.c.name + "” (" + r.found + " date" + (r.found === 1 ? "" : "s") + ")" : "Extracted “" + r.c.name + "”");
      return;
    }
    if (res.kind === "text") {
      const mergedText = [title, text, res.text, rawUrl].filter(Boolean).join("\n");
      const textUrl = u || (mergedText.match(/https?:\/\/[^\s)]+/) || [""])[0];
      if (textUrl && W.findDates(mergedText).length === 0) {
        try {
          const meta = await extractUrlDetails(textUrl);
          const r = W.compFromMeta(meta, textUrl);
          W.close(); W.tab = "comps"; W.openComp(r.c.id);
          W.toast("Fetched “" + r.c.name + "”");
          return;
        } catch {}
      }
      const r = W.importText(mergedText);
      W.close(); W.tab = "comps"; W.openComp(r.c.id);
      W.toast(r.found ? "Found " + r.found + " date" + (r.found === 1 ? "" : "s") : "Imported “" + r.c.name + "”");
      return;
    }
    const cleanBaseName = String(res.name || "").replace(/\.[a-z0-9]{1,5}$/i, "").replace(/[-_]+/g, " ").trim();
    const nl = combinedHead ? W.nlParse(combinedHead) : null;
    openShareReviewSheet({
      kind: "competition",
      name: (nl && nl.t) || title || cleanBaseName,
      date: (nl && nl.date) || W.plus(7),
      time: (nl && nl.time) || "",
      link: res.link || u || "",
      description: text,
      previewUrl: res.previewUrl || "",
      needAiHint: !!res.needAiHint
    });
    return;
  }

  if (u) {
    W.toast("Fetching details from link…");
    try {
      const meta = await extractUrlDetails(u);
      if ((!meta.name || /^[^. ]+\.[a-z]{2,}$/i.test(meta.name)) && title) meta.name = title.slice(0, 120);
      const r = W.compFromMeta(meta, u);
      W.close(); W.tab = "comps"; W.openComp(r.c.id);
      W.toast(r.found ? "Fetched “" + r.c.name + "” (" + r.found + " date" + (r.found === 1 ? "" : "s") + ")" : "Saved “" + r.c.name + "”");
      return;
    } catch {
      const r = W.importText([title, text, u].filter(Boolean).join("\n"));
      W.close(); W.tab = "comps"; W.openComp(r.c.id);
      W.toast("Saved “" + r.c.name + "”");
      return;
    }
  }

  if (combinedHead) {
    const looksComp = W.findDates(combinedHead).length > 0 || /hackathon|competition|contest|registrat|submission|workshop|conference|olympiad|deadline/i.test(combinedHead);
    if (looksComp) {
      const r = W.importText(combinedHead);
      W.close(); W.tab = "comps"; W.openComp(r.c.id);
      W.toast(r.found ? "Found " + r.found + " date" + (r.found === 1 ? "" : "s") : "Saved “" + r.c.name + "”");
      return;
    }
    const nl = W.nlParse(combinedHead);
    openShareReviewSheet({
      kind: "task",
      name: nl.t || title || combinedHead.slice(0, 80),
      date: nl.date || W.td(),
      time: nl.time || "",
      link: nl.link || "",
      description: combinedHead.length > 80 ? combinedHead : ""
    });
  }
}

function drainPendingShare() {
  if (!pendingSharePayload) return;
  if ($("lk") && $("lk").classList.contains("o")) return;
  if (fb.configured && !user && mode !== "guest") return;
  const p = pendingSharePayload;
  pendingSharePayload = null;
  handleIncomingShare(p).catch(() => {});
}

async function checkSharedInbox() {
  const p = await readPendingShare();
  if (!p) return;
  pendingSharePayload = p;
  if (!fb.configured || user || mode === "guest") drainPendingShare();
  else if (authReady) showGate();
}

/* ---------------- AI assistant ---------------- */
const serverAiReady = () => !!(fb.mode === "server" && fb.healthInfo && fb.healthInfo.aiServerConfigured && user);
const aiReady = () => !!aiCfg().key || serverAiReady();
const aiStatusLabel = () => {
  const c = aiCfg();
  if (c.key) return "Gemini · " + (c.model || DEFAULT_MODEL);
  if (serverAiReady()) return "Gemini · Server";
  return "";
};

async function ai(q) {
  const cfg = aiCfg(), urls = q.match(/https?:\/\/[^\s)]+/g); let userMsg = q;
  if (urls) {
    try {
      let info;
      if (fb.extractUrl) {
        const meta = await fb.extractUrl(urls[0]);
        info = JSON.stringify({ name: meta.name, organizer: meta.organizer, status_hint: meta.status_hint, fee: meta.fee, prize: meta.prize, dates: meta.dates });
      } else {
        info = await extractFromUrl({ key: cfg.key, model: cfg.model, url: urls[0] });
      }
      userMsg += "\n\n[Details read from " + urls[0] + "]\n" + info;
    } catch (e) {
      userMsg += "\n\n[I couldn’t open that link automatically: " + e.message + "]";
    }
  }
  const prior = W.S.chat.slice(0, -1).filter(m => m && m.x && !m.err).slice(-14).map(m => ({ role: m.r === "u" ? "user" : "model", text: m.x }));
  const res = cfg.key
    ? await askGemini({ key: cfg.key, model: cfg.model, context: W.aiContext(), history: prior, user: userMsg, tools: W.AI_TOOLS })
    : await fb.aiChat({ model: cfg.model, context: W.aiContext(), history: prior, user: userMsg, tools: W.AI_TOOLS });
  W.chatPush("a", res.text || (res.calls.length ? "Here’s what I’d do — tap Apply to confirm:" : "Got it."));
  if (res.calls.length) { const m = W.S.chat[W.S.chat.length - 1]; m.calls = res.calls; m.done = 0; }
}
function cards(m, mi) {
  if (m.done) return '<div class="lb" style="margin:-6px 0 6px 15px">' + (m.done == 1 ? "Applied" : "Skipped") + '</div>';
  const d = m.calls.map(W.aiDescribe), any = d.some(x => x.ok);
  return '<div class="aic">' + d.map(x => '<div class="' + (x.ok ? "" : "mu") + '">' + (x.ok ? "→ " : "✗ ") + W.esc(x.text) + '</div>').join("") + '<div class="row" style="margin-top:8px"><button class="btn" data-a="aiok" data-i="' + mi + '"' + (any ? "" : " disabled") + '>Apply</button><button class="btn s" data-a="aino" data-i="' + mi + '">Skip</button></div></div>';
}
A.aiok = i => { const m = W.S.chat[+i]; if (!m || !m.calls || m.done) return; const res = m.calls.map(c => W.aiExec(c)); m.done = 1; W.chatPush("a", res.join("\n")); W.save(); W.render(); };
A.aino = i => { const m = W.S.chat[+i]; if (!m || m.done) return; m.done = 2; W.save(); W.render(); };
A.aitest = async () => {
  const c = aiCfg();
  if (!c.key) {
    if (serverAiReady() && fb.aiTest) {
      W.toast("Testing server AI…");
      try { await fb.aiTest(c.model); W.toast("Server Gemini is connected"); } catch (e) { W.toast(e.message); }
      return;
    }
    W.toast("Paste your Gemini API key first"); return;
  }
  W.toast("Testing…"); try { await testKey({ key: c.key, model: c.model }); W.toast("Gemini is connected"); } catch (e) { W.toast(e.message); }
};

/* ---------------- panels in the You tab ---------------- */
function serverCfgHtml() {
  if (fb.mode !== "server" && !nat.isNative) return "";
  if (!nat.isNative && !getServerUrl()) return "";
  const label = fb.mode === "server" ? "Backend server URL" : "Web app & link fetcher URL";
  const ph = fb.mode === "server" ? "https://your-todo-server" : "https://todo-planned.vercel.app";
  return '<div class="fld" style="margin-top:10px"><label>' + label + '</label><div class="row"><input id="srv_url" value="' + W.esc(getServerUrl()) + '" placeholder="' + ph + '"><button class="btn s" data-a="srvsave">Save</button></div>' +
    (nat.isNative && fb.mode === "firebase" ? '<div class="mu" style="margin-top:4px">Leave blank to use <code>' + W.esc(getPublicWebUrl()) + '</code> for Share-to-TODO link extraction and team invite links.</div>' : "") + '</div>';
}
function pwaHtml() {
  if (nat.isNative) {
    return '<div class="gn2"><b>About &amp; updates</b><div class="mu" style="margin:4px 0 8px">Read the full feature guide on GitHub or grab the latest synced APK build.</div>' +
      '<div class="row" style="gap:8px;flex-wrap:wrap">' +
        '<a class="btn s f1" href="' + REPO_URL + '" target="_blank" rel="noopener noreferrer" style="text-decoration:none;text-align:center">Full info &amp; README ↗</a>' +
        '<a class="btn f1" href="' + APK_DOWNLOAD_URL + '" target="_blank" rel="noopener noreferrer" style="text-decoration:none;text-align:center">Latest APK</a>' +
      '</div></div>';
  }
  return '<div class="gn2"><b>Download Android app</b>' +
    '<div class="mu" style="margin:4px 0 10px">Get the official <b>TODO.apk</b> (Android 6.0+) — automatically synced with this web app. Sign in with the same account on both to keep all tasks, alarms, notes &amp; dates in sync.</div>' +
    '<div class="row" style="gap:8px;flex-wrap:wrap">' +
      '<a class="btn f1" href="' + APK_DOWNLOAD_URL + '" download="TODO.apk" rel="noopener noreferrer" style="text-decoration:none;text-align:center">Download Android app (.apk)</a>' +
      '<a class="btn s f1" href="' + REPO_URL + '" target="_blank" rel="noopener noreferrer" style="text-decoration:none;text-align:center">Full info &amp; README ↗</a>' +
    '</div></div>';
}
function accountHtml() {
  if (!fb.configured) {
    return '<div class="gn2"><b>Sync isn’t connected yet</b><div class="mu">Start the TODO backend server, enter a server URL below, or add Firebase keys in <code>src/firebase-config.js</code>.</div>' +
      '<div class="fld" style="margin-top:10px"><label>Backend server URL</label><div class="row"><input id="srv_url" value="' + W.esc(getServerUrl()) + '" placeholder="https://your-todo-server"><button class="btn s" data-a="srvsave">Save</button></div></div></div>';
  }
  if (user) {
    const calUrl = fb.calendarFeedUrl ? fb.calendarFeedUrl() : "";
    const backendLabel = fb.mode === "firebase" ? "Firebase" : "Self-hosted server";
    return '<div class="gn2"><b>' + W.esc(user.email || user.displayName || "Signed in") + '</b>' +
      ' <span class="chip">' + backendLabel + '</span>' +
      '<div class="mu" data-ss>' + W.esc(statusText()) + '</div>' +
      '<div class="row" style="margin-top:10px;flex-wrap:wrap">' +
        '<button class="btn s" data-a="syncnow">Sync now</button>' +
        (fb.changePassword ? '<button class="btn s" data-a="chpwd">Password</button>' : "") +
        '<button class="btn s" data-a="signout">Sign out</button>' +
        (fb.deleteAccount ? '<button class="ib" data-a="delacc">Delete account</button>' : "") +
      '</div>' +
      (calUrl ? '<div style="margin-top:10px"><button class="chip" data-a="copycal">copy live calendar feed (.ics URL)</button></div>' : "") +
      serverCfgHtml() +
      '</div>';
  }
  return '<div class="gn2"><b>Using TODO without an account (Guest)</b><div class="mu">Your data stays on this device only.</div><button class="btn" data-a="aushow" style="margin-top:10px">Sign in or create account</button>' + serverCfgHtml() + '</div>';
}
function remHtml() {
  if (!nat.isNative) {
    const hasNotif = typeof Notification !== "undefined";
    const perm = hasNotif ? Notification.permission : "unsupported";
    const hasPush = typeof navigator !== "undefined" && "serviceWorker" in navigator && "PushManager" in window;
    const pushSupported = !!(webPushCfg.enabled && webPushCfg.publicKey);
    return '<div class="gn2">' +
      '<div class="row sp"><span>Browser &amp; PWA alerts</span><b>' + (perm === "granted" ? "allowed" : perm === "denied" ? "blocked" : perm === "default" ? "not allowed yet" : "unsupported") + '</b></div>' +
      '<div class="row sp" style="margin-top:6px"><span>Background Web Push</span><b>' + (webPushSub ? "on" : !hasPush ? "browser unsupported" : pushSupported ? "ready" : "VAPID not set") + '</b></div>' +
      '<div class="mu" style="margin-top:6px">' +
        (webPushSub
          ? "Subscribed for background Web Push alerts (with Done / +5m actions)."
          : pushSupported
            ? "Enable background Web Push to receive scheduled task alerts even when TODO is closed."
            : "In-app &amp; Service Worker notifications alert while TODO is open. Add VAPID keys on your server for closed-tab Web Push.") +
      '</div>' +
      '<div class="row" style="margin-top:10px;flex-wrap:wrap">' +
        (perm === "default" ? '<button type="button" class="btn" data-a="gnotif">Allow notifications</button>' : "") +
        (perm !== "denied" && hasNotif ? '<button type="button" class="btn s" data-a="webremtest">Test notification</button>' : "") +
        (hasPush && !webPushSub && pushSupported ? '<button type="button" class="btn" data-a="pushon">Enable background push</button>' : "") +
        (hasPush && webPushSub ? '<button type="button" class="btn s" data-a="pushtest">Send test push</button><button type="button" class="ib" data-a="pushoff">Disable push</button>' : "") +
      '</div>' +
    '</div>';
  }
  const r = nat.rem, on = r.perm === "granted";
  return '<div class="gn2"><div class="row sp"><span>Notifications</span><b>' + (on ? "allowed" : r.perm === "denied" ? "blocked" : "not allowed yet") + '</b></div>' +
    (on ? '<div class="row sp" style="margin-top:6px"><span>Exact alarms</span><b>' + (r.exact === "granted" ? "on" : "off") + '</b></div><div class="mu" style="margin-top:6px">' + r.count + ' reminder' + (r.count == 1 ? "" : "s") + ' scheduled offline for the next 30 days. Tasks &amp; notes notify silently by default; Remind Me rings like an alarm (toggleable per item).</div>' : "") +
    '<div class="row" style="margin-top:10px;flex-wrap:wrap">' + (on ? "" : '<button class="btn" data-a="remperm">Allow notifications</button>') + (on && r.exact !== "granted" ? '<button class="btn s" data-a="remexact">Allow exact alarms</button>' : "") + (on ? '<button class="btn s" data-a="remtest">Test silent</button><button class="btn s" data-a="almtest">Test alarm (5s)</button>' : "") + '</div>' +
    '<label class="sw" style="margin-top:10px"><input type="checkbox" data-a="calsync"' + (nat.calEnabled() ? " checked" : "") + '> Sync dates to my phone Calendar app</label>' +
    '<div class="mu" style="margin-top:2px">Works offline using Android’s built-in Calendar (Google / Samsung Calendar) with 1-day &amp; 1-hour alerts — no OAuth needed.</div></div>';
}
function urlB64ToU8(b64) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const s = (b64 + pad).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(s);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}
function pushAuthHeaders() {
  const hdr = { "Content-Type": "application/json" };
  try {
    const a = JSON.parse(localStorage.getItem("sk_auth") || "null");
    if (a && a.token) hdr.Authorization = "Bearer " + a.token;
  } catch {}
  return hdr;
}
async function pushApi(path, init = {}) {
  const base = getServerUrl() || "";
  const opts = Object.assign({ headers: pushAuthHeaders() }, init);
  let res = await fetch(base + path, opts);
  let ct = (res.headers.get("content-type") || "").toLowerCase();
  if ((!res.ok || !ct.includes("application/json")) && path.startsWith("/api/push")) {
    const alt = path === "/api/push/test" ? "/api/push?action=test" : "/api/push";
    res = await fetch(base + alt, opts);
    ct = (res.headers.get("content-type") || "").toLowerCase();
  }
  const data = ct.includes("application/json") ? await res.json() : null;
  if (!res.ok) throw new Error((data && data.error) || ("HTTP " + res.status));
  return data;
}
async function refreshWebPush() {
  if (nat.isNative) return;
  try {
    const cfg = await pushApi("/api/push/config", { method: "GET" });
    if (cfg && typeof cfg.enabled === "boolean") {
      webPushCfg = { checked: true, enabled: !!(cfg.enabled || envVapidPub), publicKey: cfg.publicKey || envVapidPub };
    }
  } catch { webPushCfg.checked = true; }
  try {
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.getRegistration("./sw.js") || await navigator.serviceWorker.getRegistration();
      if (reg && reg.pushManager) webPushSub = await reg.pushManager.getSubscription();
    }
  } catch {}
  if (W.tab === "you") W.render();
}
A.webremtest = async () => {
  try {
    if (typeof Notification === "undefined") { W.toast("Notifications aren’t supported in this browser"); return; }
    if (Notification.permission === "default") await Notification.requestPermission();
    if (Notification.permission !== "granted") { W.toast("Allow notifications first"); W.render(); return; }
    const title = "Reminder test · TODO";
    const opts = { body: "Notifications and +5m snooze are ready.", icon: "./icons/icon-192.png", badge: "./icons/icon-192.png", tag: "sk-test", actions: [{ action: "done", title: "Done" }, { action: "snooze", title: "+5m Snooze" }] };
    const reg = "serviceWorker" in navigator ? (await navigator.serviceWorker.getRegistration("./sw.js") || await navigator.serviceWorker.getRegistration()) : null;
    if (reg && reg.showNotification) await reg.showNotification(title, opts);
    else new Notification(title, { body: opts.body });
    W.toast("Test notification triggered"); W.render();
  } catch { W.toast("Couldn’t show test notification"); }
};
A.pushon = async () => {
  try {
    if (typeof Notification === "undefined" || !("serviceWorker" in navigator) || !("PushManager" in window)) { W.toast("Web Push isn’t supported in this browser"); return; }
    const perm = await Notification.requestPermission();
    if (perm !== "granted") { W.toast("Allow notifications first"); W.render(); return; }
    if (!webPushCfg.publicKey) await refreshWebPush();
    if (!webPushCfg.publicKey) { W.toast("Server VAPID_PUBLIC_KEY is not configured yet"); return; }
    const reg = (await navigator.serviceWorker.getRegistration("./sw.js")) || await navigator.serviceWorker.register("./sw.js");
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToU8(webPushCfg.publicKey) });
    const raw = sub.toJSON ? sub.toJSON() : sub;
    await pushApi("/api/push/subscribe", { method: "POST", body: JSON.stringify({ subscription: raw, tzOffset: new Date().getTimezoneOffset() }) });
    webPushSub = sub;
    W.toast("Background Web Push enabled"); W.render();
  } catch (e) { W.toast((e && e.message) || "Couldn’t enable background push"); }
};
A.pushoff = async () => {
  try {
    if (webPushSub) {
      const ep = webPushSub.endpoint;
      try { await webPushSub.unsubscribe(); } catch {}
      try { await pushApi("/api/push/subscribe", { method: "DELETE", body: JSON.stringify({ endpoint: ep }) }); } catch {}
    }
    webPushSub = null;
    W.toast("Background Web Push disabled"); W.render();
  } catch { W.toast("Couldn’t disable background push"); }
};
A.pushtest = async () => {
  if (!webPushSub) { W.toast("Enable background push first"); return; }
  try {
    const raw = webPushSub.toJSON ? webPushSub.toJSON() : webPushSub;
    await pushApi("/api/push/test", { method: "POST", body: JSON.stringify({ subscription: raw }) });
    W.toast("Background push sent");
  } catch (e) { W.toast((e && e.message) || "Push test failed"); }
};
function gcalHtml() {
  if (nat.isNative) {
    return '<div class="gn2"><div class="row sp"><span>Calendar sync</span><b>Built-in (Android)</b></div>' +
      '<div class="mu" style="margin-top:4px">Use <b>Sync dates to my phone Calendar app</b> under <b>Reminders</b> below to sync milestones and goal deadlines straight to Google Calendar / Samsung Calendar offline without a web OAuth popup.</div></div>';
  }
  const conn = gcalConnected(), wasOn = gcalWasOn(), canOAuth = !!(fb && fb.connectGoogleCalendar);
  const calUrl = fb.calendarFeedUrl ? fb.calendarFeedUrl() : "";
  const syncedTxt = gcalStat.lastAt ? new Date(gcalStat.lastAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "";
  const gcalIn = !!(W.S && W.S.set && W.S.set.gcalIn);
  return '<div class="gn2">' +
    '<div class="row sp"><span>Real-time Google Calendar</span><b>' + (gcalBusy ? "Syncing…" : conn ? "Connected" : wasOn ? "Reconnect needed" : "Not connected") + '</b></div>' +
    (conn
      ? '<div class="mu" style="margin-top:4px">' + (gcalTok && gcalTok.email ? W.esc(gcalTok.email) + " · " : "") + gcalStat.count + " event" + (gcalStat.count === 1 ? "" : "s") + (syncedTxt ? " · synced " + syncedTxt : "") + '</div>'
      : '<div class="mu" style="margin-top:4px">' + (wasOn ? "Google OAuth calendar sessions expire about every hour on the web. Reconnect in one click." : "Connect with Google so tasks, competition dates, events, and goal deadlines push and update in real time.") + '</div>') +
    (gcalErr ? '<div class="sg">' + W.esc(gcalErr) + '</div>' : "") +
    (canOAuth ? '<div class="row" style="margin-top:10px;flex-wrap:wrap">' +
      (conn
        ? '<button type="button" class="btn s" data-a="gcalsync">Sync now</button><button type="button" class="ib" data-a="gcaldisc">Disconnect</button>'
        : '<button type="button" class="btn" data-a="gcalconn">' + (wasOn ? "Reconnect Google Calendar" : "Connect Google Calendar") + '</button>') +
    '</div>' : "") +
    '<label class="sw" style="margin-top:10px"><input type="checkbox" data-a="gcalin"' + (gcalIn ? " checked" : "") + '> Import my Google Calendar meetings into Today</label>' +
    (calUrl ? '<div class="row" style="margin-top:8px;flex-wrap:wrap"><button type="button" class="chip" data-a="copycal">copy live .ics feed URL</button></div>' : "") +
    '<details style="margin-top:10px"><summary>How real-time sync works &amp; setup</summary>' +
      '<div class="mu" style="margin-top:6px;line-height:1.55">' +
        '<b>1. Instant sync:</b> Every task, date, or edit in TODO pushes directly to Google Calendar in ~1 second. Changes or cancellations made inside Google Calendar pull back every 30s and when you return to the tab.<br>' +
        '<b>2. One-time Google Cloud check:</b> If Google blocks access, open Google Cloud Console for your Firebase project, enable <b>Google Calendar API</b>, and add your Gmail under <b>OAuth consent screen → Test users</b>.' +
      '</div>' +
    '</details>' +
  '</div>';
}
A.gcalconn = async () => {
  if (!fb.connectGoogleCalendar) { W.toast("Direct Google Calendar sync requires Firebase Google Auth"); return; }
  gcalBusy = true; gcalErr = ""; W.render();
  try {
    const tok = await fb.connectGoogleCalendar();
    if (!tok) return; // redirect flow in progress
    setGcalTok({ accessToken: tok.accessToken, expiresAt: Date.now() + (tok.expiresIn || 3300) * 1000, email: tok.email || "" });
    try { localStorage.setItem(GCAL_ON_KEY, "1"); } catch {}
    gcalBusy = false;
    const r = await runGcalSync({ pull: true });
    if (r && !gcalErr) W.toast("Google Calendar synced (" + r.total + " events)");
    else if (gcalErr) W.toast(gcalErr);
  } catch (err) {
    gcalBusy = false;
    gcalErr = authMessage(err);
    W.toast(gcalErr);
    W.render();
  }
};
A.gcalsync = async () => {
  if (!gcalConnected()) { await A.gcalconn(); return; }
  const r = await runGcalSync({ pull: true });
  if (r && !gcalErr) W.toast("Google Calendar synced (" + r.total + " events)");
  else if (gcalErr) W.toast(gcalErr);
};
A.gcaldisc = () => {
  setGcalTok(null);
  gcalErr = "";
  try { localStorage.removeItem(GCAL_ON_KEY); localStorage.removeItem(gcalMapKey()); } catch {}
  if (W.S && Array.isArray(W.S.tasks)) {
    const before = W.S.tasks.length;
    W.S.tasks = W.S.tasks.filter(t => !t.gcalExtId);
    if (W.S.tasks.length !== before) W.save();
  }
  W.render();
  W.toast("Google Calendar disconnected");
};
A.gcalin = (i, b) => {
  if (!W.S) return;
  W.S.set.gcalIn = b.checked ? 1 : 0;
  W.save();
  if (gcalConnected()) runGcalSync({ pull: true }).catch(() => {});
  W.toast(b.checked ? "Importing Google Calendar meetings" : "Stopped importing Google Calendar meetings");
};
function aiHtml() {
  const c = aiCfg();
  const srvNote = serverAiReady() ? '<div class="chip g" style="margin-bottom:8px">Server AI enabled (no personal key needed)</div>' : "";
  return '<div class="gn2">' + srvNote + '<div class="mu" style="margin-bottom:8px">Add a free Gemini API key from Google AI Studio to make the assistant understand anything you type and read links you paste. It syncs across your signed-in devices (private to your account). Your messages go to Google. I always ask before changing anything.</div>' +
    '<div class="fld"><label>Gemini API key</label><input type="password" data-ai="key" value="' + W.esc(c.key) + '" placeholder="AIza…" autocomplete="off"></div><div class="fld"><label>Model</label><input data-ai="model" value="' + W.esc(c.model) + '"></div><button class="btn s" data-a="aitest">Test connection</button></div>';
}
A.remperm = async () => { await nat.requestPerm(); await nat.refreshRem(); nat.scheduleSoon(); W.render(); };
A.remexact = async () => { await nat.openExact(); };
A.remtest = async () => { try { await nat.testNotification(); W.toast("Silent test notification in 5 seconds."); } catch (e) { W.toast("Couldn’t schedule the test"); } };
A.almtest = async () => { try { await nat.testRingingAlarm(); W.toast("Ringing test alarm in 5 seconds. Lock your phone to test!"); } catch (e) { W.toast("Couldn’t schedule the test alarm"); } };
A.calsync = async (i, b) => { try { await nat.setCalEnabled(b.checked); W.toast(b.checked ? "Calendar sync on" : "Calendar sync off"); } catch (e) { b.checked = false; W.toast(e.message); } };

function syncThemeBars(pref) {
  if (!nat.isNative) return;
  const th = pref || (W.S && W.S.set && W.S.set.theme) || "auto";
  const dark = th === "dark" || (th === "auto" && typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches);
  nat.setSystemBars(dark);
}
function runShortcutAction(act) {
  if (!act || !W.S) return;
  const locked = ($("lk") && $("lk").classList.contains("o")) || ($("au") && $("au").classList.contains("o"));
  if (locked) { pendingShortcutAction = act; return; }
  pendingShortcutAction = "";
  if (act === "new_task") { W.tab = "today"; W.render(1); setTimeout(() => { A.nt && A.nt(); }, 80); }
  else if (act === "quick_rem") { W.tab = "today"; W.render(1); setTimeout(() => { A.rm && A.rm(); }, 80); }
  else if (act === "focus") { W.render(); setTimeout(() => { A.focus && A.focus(); }, 80); }
  else if (act === "dates") { W.tab = "comps"; W.render(1); }
  else if (act === "goals") { W.tab = "goals"; W.render(1); }
  else if (act === "notes") { W.tab = "notes"; W.render(1); }
}
function handleInviteUrl(rawUrl) {
  const s = String(rawUrl || "");
  let code = "";
  try {
    const u = new URL(s);
    code = (u.searchParams.get("invite") || u.searchParams.get("code") || "").trim().toUpperCase();
  } catch {}
  if (!code) {
    const m = s.toUpperCase().match(/SK-[A-Z0-9]{4,10}/);
    code = m ? m[0] : "";
  }
  if (!code) return;
  pendingInviteCode = code;
  try { sessionStorage.setItem("sk_pending_invite", code); } catch {}
  if (user && fb.shared) joinPendingInviteIfAny();
  else if (authReady) showGate();
}

/* ---------------- Permissions Hub (Startup + You tab) ---------------- */
const PERMS_SEEN_KEY = "sk_perms_seen_v1";
let permBusy = false;
let permAutoChecked = false;
let webMicState = "unknown";

async function refreshWebMicPerm() {
  if (nat.isNative) return webMicState;
  try {
    if (navigator.permissions && navigator.permissions.query) {
      const r = await navigator.permissions.query({ name: "microphone" });
      webMicState = r.state || "prompt";
      return webMicState;
    }
  } catch {}
  webMicState = (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) ? "prompt" : "unsupported";
  return webMicState;
}

function getPermsItems() {
  if (nat.isNative) {
    const p = nat.perms;
    const notif = p.notifications || nat.rem.perm || "prompt";
    const mic = p.mic || "prompt";
    const cal = p.calendar || (nat.rem.calGranted ? "granted" : "prompt");
    const exact = p.exactAlarm || nat.rem.exact || "granted";
    const fsi = p.fullScreenIntent || "granted";
    const list = [
      { key: "notifications", name: "Notifications", desc: "Silent task & note reminders, digests, and ringing alarms.", st: notif, act: notif === "granted" ? "" : (notif === "denied" ? "permset" : "permreq") },
      { key: "mic", name: "Microphone", desc: "Record voice notes and use speech-to-text dictation in Notes.", st: mic, act: mic === "granted" ? "" : (mic === "denied" ? "permset" : "permreq") },
      { key: "calendar", name: "Phone Calendar", desc: "Sync competition dates & goal deadlines to Google/Samsung Calendar offline.", st: cal, act: cal === "granted" ? "" : (cal === "denied" ? "permset" : "permreq") },
    ];
    if (!p.apiLevel || p.apiLevel >= 31) {
      list.push({ key: "exactAlarm", name: "Exact alarms", desc: "Fire Remind Me & alarmed tasks/notes at the exact minute (even in Doze).", st: exact, act: exact === "granted" ? "" : "permexact" });
    }
    if (p.apiLevel >= 34) {
      list.push({ key: "fullScreenIntent", name: "Lock-screen alarms", desc: "Show the full-screen ringing alarm UI over your lock screen.", st: fsi, act: fsi === "granted" ? "" : "permfsi" });
    }
    return list;
  }
  const hasNotif = typeof Notification !== "undefined";
  const np = hasNotif ? Notification.permission : "unsupported";
  const mp = webMicState === "unknown" ? ((typeof navigator !== "undefined" && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) ? "prompt" : "unsupported") : webMicState;
  return [
    { key: "notifications", name: "Notifications", desc: "Browser & PWA alerts for timed tasks, notes, and reminders.", st: np, act: np === "default" ? "permreq" : (np === "denied" ? "permhint" : "") },
    { key: "mic", name: "Microphone", desc: "Record voice notes and use voice dictation inside Notes.", st: mp, act: mp === "prompt" ? "permreq" : (mp === "denied" ? "permhint" : "") },
  ];
}

function permBadgeHtml(st) {
  if (st === "granted") return '<span class="perm-st ok">Allowed</span>';
  if (st === "denied") return '<span class="perm-st bad">Blocked</span>';
  if (st === "unsupported") return '<span class="perm-st info">Unavailable</span>';
  return '<span class="perm-st warn">Needed</span>';
}

function permActionBtnHtml(it) {
  if (!it.act) return "";
  const lbl = it.act === "permexact" || it.act === "permfsi" ? "Settings" : it.act === "permset" ? "App settings" : it.act === "permhint" ? "How to allow" : "Allow";
  return '<button type="button" class="btn s" style="padding:7px 11px;font-size:12px;flex:none" data-a="' + it.act + '" data-i="' + it.key + '">' + lbl + '</button>';
}

function buildPermissionsSheetHtml() {
  const items = getPermsItems();
  const okN = items.filter(x => x.st === "granted").length;
  const needAny = items.some(x => x.st !== "granted" && x.st !== "unsupported");
  const builtin = nat.isNative
    ? [
        ["Photos, audio & files", "System picker (no broad storage access needed)", "Ready"],
        ["Biometric / device lock", nat.perms.biometricLabel || (nat.bio.enrolled ? nat.bio.label : "Not set up"), nat.perms.biometric === "granted" || nat.bio.enrolled ? "Allowed" : "Optional"],
        ["Internet & sync", "Cloud sync, team invites, AI, link previews", "Active"],
        ["Vibration, wake lock & boot restore", "Alarm ringing, haptics & reboot rescheduling", "Active"],
        ["Camera", "Not required — photo upload uses the gallery picker", "Not needed"],
      ]
    : [
        ["Photos, audio & files", "Browser file picker (no broad access needed)", "Ready"],
        ["Offline storage (IndexedDB)", "Notes, attachments & cached app shell", "Active"],
        ["Camera", "Not required — uses file picker", "Not needed"],
      ];
  return '<div id="perm_sheet">' +
    '<h2>App <em>permissions</em></h2>' +
    '<div class="mu" style="margin-bottom:8px">' + okN + ' of ' + items.length + ' interactive permissions allowed. Grant each below so reminders, alarms, voice notes, and calendar sync work properly.</div>' +
    items.map(it =>
      '<div class="perm-row">' +
        '<div class="f1" style="min-width:0"><b>' + W.esc(it.name) + '</b><div class="mu" style="font-size:12.5px">' + W.esc(it.desc) + '</div>' + permBadgeHtml(it.st) + '</div>' +
        permActionBtnHtml(it) +
      '</div>'
    ).join("") +
    '<div class="lb" style="margin:14px 0 4px">Built-in &amp; no popup needed</div>' +
    builtin.map(b =>
      '<div class="perm-row" style="padding:7px 0">' +
        '<div class="f1" style="min-width:0"><b style="font-size:13.5px">' + W.esc(b[0]) + '</b><div class="mu" style="font-size:12px">' + W.esc(b[1]) + '</div></div>' +
        '<span class="perm-st ' + (b[2] === "Optional" || b[2] === "Not needed" ? "info" : "ok") + '" style="margin-top:0">' + W.esc(b[2]) + '</span>' +
      '</div>'
    ).join("") +
    '<div class="row" style="margin-top:14px;gap:8px;flex-wrap:wrap">' +
      (needAny ? '<button type="button" class="btn f1" data-a="permall"' + (permBusy ? " disabled" : "") + '>' + (permBusy ? "Requesting…" : "Allow all now") + '</button>' : "") +
      (nat.isNative && items.some(x => x.st === "denied") ? '<button type="button" class="btn s" data-a="permset">Open app settings</button>' : "") +
      '<button type="button" class="btn s' + (needAny ? "" : " f1") + '" data-a="close">Done</button>' +
    '</div>' +
  '</div>';
}

function permsSummaryHtml() {
  const items = getPermsItems();
  const okN = items.filter(x => x.st === "granted").length;
  const miss = items.filter(x => x.st !== "granted" && x.st !== "unsupported").map(x => x.name);
  return '<div class="gn2">' +
    '<div class="row sp"><span>Permissions granted</span><b>' + okN + ' / ' + items.length + '</b></div>' +
    '<div class="mu" style="margin-top:4px">' + (miss.length ? 'Still needed: ' + W.esc(miss.join(", ")) : 'Notifications, microphone, and device permissions are ready.') + '</div>' +
    '<div class="row" style="margin-top:10px;flex-wrap:wrap">' +
      '<button type="button" class="btn s" data-a="perms">Review all permissions</button>' +
      (miss.length ? '<button type="button" class="btn" data-a="permall">Allow all</button>' : "") +
    '</div>' +
  '</div>';
}

async function openPermissionsSheet(autoPrompt = false) {
  if (nat.isNative) await nat.refreshAllPerms();
  else await refreshWebMicPerm();
  const html = buildPermissionsSheetHtml();
  if ($("perm_sheet") && W.sheetOpen && W.sheetOpen()) W.fill(html);
  else W.sheet(html);
  if (autoPrompt && nat.isNative) {
    const p = nat.perms;
    const needsRuntime = p.notifications === "prompt" || p.mic === "prompt" || p.calendar === "prompt";
    if (needsRuntime) {
      setTimeout(() => { A.permall && A.permall(); }, 350);
    }
  }
}

function maybeAutoPromptPermissions() {
  if (permAutoChecked || !W.S) return;
  const locked = ($("lk") && $("lk").classList.contains("o")) || ($("au") && $("au").classList.contains("o"));
  if (locked) return;
  permAutoChecked = true;
  let seen = false;
  try { seen = localStorage.getItem(PERMS_SEEN_KEY) === "1"; } catch {}
  if (seen) return;
  try { localStorage.setItem(PERMS_SEEN_KEY, "1"); } catch {}
  setTimeout(() => {
    const stillLocked = ($("lk") && $("lk").classList.contains("o")) || ($("au") && $("au").classList.contains("o"));
    if (stillLocked || (W.sheetOpen && W.sheetOpen())) return;
    openPermissionsSheet(true).catch(() => {});
  }, 450);
}

A.perms = () => { openPermissionsSheet(false).catch(() => {}); };
A.permall = async () => {
  if (permBusy) return;
  permBusy = true;
  if ($("perm_sheet")) W.fill(buildPermissionsSheetHtml());
  try {
    if (nat.isNative) {
      const p = await nat.requestAllRuntimePerms();
      if (p.calendar === "granted" && nat.calEnabled && nat.calEnabled()) nat.scheduleSoon();
      await nat.refreshRem();
      nat.scheduleSoon();
      if ($("perm_sheet")) W.fill(buildPermissionsSheetHtml());
      W.render();
      if (p.exactAlarm !== "granted") W.toast("Tip: tap Settings next to Exact alarms to let alarms ring on time");
      else if (p.apiLevel >= 34 && p.fullScreenIntent !== "granted") W.toast("Tip: tap Settings next to Lock-screen alarms");
    } else {
      if (typeof Notification !== "undefined" && Notification.permission === "default") {
        try { await Notification.requestPermission(); } catch {}
      }
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        try {
          const st = await navigator.mediaDevices.getUserMedia({ audio: true });
          st.getTracks().forEach(tr => { try { tr.stop(); } catch {} });
          webMicState = "granted";
        } catch (err) {
          webMicState = (err && (err.name === "NotAllowedError" || err.name === "PermissionDeniedError")) ? "denied" : "prompt";
        }
      }
      if ($("perm_sheet")) W.fill(buildPermissionsSheetHtml());
      W.render();
    }
  } finally {
    permBusy = false;
    if ($("perm_sheet")) W.fill(buildPermissionsSheetHtml());
  }
};
A.permreq = async key => {
  try {
    if (nat.isNative) {
      await nat.requestPermByKey(key);
      await nat.refreshRem();
      nat.scheduleSoon();
    } else if (key === "notifications") {
      if (typeof Notification !== "undefined") await Notification.requestPermission();
    } else if (key === "mic") {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { W.toast("Microphone isn’t supported in this browser"); return; }
      try {
        const st = await navigator.mediaDevices.getUserMedia({ audio: true });
        st.getTracks().forEach(tr => { try { tr.stop(); } catch {} });
        webMicState = "granted";
        W.toast("Microphone allowed");
      } catch (err) {
        webMicState = (err && (err.name === "NotAllowedError" || err.name === "PermissionDeniedError")) ? "denied" : "prompt";
        W.toast("Microphone permission was blocked. Allow it in browser site settings.");
      }
    }
  } finally {
    if ($("perm_sheet")) W.fill(buildPermissionsSheetHtml());
    W.render();
  }
};
A.permexact = async () => { if (nat.isNative) await nat.openExactAlarmSettings(); };
A.permfsi = async () => { if (nat.isNative) await nat.openFullScreenIntentSettings(); };
A.permset = async () => { if (nat.isNative) await nat.openAppSettings(); };
A.permhint = () => { W.toast("Open your browser’s site settings (lock icon near URL) to re-enable this permission."); };

/* ---------------- Notes: attachments & free-hand doodle ---------------- */
function refreshOpenNoteAtts() {
  if (!W.cur) return;
  const el = $("natts");
  if (el && W.noteAttsHtml) {
    el.innerHTML = W.noteAttsHtml(W.cur);
    hydrateDom(el);
  }
  if (W.tab === "notes") W.render();
}

function findAttInNote(note, id) {
  return note && Array.isArray(note.atts) ? note.atts.find(a => a && a.id === id) : null;
}

async function addFilesToCurrentNote(fileList) {
  if (!W.cur) return;
  const files = Array.from(fileList || []).filter(Boolean);
  if (!files.length) return;
  if (!Array.isArray(W.cur.atts)) W.cur.atts = [];
  let added = 0, localOnly = 0;
  for (const f of files.slice(0, 8)) {
    try {
      const meta = await prepareAttachment(f, W.cur.atts);
      W.cur.atts.push(meta);
      added++;
      if (!meta.sync) localOnly++;
    } catch (e) {
      W.toast((e && e.message) || "Couldn’t attach file");
    }
  }
  if (!added) return;
  W.noteDraftId = "";
  W.cur.upd = Date.now();
  if (W.noteSave) W.noteSave(); else W.save();
  refreshOpenNoteAtts();
  const noteSuffix = localOnly ? ` (${localOnly} large — kept on this device)` : "";
  W.toast(`Attached ${added} file${added === 1 ? "" : "s"}${noteSuffix}`);
}

function ensureNoteOpenForQuickAction() {
  if (W.cur) return W.cur;
  const n = W.mkNote("", "", true);
  W.openNote(n.id);
  const sh = $("sh");
  if (sh) { sh.className = ""; sh.innerHTML = ""; }
  return W.cur;
}

A.nattimg = () => {
  if (!W.cur) ensureNoteOpenForQuickAction();
  const el = $("n_file_img");
  if (el) { el.value = ""; el.click(); }
};
A.nattdoc = () => {
  if (!W.cur) ensureNoteOpenForQuickAction();
  const el = $("n_file_doc");
  if (el) { el.value = ""; el.click(); }
};
A.nattaud = () => {
  if (!W.cur) ensureNoteOpenForQuickAction();
  const el = $("n_file_aud");
  if (el) { el.value = ""; el.click(); }
};
A.nnewimg = () => { ensureNoteOpenForQuickAction(); const el = $("n_file_img"); if (el) { el.value = ""; el.click(); } };
A.nnewaud = () => { ensureNoteOpenForQuickAction(); const el = $("n_file_aud"); if (el) { el.value = ""; el.click(); } };
A.nnewrec = () => { ensureNoteOpenForQuickAction(); A.nrec(); };
A.nnewdoc = () => { ensureNoteOpenForQuickAction(); const el = $("n_file_doc"); if (el) { el.value = ""; el.click(); } };
A.nnewdoodle = () => { ensureNoteOpenForQuickAction(); A.ndoodle(); };

/* Voice note audio recording (native AAC .m4a on Android, MediaRecorder on Web/PWA) */
let nrec = null; // { mode: "native"|"web", startMs, iv, mr?, stream?, chunks? }

function renderRecBar() {
  const bar = $("nrec_bar");
  const btn = $("nrec_btn");
  if (btn) {
    btn.textContent = nrec ? "Stop & save" : "Record";
    btn.classList.toggle("on", !!nrec);
  }
  if (!bar) return;
  if (!nrec) { bar.innerHTML = ""; return; }
  const elapsed = formatDuration(Date.now() - nrec.startMs);
  bar.innerHTML = '<div class="nrec-bar">' +
    '<div class="row" style="gap:8px"><span class="nrec-dot"></span><span class="nrec-tm" id="nrec_tm">' + elapsed + '</span><span class="mu" style="font-size:12px">Recording…</span></div>' +
    '<div class="row" style="gap:6px"><button type="button" class="btn s" style="padding:6px 10px;font-size:12px" data-a="nreccancel">Cancel</button><button type="button" class="btn" style="padding:6px 12px;font-size:12px" data-a="nrecsave">Save</button></div>' +
  '</div>';
}

function clearRecTimer() {
  if (nrec && nrec.iv) { clearInterval(nrec.iv); nrec.iv = null; }
}

function releaseWebStream(st) {
  if (st && st.getTracks) st.getTracks().forEach(t => { try { t.stop(); } catch {} });
}

function pickWebAudioMime() {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") return "";
  for (const m of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"]) {
    try { if (MediaRecorder.isTypeSupported(m)) return m; } catch {}
  }
  return "";
}

async function stopNoteRecord(cancel = false) {
  if (!nrec) return;
  const active = nrec;
  nrec = null;
  clearRecTimer();
  renderRecBar();

  if (active.mode === "native") {
    if (cancel) { await nat.cancelNativeAudioRecording(); return; }
    const res = await nat.stopNativeAudioRecording();
    if (!res || !res.ok || !res.dataUrl) {
      W.toast((res && res.error) || "Couldn’t save recording.");
      return;
    }
    if (!W.cur) return;
    if (!Array.isArray(W.cur.atts)) W.cur.atts = [];
    const meta = await saveAudioDataUrl(res.dataUrl, res.mime, res.name, res.durationMs, W.cur.atts);
    W.cur.atts.push(meta);
    W.noteDraftId = "";
    W.cur.upd = Date.now();
    if (W.noteSave) W.noteSave(); else W.save();
    refreshOpenNoteAtts();
    W.toast(meta.sync ? "Voice note saved & syncing" : "Voice note saved on this device (over 350 KB)");
    return;
  }

  if (cancel) {
    try { if (active.mr && active.mr.state !== "inactive") active.mr.stop(); } catch {}
    releaseWebStream(active.stream);
    return;
  }
  const durMs = Math.max(0, Date.now() - active.startMs);
  const blob = await new Promise(resolve => {
    const chunks = active.chunks || [];
    if (!active.mr || active.mr.state === "inactive") {
      resolve(chunks.length ? new Blob(chunks, { type: active.mime || "audio/webm" }) : null);
      return;
    }
    active.mr.onstop = () => {
      resolve(chunks.length ? new Blob(chunks, { type: active.mime || active.mr.mimeType || "audio/webm" }) : null);
    };
    try { active.mr.stop(); } catch { resolve(null); }
  });
  releaseWebStream(active.stream);
  if (!blob || blob.size === 0) { W.toast("Recording was empty. Try again."); return; }
  if (!W.cur) return;
  const dataUrl = await readFileAsDataUrl(blob);
  if (!Array.isArray(W.cur.atts)) W.cur.atts = [];
  const meta = await saveAudioDataUrl(dataUrl, blob.type || active.mime || "audio/webm", "", durMs, W.cur.atts);
  W.cur.atts.push(meta);
  W.noteDraftId = "";
  W.cur.upd = Date.now();
  if (W.noteSave) W.noteSave(); else W.save();
  refreshOpenNoteAtts();
  W.toast(meta.sync ? "Voice note saved & syncing" : "Voice note saved on this device (over 350 KB)");
}

A.nrec = async () => {
  if (nrec) { await stopNoteRecord(false); return; }
  if (!W.cur) ensureNoteOpenForQuickAction();
  if (nat.isNative) {
    const r = await nat.startNativeAudioRecording();
    if (!r || !r.ok) {
      W.toast((r && r.error) || "Microphone unavailable.");
      if (r && r.denied) openPermissionsSheet(false).catch(() => {});
      return;
    }
    nrec = { mode: "native", startMs: Date.now(), iv: null };
    renderRecBar();
    nrec.iv = setInterval(() => {
      if (!nrec) return;
      const el = $("nrec_tm");
      if (el) el.textContent = formatDuration(Date.now() - nrec.startMs);
    }, 500);
    return;
  }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === "undefined") {
    W.toast("Audio recording isn’t supported in this browser. Use Audio to attach a file.");
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    webMicState = "granted";
    const mime = pickWebAudioMime();
    const opts = { audioBitsPerSecond: 32000 };
    if (mime) opts.mimeType = mime;
    const mr = new MediaRecorder(stream, opts);
    const chunks = [];
    mr.ondataavailable = ev => { if (ev.data && ev.data.size > 0) chunks.push(ev.data); };
    mr.start(250);
    nrec = { mode: "web", startMs: Date.now(), iv: null, mr, stream, chunks, mime: mime || mr.mimeType || "audio/webm" };
    renderRecBar();
    nrec.iv = setInterval(() => {
      if (!nrec) return;
      const el = $("nrec_tm");
      if (el) el.textContent = formatDuration(Date.now() - nrec.startMs);
    }, 500);
  } catch (err) {
    const denied = err && (err.name === "NotAllowedError" || err.name === "PermissionDeniedError");
    if (denied) webMicState = "denied";
    W.toast(denied ? "Allow microphone permission to record voice notes." : "Couldn’t start audio recording.");
    if (denied) openPermissionsSheet(false).catch(() => {});
  }
};
A.nrecsave = () => { stopNoteRecord(false).catch(() => {}); };
A.nreccancel = () => { stopNoteRecord(true).catch(() => {}); };

async function downloadOrShareAtt(att, url) {
  if (!att || !url) { W.toast("File isn’t available on this device."); return; }
  if (nat.isNative && nat.shareFile) {
    try {
      await nat.shareFile(att.name || "attachment", dataUrlToBase64(url), att.mime || "application/octet-stream", true);
      W.toast("Choose where to open or save");
      return;
    } catch (e) {
      W.toast((e && e.message) || "Couldn’t open file");
      return;
    }
  }
  try {
    const a = document.createElement("a");
    a.href = url;
    a.download = att.name || "attachment";
    document.body.appendChild(a);
    a.click();
    a.remove();
    W.toast("Downloaded " + (att.name || "file"));
  } catch {
    W.toast("Couldn’t download here");
  }
}

A.nattopen = async i => {
  if (!W.cur) return;
  const att = findAttInNote(W.cur, i);
  if (!att) return;
  const url = await getBlob(att.id);
  if (!url) {
    W.toast(att.sync ? "Still syncing this file — try again shortly" : "This file is stored on the device where it was added.");
    return;
  }
  if (att.kind === "img" || att.kind === "doodle") {
    W.sheet(
      '<div class="natt-view">' +
        '<div class="lb" style="margin-bottom:6px">' + (att.kind === "doodle" ? "Doodle" : "Image") + ' · ' + W.esc(formatBytes(att.size)) + (att.sync ? " · synced" : " · this device only") + '</div>' +
        '<img src="' + W.esc(url) + '" alt="' + W.esc(att.name) + '">' +
        '<div class="mu" style="margin:8px 0 12px;overflow-wrap:anywhere">' + W.esc(att.name) + '</div>' +
        '<div class="row" style="gap:8px;flex-wrap:wrap">' +
          '<button type="button" class="btn s f1" data-a="nattdl" data-i="' + W.esc(att.id) + '">' + (nat.isNative ? "Open / Share" : "Download") + '</button>' +
          (att.kind === "doodle" ? '<button type="button" class="btn s f1" data-a="nattedit" data-i="' + W.esc(att.id) + '">Edit doodle</button>' : "") +
          '<button type="button" class="btn s" data-a="nattdel" data-i="' + W.esc(att.id) + '">Remove</button>' +
        '</div>' +
      '</div>'
    );
    return;
  }
  if (att.kind === "audio") {
    const durTxt = att.dur ? " · " + formatDuration(att.dur) : "";
    W.sheet(
      '<div style="text-align:center">' +
        '<div class="n-doc-b" style="display:inline-block;font-size:14px;padding:8px 12px;margin-bottom:10px">' + W.esc(docExtBadge(att.name, att.mime)) + '</div>' +
        '<h2 style="font-size:20px;overflow-wrap:anywhere">' + W.esc(att.name) + '</h2>' +
        '<div class="mu" style="margin:6px 0 12px">' + W.esc(formatBytes(att.size)) + durTxt + (att.sync ? " · synced across devices" : " · kept on this device only (over 350 KB)") + '</div>' +
        '<audio controls autoplay src="' + W.esc(url) + '" style="width:100%;margin-bottom:14px"></audio>' +
        '<div class="row" style="gap:8px;flex-wrap:wrap">' +
          '<button type="button" class="btn f1" data-a="nattdl" data-i="' + W.esc(att.id) + '">' + (nat.isNative ? "Open / Share" : "Download audio") + '</button>' +
          '<button type="button" class="btn s" data-a="nattdel" data-i="' + W.esc(att.id) + '">Remove</button>' +
        '</div>' +
      '</div>'
    );
    return;
  }
  W.sheet(
    '<div style="text-align:center">' +
      '<div class="n-doc-b" style="display:inline-block;font-size:14px;padding:8px 12px;margin-bottom:10px">' + W.esc(docExtBadge(att.name, att.mime)) + '</div>' +
      '<h2 style="font-size:20px;overflow-wrap:anywhere">' + W.esc(att.name) + '</h2>' +
      '<div class="mu" style="margin:6px 0 14px">' + W.esc(formatBytes(att.size)) + (att.sync ? " · synced across devices" : " · kept on this device only (over 350 KB)") + '</div>' +
      '<div class="row" style="gap:8px;flex-wrap:wrap">' +
        '<button type="button" class="btn f1" data-a="nattdl" data-i="' + W.esc(att.id) + '">' + (nat.isNative ? "Open / Share" : "Download file") + '</button>' +
        '<button type="button" class="btn s" data-a="nattdel" data-i="' + W.esc(att.id) + '">Remove</button>' +
      '</div>' +
    '</div>'
  );
};

A.nattdl = async i => {
  if (!W.cur) return;
  const att = findAttInNote(W.cur, i);
  if (!att) return;
  const url = await getBlob(att.id);
  await downloadOrShareAtt(att, url);
};

A.nattdel = i => {
  if (!W.cur || !Array.isArray(W.cur.atts)) return;
  const att = findAttInNote(W.cur, i);
  if (!att) return;
  W.snap();
  W.cur.atts = W.cur.atts.filter(a => a.id !== i);
  W.cur.upd = Date.now();
  if (W.noteSave) W.noteSave(); else W.save();
  if (W.sheetOpen && W.sheetOpen()) W.close();
  refreshOpenNoteAtts();
  W.toast("Attachment removed", 1);
};

/* Free-hand doodle pad */
const DDL_COLORS = ["#1F2A22", "#E0502F", "#E9B93B", "#4E6B4D", "#2E7D77", "#2C5AA0", "#7A3E65", "#7A5236"];
const DDL_SIZES = [2, 5, 10, 18];
let ddl = null;

function drawDoodleBg() {
  if (!ddl || !ddl.bgCanvas) return;
  const cv = ddl.bgCanvas, ctx = cv.getContext("2d"), w = cv.width, h = cv.height, dpr = ddl.dpr;
  ctx.fillStyle = "#FBF9F0";
  ctx.fillRect(0, 0, w, h);
  if (ddl.bg === "lines") {
    ctx.strokeStyle = "rgba(31,42,34,0.14)";
    ctx.lineWidth = Math.max(1, dpr);
    const step = 30 * dpr;
    ctx.beginPath();
    for (let y = step; y < h; y += step) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
    ctx.stroke();
  } else if (ddl.bg === "grid") {
    ctx.strokeStyle = "rgba(31,42,34,0.11)";
    ctx.lineWidth = Math.max(1, dpr);
    const step = 24 * dpr;
    ctx.beginPath();
    for (let x = step; x < w; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
    for (let y = step; y < h; y += step) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
    ctx.stroke();
  }
}

function updateDoodleUi() {
  if (!ddl) return;
  const uBtn = $("ddl_undo"), rBtn = $("ddl_redo");
  if (uBtn) uBtn.disabled = ddl.undo.length <= 1;
  if (rBtn) rBtn.disabled = ddl.redo.length === 0;
  document.querySelectorAll('#ddl [data-a="ddltool"]').forEach(b => b.classList.toggle("on", b.dataset.i === ddl.tool));
  document.querySelectorAll('#ddl [data-a="ddlclr"]').forEach(b => b.classList.toggle("on", ddl.tool === "pen" && b.dataset.i === ddl.color));
  document.querySelectorAll('#ddl [data-a="ddlsz"]').forEach(b => b.classList.toggle("on", Number(b.dataset.i) === ddl.size));
  document.querySelectorAll('#ddl [data-a="ddlbg"]').forEach(b => b.classList.toggle("on", b.dataset.i === ddl.bg));
  const szr = $("ddl_szr"); if (szr && Number(szr.value) !== ddl.size) szr.value = String(ddl.size);
  const szl = $("ddl_szl"); if (szl) szl.textContent = ddl.size + "px";
  const dot = $("ddl_dot");
  if (dot) {
    const px = Math.max(3, Math.min(22, ddl.size));
    dot.style.width = px + "px";
    dot.style.height = px + "px";
    dot.style.background = ddl.tool === "eraser" ? "#FBF9F0" : ddl.color;
    dot.style.border = ddl.tool === "eraser" ? "1.5px solid #1F2A22" : "none";
  }
}

function pushDoodleUndo() {
  if (!ddl || !ddl.fgCanvas) return;
  const ctx = ddl.fgCanvas.getContext("2d");
  try {
    const snap = ctx.getImageData(0, 0, ddl.fgCanvas.width, ddl.fgCanvas.height);
    ddl.undo.push(snap);
    if (ddl.undo.length > 25) ddl.undo.shift();
    ddl.redo = [];
    updateDoodleUi();
  } catch {}
}

function closeDoodlePad() {
  const el = $("ddl");
  if (el) { el.className = ""; el.innerHTML = ""; }
  ddl = null;
}

function openDoodlePad({ replaceId = "", baseDataUrl = "" } = {}) {
  const el = $("ddl");
  if (!el) return;
  el.innerHTML =
    '<div class="row sp" style="gap:6px;flex-wrap:wrap">' +
      '<button type="button" class="ib" data-a="ddlclose">Cancel</button>' +
      '<b style="font:400 22px/1 var(--serif)">Doodle</b>' +
      '<div class="row" style="gap:4px">' +
        '<button type="button" class="ib" id="ddl_undo" data-a="ddlundo" disabled>Undo</button>' +
        '<button type="button" class="ib" id="ddl_redo" data-a="ddlredo" disabled>Redo</button>' +
        '<button type="button" class="ib" data-a="ddlclear">Clear</button>' +
        '<button type="button" class="btn" style="padding:7px 14px" data-a="ddlsave">Save</button>' +
      '</div>' +
    '</div>' +
    '<div class="ddl-stage" id="ddl_stage">' +
      '<canvas id="ddl_bg"></canvas>' +
      '<canvas id="ddl_fg"></canvas>' +
    '</div>' +
    '<div class="ddl-tools">' +
      '<div class="ddl-row" style="justify-content:space-between">' +
        '<div class="row" style="gap:5px">' +
          '<button type="button" class="fl on" data-a="ddltool" data-i="pen">Pen</button>' +
          '<button type="button" class="fl" data-a="ddltool" data-i="eraser">Eraser</button>' +
        '</div>' +
        '<div class="row" style="gap:4px">' +
          '<button type="button" class="fl on" data-a="ddlbg" data-i="plain">Plain</button>' +
          '<button type="button" class="fl" data-a="ddlbg" data-i="lines">Lines</button>' +
          '<button type="button" class="fl" data-a="ddlbg" data-i="grid">Grid</button>' +
        '</div>' +
      '</div>' +
      '<div class="ddl-row">' +
        DDL_COLORS.map((c, idx) => '<button type="button" class="ddl-c' + (idx === 0 ? " on" : "") + '" data-a="ddlclr" data-i="' + c + '" style="background:' + c + '" aria-label="Color ' + c + '"></button>').join("") +
        '<input id="ddl_cpk" type="color" class="ddl-cpk" value="#1F2A22" aria-label="Custom color">' +
      '</div>' +
      '<div class="ddl-row">' +
        '<div class="ddl-prev"><i id="ddl_dot"></i></div>' +
        DDL_SIZES.map(sz => '<button type="button" class="ddl-sz' + (sz === 5 ? " on" : "") + '" data-a="ddlsz" data-i="' + sz + '" aria-label="Size ' + sz + 'px"><i style="width:' + Math.max(4, Math.min(18, sz)) + 'px;height:' + Math.max(4, Math.min(18, sz)) + 'px"></i></button>').join("") +
        '<input id="ddl_szr" type="range" min="1" max="32" value="5" class="f1" style="padding:0;border:0;background:none;box-shadow:none;accent-color:var(--vm)">' +
        '<span id="ddl_szl" class="lb" style="min-width:30px;text-align:right">5px</span>' +
      '</div>' +
    '</div>';
  el.className = "o";

  const stage = $("ddl_stage"), bgCanvas = $("ddl_bg"), fgCanvas = $("ddl_fg");
  const rect = stage.getBoundingClientRect();
  const dpr = Math.min((typeof window !== "undefined" && window.devicePixelRatio) || 1, 2);
  const w = Math.max(200, Math.round((rect.width || 340) * dpr));
  const h = Math.max(200, Math.round((rect.height || 360) * dpr));
  bgCanvas.width = w; bgCanvas.height = h;
  fgCanvas.width = w; fgCanvas.height = h;

  ddl = {
    bgCanvas, fgCanvas, dpr,
    color: "#1F2A22", size: 5, tool: "pen", bg: "plain",
    drawing: false, dirty: false, lastX: 0, lastY: 0, midX: 0, midY: 0,
    undo: [], redo: [], replaceId
  };
  drawDoodleBg();
  const fctx = fgCanvas.getContext("2d");
  fctx.lineCap = "round"; fctx.lineJoin = "round";

  const finishInit = () => {
    pushDoodleUndo();
    updateDoodleUi();
  };
  if (baseDataUrl && typeof Image === "function") {
    const img = new Image();
    img.onload = () => {
      const sc = Math.min(w / (img.width || 1), h / (img.height || 1));
      const dw = img.width * sc, dh = img.height * sc;
      fctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
      ddl.dirty = true;
      finishInit();
    };
    img.onerror = finishInit;
    img.src = baseDataUrl;
  } else {
    finishInit();
  }

  const pt = e => {
    const r = fgCanvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (fgCanvas.width / (r.width || 1)), y: (e.clientY - r.top) * (fgCanvas.height / (r.height || 1)) };
  };
  const onDown = e => {
    if (!ddl) return;
    e.preventDefault();
    try { fgCanvas.setPointerCapture(e.pointerId); } catch {}
    const p = pt(e);
    ddl.drawing = true;
    ddl.dirty = true;
    ddl.lastX = p.x; ddl.lastY = p.y; ddl.midX = p.x; ddl.midY = p.y;
    fctx.globalCompositeOperation = ddl.tool === "eraser" ? "destination-out" : "source-over";
    fctx.strokeStyle = ddl.tool === "eraser" ? "rgba(0,0,0,1)" : ddl.color;
    fctx.fillStyle = fctx.strokeStyle;
    const lw = Math.max(1.5, ddl.size * ddl.dpr * (ddl.tool === "eraser" ? 2.2 : 1));
    fctx.lineWidth = lw;
    fctx.beginPath();
    fctx.arc(p.x, p.y, lw / 2, 0, Math.PI * 2);
    fctx.fill();
  };
  const onMove = e => {
    if (!ddl || !ddl.drawing) return;
    e.preventDefault();
    const p = pt(e);
    const nx = (ddl.lastX + p.x) / 2, ny = (ddl.lastY + p.y) / 2;
    fctx.beginPath();
    fctx.moveTo(ddl.midX, ddl.midY);
    fctx.quadraticCurveTo(ddl.lastX, ddl.lastY, nx, ny);
    fctx.stroke();
    ddl.lastX = p.x; ddl.lastY = p.y; ddl.midX = nx; ddl.midY = ny;
  };
  const onUp = () => {
    if (!ddl || !ddl.drawing) return;
    ddl.drawing = false;
    pushDoodleUndo();
  };
  fgCanvas.addEventListener("pointerdown", onDown);
  fgCanvas.addEventListener("pointermove", onMove);
  fgCanvas.addEventListener("pointerup", onUp);
  fgCanvas.addEventListener("pointercancel", onUp);
}

A.ndoodle = () => {
  if (!W.cur) ensureNoteOpenForQuickAction();
  openDoodlePad();
};
A.nattedit = async i => {
  if (!W.cur) return;
  const att = findAttInNote(W.cur, i);
  if (!att) return;
  const url = await getBlob(att.id);
  if (W.sheetOpen && W.sheetOpen()) W.close();
  openDoodlePad({ replaceId: att.id, baseDataUrl: url || "" });
};
A.ddlclose = () => closeDoodlePad();
A.ddltool = i => { if (!ddl) return; ddl.tool = i === "eraser" ? "eraser" : "pen"; updateDoodleUi(); };
A.ddlclr = i => { if (!ddl || !i) return; ddl.color = i; ddl.tool = "pen"; if ($("ddl_cpk")) $("ddl_cpk").value = i; updateDoodleUi(); };
A.ddlsz = i => { if (!ddl) return; ddl.size = Math.max(1, Math.min(32, parseInt(i, 10) || 5)); updateDoodleUi(); };
A.ddlbg = i => { if (!ddl) return; ddl.bg = i === "lines" || i === "grid" ? i : "plain"; drawDoodleBg(); updateDoodleUi(); };
A.ddlundo = () => {
  if (!ddl || ddl.undo.length <= 1) return;
  const curSnap = ddl.undo.pop();
  ddl.redo.push(curSnap);
  ddl.fgCanvas.getContext("2d").putImageData(ddl.undo[ddl.undo.length - 1], 0, 0);
  updateDoodleUi();
};
A.ddlredo = () => {
  if (!ddl || !ddl.redo.length) return;
  const nx = ddl.redo.pop();
  ddl.undo.push(nx);
  ddl.fgCanvas.getContext("2d").putImageData(nx, 0, 0);
  updateDoodleUi();
};
A.ddlclear = () => {
  if (!ddl) return;
  ddl.fgCanvas.getContext("2d").clearRect(0, 0, ddl.fgCanvas.width, ddl.fgCanvas.height);
  ddl.dirty = false;
  pushDoodleUndo();
};
A.ddlsave = async () => {
  if (!ddl || !W.cur) { closeDoodlePad(); return; }
  if (!ddl.dirty && !ddl.replaceId) { W.toast("Draw something first"); return; }
  try {
    const w = ddl.fgCanvas.width, h = ddl.fgCanvas.height;
    const scale = Math.min(1, 1280 / Math.max(w, h));
    const out = document.createElement("canvas");
    out.width = Math.max(1, Math.round(w * scale));
    out.height = Math.max(1, Math.round(h * scale));
    const octx = out.getContext("2d");
    octx.drawImage(ddl.bgCanvas, 0, 0, out.width, out.height);
    octx.drawImage(ddl.fgCanvas, 0, 0, out.width, out.height);
    let dataUrl = out.toDataURL("image/png");
    if (dataUrl.length > 460 * 1024) dataUrl = out.toDataURL("image/jpeg", 0.84);
    const replaceId = ddl.replaceId;
    if (!Array.isArray(W.cur.atts)) W.cur.atts = [];
    const baseList = replaceId ? W.cur.atts.filter(a => a.id !== replaceId) : W.cur.atts;
    const meta = await saveDoodleDataUrl(dataUrl, baseList);
    W.cur.atts = replaceId ? baseList.concat(meta) : W.cur.atts.concat(meta);
    W.noteDraftId = "";
    W.cur.upd = Date.now();
    if (W.noteSave) W.noteSave(); else W.save();
    closeDoodlePad();
    refreshOpenNoteAtts();
    W.toast(replaceId ? "Doodle updated" : "Doodle added to note");
  } catch (e) {
    W.toast((e && e.message) || "Couldn’t save doodle");
  }
};

/* ---------------- Tech Opportunity Discovery (Hackathons, Internships, Quizzes, Competitions, Tech Events) ---------------- */
const discUi = createDiscoverUi({
  W, $, aiCfg, nat, getPublicWebUrl, gcalConnected, runGcalSync
});

/* ---------------- wiring ---------------- */
W.SKH = {
  native: nat.isNative, sync: null, ai, aiReady, aiStatusLabel, cards,
  invitesHtml, shareHtml,
  discoverHtml: () => discUi.renderHtml(),
  onDiscoverOpen: () => discUi.onOpen(),
  openDiscoverWith: filters => discUi.openWith(filters),
  trackedClashes: () => discUi.trackedClashes(),
  hasCompare: true,
  publicUrl: getPublicWebUrl,
  hydrateAtts: root => hydrateDom(root),
  attUrl: id => getCachedUrl(id),
  closeNoteOverlays: () => { if (ddl) { closeDoodlePad(); return true; } if (nrec) { stopNoteRecord(true).catch(() => {}); return true; } return false; },
  stopNoteRecord: (cancel = true) => { stopNoteRecord(!!cancel).catch(() => {}); },
  bioAvailable: () => !!nat.bio.available,
  bioEnrolled: () => !!nat.bio.enrolled,
  bioLabel: () => nat.bio.label || "Fingerprint / Face",
  bioAuth: () => nat.biometricAuth("Unlock TODO", "Confirm your identity to open your planner"),
  shareFile: (fn, content, mime) => nat.shareFile(fn, content, mime),
  openExternal: url => nat.openExternal(url),
  syncTheme: pref => syncThemeBars(pref),
  onUnlocked: () => { drainPendingShare(); if (pendingShortcutAction) runShortcutAction(pendingShortcutAction); maybeAutoPromptPermissions(); },
  extractUrl: u => extractUrlDetails(u),
  fetchLinkPreview: u => fetchLinkPreviewMeta(u),
  importFile: (file, extraText) => handleIncomingShare({ text: extraText || "", files: file ? [file] : [] }),
  handleShare: payload => handleIncomingShare(payload),
  saved() { if (sync) sync.saved(); bumpDirtySharedComps(); scheduleSharedPush(); scheduleGcalPush(); nat.scheduleSoon(); },
  isDeleted(col, id) { return !!(sync && sync.isDeleted && sync.isDeleted(col, id)); },
  onCompDelete(c) {
    if (!c || !c.sharedId || !user || !fb.shared) return;
    const sid = c.sharedId;
    delete sharedKnown[sid];
    const isOwner = !c.ownerUid || c.ownerUid === user.uid;
    deletedShared[sid] = { action: isOwner ? "unshare" : "leave", at: Date.now(), synced: false };
    saveDeletedShared();
    clearTimeout(pendingSharedDelTimers[sid]);
    pendingSharedDelTimers[sid] = setTimeout(() => { commitSharedDelete(sid).catch(() => {}); }, 5200);
  },
  onUndo() {
    if (!W.S || !Array.isArray(W.S.comps)) return;
    let changed = false;
    for (const c of W.S.comps) {
      if (c && c.sharedId && deletedShared[c.sharedId]) {
        clearTimeout(pendingSharedDelTimers[c.sharedId]);
        delete pendingSharedDelTimers[c.sharedId];
        delete deletedShared[c.sharedId];
        changed = true;
      }
    }
    if (changed) saveDeletedShared();
  },
  dot() { return user ? '<span class="sdot s-' + syncState + '" data-sdot title="' + W.esc(statusText()) + '"></span>' : ""; },
  sub() { return user ? "Signed in as " + (user.email || user.displayName) : "All data stays on this device"; },
  panels() { return W.sec("Account", "") + accountHtml() + pwaHtml() + W.sec("Permissions", "") + permsSummaryHtml() + W.sec("Google Calendar", "") + gcalHtml() + W.sec("Reminders", "") + remHtml() + W.sec("AI assistant", "") + aiHtml(); },
  state: () => ({ user, syncState, mode, backend: fb.mode || "firebase" }),
  gcal: { sync: runGcalSync, state: () => ({ connected: gcalConnected(), err: gcalErr, stat: gcalStat }), setToken: setGcalTok },
  nat
};
document.addEventListener("input", e => {
  const t = e.target;
  if (t.id === "ddl_cpk" && ddl) { ddl.color = t.value || "#1F2A22"; ddl.tool = "pen"; updateDoodleUi(); return; }
  if (t.id === "ddl_szr" && ddl) { ddl.size = Math.max(1, Math.min(32, parseInt(t.value, 10) || 5)); updateDoodleUi(); return; }
  if (t.dataset && t.dataset.ai) { const c = aiCfg(); c[t.dataset.ai] = t.value.trim(); aiSave(c); return; }
  if (t.dataset && t.dataset.schf && scheduleReviewState) {
    const it = scheduleReviewState.tasks[+t.dataset.schidx];
    if (it) {
      const f = t.dataset.schf;
      if (f === "dur") it.dur = Math.max(0, parseInt(t.value, 10) || 0);
      else it[f] = t.value;
      if (f === "title" || f === "date") {
        it.dup = isExistingDuplicateTask(it);
        updateScheduleReviewHeader();
      }
    }
    return;
  }
  if (t.id === "sch_def_tm" && scheduleReviewState) { scheduleReviewState.defTime = t.value || "09:00"; return; }
  if (t.id === "cinv_em") {
    const parsed = parseTeammateInput(t.value, "");
    const match = savedTeammates().find(m => m.email === parsed.email);
    selTeammate = match ? match.email : "";
    if (match && parsed.email !== t.value.trim()) t.value = match.email;
    if (match && $("cinv_nm") && !$("cinv_nm").value.trim()) $("cinv_nm").value = match.name || "";
    if ($("cinv_sel")) $("cinv_sel").value = selTeammate;
    if ($("cinv_del_btn")) $("cinv_del_btn").disabled = !selTeammate;
  }
});
document.addEventListener("change", e => {
  const t = e.target;
  if (t.dataset && t.dataset.ai) { const c = aiCfg(); c[t.dataset.ai] = t.value.trim(); aiSave(c); return; }
  if (t.id === "n_file_img" || t.id === "n_file_doc" || t.id === "n_file_aud") {
    if (t.files && t.files.length) addFilesToCurrentNote(t.files).catch(() => {});
    t.value = "";
    return;
  }
  if (t.id === "ddl_cpk" && ddl) { ddl.color = t.value || "#1F2A22"; ddl.tool = "pen"; updateDoodleUi(); return; }
  if (t.dataset && t.dataset.schf && scheduleReviewState) {
    const it = scheduleReviewState.tasks[+t.dataset.schidx];
    if (it) {
      const f = t.dataset.schf;
      if (f === "dur") it.dur = Math.max(0, parseInt(t.value, 10) || 0);
      else it[f] = t.value;
      if (f === "date" || f === "title") it.dup = isExistingDuplicateTask(it);
      updateScheduleReviewHeader();
    }
    return;
  }
  if (t.id === "sch_notif" && scheduleReviewState) { scheduleReviewState.notif = !!t.checked; updateScheduleReviewHeader(); return; }
  if (t.id === "sch_alarm" && scheduleReviewState) { scheduleReviewState.alarm = !!t.checked; return; }
  if (t.id === "sch_def_tm" && scheduleReviewState) { scheduleReviewState.defTime = t.value || "09:00"; return; }
  if (t.id === "sch_lead" && scheduleReviewState) { scheduleReviewState.lead = parseInt(t.value, 10) || 0; return; }
  if (t.id === "cinv_sel") {
    const em = t.value.trim().toLowerCase();
    selTeammate = em;
    const match = savedTeammates().find(m => m.email === em);
    if ($("cinv_em")) $("cinv_em").value = match ? match.email : "";
    if ($("cinv_nm")) $("cinv_nm").value = match ? match.name : "";
    if ($("cinv_del_btn")) $("cinv_del_btn").disabled = !match;
  }
});
document.addEventListener("keydown", e => {
  if (e.key === "Enter" && e.target.tagName === "INPUT") {
    if (e.target.closest && e.target.closest("#au")) {
      e.preventDefault();
      if (auReset) A.auresetok(); else A.ausub();
      return;
    }
    if (e.target.id === "cj_code") {
      e.preventDefault();
      A.cjoingo();
    }
  }
});
function flushAll() {
  flushPendingSharedDeletes().catch(() => {});
  if (sync) { sync.flush(); sync.setStatus(); }
  flushSharedPush().catch(() => {});
}
addEventListener("online", () => {
  flushAll();
  if (fb.mode === "server" && fb.settle) fb.settle().catch(() => {});
  if (gcalConnected()) runGcalSync({ pull: true }).catch(() => {});
});
addEventListener("offline", () => { if (sync) sync.setStatus(); });
if (typeof document !== "undefined") {
  document.addEventListener("paste", e => {
    const files = e.clipboardData && e.clipboardData.files;
    if (!files || !files.length) return;
    if (W.cur && $("ed") && $("ed").firstChild) {
      const shOpen = $("sh") && $("sh").classList.contains("o");
      if (!shOpen && !ddl) {
        e.preventDefault();
        addFilesToCurrentNote(files).catch(() => {});
        return;
      }
    }
    const sh = $("sh");
    if (!sh || !sh.classList.contains("o")) return;
    if ($("sch_f")) {
      e.preventDefault();
      const extraText = ($("sch_tx") && $("sch_tx").value.trim()) || "";
      if (!aiReady()) { W.toast("Add a free Gemini API key above to scan pasted schedule photos"); return; }
      W.toast("Reading pasted schedule photo…");
      parseScheduleFileObj(files[0], extraText).then(r => {
        if (r.tasks && r.tasks.length) openScheduleReviewSheet({ title: r.title, tasks: r.tasks, previews: r.previewUrl ? [r.previewUrl] : [] });
        else W.toast("No dated tasks found in that image.");
      }).catch(err => W.toast((err && err.message) || "Couldn’t read pasted image."));
      return;
    }
    if ($("imf")) {
      e.preventDefault();
      handleIncomingShare({ text: ($("imt") && $("imt").value.trim()) || "", files: [files[0]] });
    }
  });
  document.addEventListener("dragover", e => {
    if (W.cur && $("ed") && $("ed").firstChild && e.target.closest && e.target.closest("#ed")) {
      e.preventDefault();
      $("ed").firstChild.classList.add("dnd");
    }
  });
  document.addEventListener("dragleave", e => {
    if ($("ed") && $("ed").firstChild && (!e.relatedTarget || !e.relatedTarget.closest || !e.relatedTarget.closest("#ed"))) {
      $("ed").firstChild.classList.remove("dnd");
    }
  });
  document.addEventListener("drop", e => {
    const edBox = $("ed") && $("ed").firstChild;
    if (edBox) edBox.classList.remove("dnd");
    if (W.cur && edBox && e.target.closest && e.target.closest("#ed") && e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
      e.preventDefault();
      addFilesToCurrentNote(e.dataTransfer.files).catch(() => {});
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      flushAll();
    } else {
      flushAll();
      checkSharedInbox();
      if (gcalConnected() && Date.now() - lastGcalPull > 15000) runGcalSync({ pull: true }).catch(() => {});
    }
  });
}
addEventListener("pagehide", () => { flushAll(); });
addEventListener("beforeunload", () => { flushAll(); });
addEventListener("focus", () => {
  if (sync) { sync.flush(); sync.setStatus(); }
  if (gcalConnected() && Date.now() - lastGcalPull > 15000) runGcalSync({ pull: true }).catch(() => {});
});
setInterval(() => {
  if (gcalConnected() && (typeof document === "undefined" || !document.hidden)) runGcalSync({ pull: true }).catch(() => {});
}, 30000);
nat.initNative({
  onResume: () => {
    flushAll();
    checkSharedInbox();
    if (pendingShortcutAction) runShortcutAction(pendingShortcutAction);
    if ($("perm_sheet") && W.sheetOpen && W.sheetOpen()) {
      nat.refreshAllPerms().then(() => { if ($("perm_sheet")) W.fill(buildPermissionsSheetHtml()); }).catch(() => {});
    }
  },
  onShare: payload => {
    if (!payload) return;
    pendingSharePayload = payload;
    drainPendingShare();
    if (fb.configured && !user && mode !== "guest" && authReady) showGate();
  },
  onAction: act => runShortcutAction(act),
  onInviteUrl: url => handleInviteUrl(url),
  onBack: () => (W.handleBack ? W.handleBack() : false)
});
syncThemeBars();
if (typeof window !== "undefined" && "launchQueue" in window && window.launchQueue && typeof window.launchQueue.setConsumer === "function") {
  window.launchQueue.setConsumer(async launchParams => {
    if (!launchParams || !Array.isArray(launchParams.files) || !launchParams.files.length) return;
    const files = [];
    for (const handle of launchParams.files.slice(0, 3)) {
      try { files.push(await handle.getFile()); } catch {}
    }
    if (files.length) {
      pendingSharePayload = { files };
      drainPendingShare();
    }
  });
}
if (hasShareQuery || (typeof indexedDB !== "undefined")) checkSharedInbox();
if (fb.configured) fb.onUser(onUser); else { authReady = true; drainPendingShare(); maybeAutoPromptPermissions(); }
refreshWebPush();
if (gcalConnected()) setTimeout(() => { runGcalSync({ pull: true }).catch(() => {}); }, 800);
W.render();

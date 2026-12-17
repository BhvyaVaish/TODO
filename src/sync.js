// Local-first sync engine. Pure logic: all I/O goes through the injected adapter/storage,
// so it is tested against an in-memory fake (tests/sync.test.mjs).
export const COLS = ["tasks", "comps", "goals", "notes"];
const SKIP = { tasks: [], comps: [], goals: [], notes: ["ver"] };          // fields kept on-device only
export const SYNC_SET_KEYS = ["theme", "fs", "hap", "rem", "qh", "qs", "qe", "seen", "vault", "gcalIn"]; // settings that follow the account

function sortKeys(v) {
  if (Array.isArray(v)) return v.map(sortKeys);
  if (v && typeof v === "object") { const o = {}; Object.keys(v).sort().forEach(k => { o[k] = sortKeys(v[k]); }); return o; }
  return v;
}
const stable = v => JSON.stringify(sortKeys(v));
export function hash(s) { // cyrb53
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}
function clean(item, col) { // plain, Firestore-safe copy without bookkeeping/local-only fields
  const o = {};
  for (const k of Object.keys(item)) { if (k === "u" || k === "demo" || k === "deleted" || SKIP[col].includes(k)) continue; if (item[k] !== undefined) o[k] = item[k]; }
  return JSON.parse(JSON.stringify(o));
}
const hOf = (item, col) => hash(stable(clean(item, col)));
function metaOf(S) {
  const set = {}; SYNC_SET_KEYS.forEach(k => { if (S.set && S.set[k] !== undefined) set[k] = S.set[k]; });
  return { set, stats: S.stats || {}, focus: S.focus || {} };
}
function maxMerge(a, b) { const o = Object.assign({}, a); for (const k of Object.keys(b || {})) o[k] = Math.max(o[k] || 0, b[k] || 0); return o; }

export function createSync(o) {
  // o: { getS, persist, normalize, changed, adapter, storage, status, now? }
  const now = o.now || Date.now;
  let hasKnown = false, known = { tasks: {}, comps: {}, goals: {}, notes: {} }, metaKnown = "", uid = "", unsubs = [], merged = false, inflight = 0, pushTimer = null, chgTimer = null, stopped = true, lastErr = "";
  const key = () => "sk_known:" + uid;

  const setStatus = () => { if (!o.status) return; const online = o.online ? o.online() : true, ready = merged || hasKnown;
    o.status(stopped ? "off" : lastErr ? "error" : !online ? "offline" : (inflight || !ready) ? "syncing" : "synced", { pending: inflight }); };
  const saveKnown = () => { try { o.storage.set(key(), JSON.stringify({ known, metaKnown })); } catch (e) {} };
  const loadKnown = () => { try { const r = o.storage.get(key()); if (r) { const p = JSON.parse(r); known = Object.assign({ tasks: {}, comps: {}, goals: {}, notes: {} }, p.known); metaKnown = p.metaKnown || ""; return true; } } catch (e) {} return false; };
  const find = (S, col, id) => S[col].find(x => x.id === id);
  const send = (col, id, data) => { inflight++; setStatus(); Promise.resolve(o.adapter.set(col, id, data)).then(() => { lastErr = ""; }, e => { lastErr = String((e && e.message) || e); }).then(() => { inflight--; setStatus(); }); };
  const scheduleChanged = () => { clearTimeout(chgTimer); chgTimer = setTimeout(() => { o.changed && o.changed(); }, 50); };

  function fromRemote(col, r, local) { // build local object from remote doc
    const item = Object.assign({}, r); delete item.deleted;
    if (col === "notes") item.ver = (local && local.ver) || [];
    return item;
  }
  // apply a single remote doc using last-writer-wins; returns "applied" | "kept" | "repush"
  function applyOne(S, col, id, r, changedIds) {
    const l = find(S, col, id), lu = l ? (l.u || 0) : 0, ru = r.u || 0;
    const dirty = l ? known[col][id] !== hOf(l, col) : false;
    if (r.deleted) {
      if (!l) { delete known[col][id]; return "kept"; }
      if (dirty) return "kept";                       // local edits made after the last sync win over a delete
      if (ru >= lu) { S[col] = S[col].filter(x => x.id !== id); delete known[col][id]; return "applied"; }
      delete known[col][id]; return "repush";         // our copy is newer than the tombstone: assert it again
    }
    if (!l) { S[col].push(fromRemote(col, r, null)); changedIds.push(id); return "applied"; }
    const rh = hOf(r, col);
    if (rh === hOf(l, col)) { known[col][id] = rh; if (ru > lu) l.u = ru; return "kept"; }
    if (dirty) return "kept";                       // we have unsynced local edits: they'll be pushed with a newer u
    if (ru > lu) { S[col][S[col].indexOf(l)] = fromRemote(col, r, l); changedIds.push(id); return "applied"; }
    if (ru < lu) { delete known[col][id]; return "repush"; } // cloud regressed behind us: assert ours again
    return "kept";
  }
  function applyMeta(S, r) {
    if (!r) return;
    if ((r.u || 0) > (S.mu || 0)) { S.set = Object.assign(S.set || {}, r.set || {}); S.mu = r.u; }
    S.stats = maxMerge(S.stats, r.stats); S.focus = maxMerge(S.focus, r.focus);
    metaKnown = hash(stable({ set: r.set || {}, stats: r.stats || {}, focus: r.focus || {} }));
  }
  function applyBatch(col, docs) {
    const S = o.getS(); let any = false; const ids = [];
    if (col === "meta") { docs.forEach(d => { if (!d.pending && d.id === "main") { applyMeta(S, d.data); any = true; } }); }
    else docs.forEach(d => { if (d.pending) return; const res = applyOne(S, col, d.id, d.data, ids); if (res === "applied") any = true; });
    if (any) {
      o.normalize && o.normalize();
      ids.forEach(id => { const x = find(S, col, id); if (x) known[col][id] = hOf(x, col); });
      o.persist(); saveKnown(); scheduleChanged();
    }
    schedulePush(0);
  }

  function pushDirty() {
    if (stopped) return; const S = o.getS(); if (!merged && !hasKnown) return; let n = 0; const t = now();
    for (const col of COLS) {
      const ids = new Set();
      for (const it of S[col]) {
        if (it.demo) continue; ids.add(it.id);
        const h = hOf(it, col);
        if (known[col][it.id] !== h) { it.u = Math.max(t, (it.u || 0) + 1); known[col][it.id] = h; send(col, it.id, Object.assign(clean(it, col), { u: it.u, deleted: false })); n++; }
      }
      for (const id of Object.keys(known[col])) if (!ids.has(id)) { delete known[col][id]; send(col, id, { id, deleted: true, u: t }); n++; }
    }
    const m = metaOf(S), mh = hash(stable(m));
    if (mh !== metaKnown) { S.mu = Math.max(t, (S.mu || 0) + 1); metaKnown = mh; send("meta", "main", Object.assign({}, m, { u: S.mu })); n++; }
    if (n) { o.persist(); saveKnown(); }
  }
  function schedulePush(ms) { clearTimeout(pushTimer); pushTimer = setTimeout(pushDirty, ms == null ? 600 : ms); }

  async function initialMerge() {
    const S = o.getS();
    for (const col of COLS) S[col] = S[col].filter(x => !x.demo);
    const remote = {};
    for (const col of COLS.concat("meta")) remote[col] = await o.adapter.fetchAll(col); // throws when offline
    for (const col of COLS) { const ids = []; remote[col].forEach(d => { applyOne(S, col, d.id, d.data, ids); });
      o.normalize && o.normalize(); ids.forEach(id => { const x = find(S, col, id); if (x) known[col][id] = hOf(x, col); }); }
    const m = remote.meta.find(d => d.id === "main"); if (m) applyMeta(S, m.data);
    o.normalize && o.normalize(); o.persist(); saveKnown(); scheduleChanged();
  }

  async function start(newUid) {
    stop(); uid = newUid; stopped = false; lastErr = ""; merged = false;
    hasKnown = loadKnown(); setStatus();
    try { await initialMerge(); merged = true; }
    catch (e) { setStatus(); if (!hasKnown) { o.retryLater && o.retryLater(() => start(newUid)); return false; } }
    for (const col of COLS.concat("meta")) unsubs.push(o.adapter.listen(col, docs => applyBatch(col, docs), err => { lastErr = String((err && err.message) || err); setStatus(); }));
    pushDirty(); setStatus(); return true;
  }
  function stop() { unsubs.forEach(u => { try { u(); } catch (e) {} }); unsubs = []; clearTimeout(pushTimer); clearTimeout(chgTimer); stopped = true; merged = false; setStatus(); }
  function forget() { try { o.storage.set("sk_known:" + uid, ""); } catch (e) {} known = { tasks: {}, comps: {}, goals: {}, notes: {} }; metaKnown = ""; }
  return { start, stop, forget, saved: () => schedulePush(600), flush: pushDirty, setStatus, _known: () => known };
}

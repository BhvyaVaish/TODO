// Local-first sync engine. Pure logic: all I/O goes through the injected adapter/storage,
// so it is tested against an in-memory fake (tests/sync.test.mjs).
export const COLS = ["tasks", "comps", "goals", "notes"];
const SKIP = { tasks: [], comps: [], goals: [], notes: ["ver"] };          // fields kept on-device only
export const SYNC_SET_KEYS = ["theme", "fs", "hap", "rem", "qh", "qs", "qe", "seen", "vault", "gcalIn"]; // settings that follow the account
const MAX_CLOCK_SKEW_MS = 24 * 60 * 60 * 1000;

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
  return JSON.parse(JSON.stringify({ set, stats: S.stats || {}, focus: S.focus || {} }));
}
function maxMerge(a, b) { const o = Object.assign({}, a); for (const k of Object.keys(b || {})) o[k] = Math.max(o[k] || 0, b[k] || 0); return o; }
const emptyMap = () => ({ tasks: {}, comps: {}, goals: {}, notes: {} });

export function createSync(o) {
  // o: { getS, persist, normalize, changed, adapter, storage, status, now?, online?, retryLater? }
  const now = o.now || Date.now;
  let hasKnown = false, known = emptyMap(), knownU = emptyMap(), metaKnown = "", knownMetaU = 0;
  let pendingSet = emptyMap(), pendingDel = emptyMap(), pendingMeta = null, writeSeq = 0;
  let clockSkew = 0, uid = "", unsubs = [], merged = false, listenersAttached = false, inflight = 0;
  let pushTimer = null, chgTimer = null, retryTimer = null, retryCancel = null, retryDelay = 1500;
  let stopped = true, gen = 0, merging = null;
  let initErr = "", colErrs = {}, writeErrs = {};
  const activeWrites = new Set();
  const key = () => "sk_known:" + uid;

  const currentErr = () => {
    if (initErr) return initErr;
    const ck = Object.keys(colErrs);
    if (ck.length) return colErrs[ck[0]];
    const wk = Object.keys(writeErrs);
    if (wk.length) return writeErrs[wk[0]];
    return "";
  };
  const setStatus = () => {
    if (!o.status) return;
    const online = o.online ? o.online() : true, ready = merged || hasKnown, err = currentErr();
    o.status(
      stopped ? "off" : !online ? "offline" : err ? "error" : (inflight || !ready) ? "syncing" : "synced",
      { pending: inflight, error: err }
    );
  };
  const saveKnown = () => { try { o.storage.set(key(), JSON.stringify({ known, knownU, metaKnown, knownMetaU })); } catch (e) {} };
  const loadKnown = () => {
    try {
      const r = o.storage.get(key());
      if (r) {
        const p = JSON.parse(r);
        known = Object.assign(emptyMap(), p.known);
        knownU = Object.assign(emptyMap(), p.knownU);
        metaKnown = p.metaKnown || "";
        knownMetaU = Number(p.knownMetaU) || 0;
        return true;
      }
    } catch (e) {}
    return false;
  };
  const find = (S, col, id) => S[col].find(x => x.id === id);
  const noteRemoteU = ru => {
    if (!ru || typeof ru !== "number") return;
    const diff = ru - now();
    if (diff > clockSkew && diff <= MAX_CLOCK_SKEW_MS) clockSkew = diff;
  };
  const effNow = () => now() + clockSkew;

  function clearRetry() {
    clearTimeout(retryTimer);
    retryTimer = null;
    if (typeof retryCancel === "function") {
      try { retryCancel(); } catch (e) {}
    }
    retryCancel = null;
  }
  function scheduleRetry(fn) {
    if (stopped) return;
    const myGen = gen;
    const online = o.online ? o.online() : true;
    clearRetry();
    if (!online && o.retryLater) {
      retryCancel = o.retryLater(() => {
        retryCancel = null;
        if (!stopped && myGen === gen) fn();
      }) || null;
      return;
    }
    if (online) {
      const wait = retryDelay;
      retryDelay = Math.min(30000, retryDelay * 2);
      retryTimer = setTimeout(() => {
        retryTimer = null;
        if (!stopped && myGen === gen) fn();
      }, wait);
      if (retryTimer && typeof retryTimer === "object" && retryTimer.unref) retryTimer.unref();
    }
  }
  function scheduleWriteRetry() {
    const myGen = gen;
    scheduleRetry(() => { if (!stopped && myGen === gen) flush(); });
  }
  function sendWrite(col, id, data, onOk, onErr) {
    const myGen = gen;
    inflight++;
    setStatus();
    let reqP;
    try { reqP = Promise.resolve(o.adapter.set(col, id, data)); }
    catch (e) { reqP = Promise.reject(e); }
    const p = reqP.then(
      () => {
        if (stopped || myGen !== gen) return;
        delete writeErrs[col + "/" + id];
        if (!initErr && !Object.keys(writeErrs).length) { retryDelay = 1500; clearRetry(); }
        onOk && onOk();
      },
      e => {
        if (stopped || myGen !== gen) return;
        writeErrs[col + "/" + id] = String((e && e.message) || e);
        onErr && onErr();
        scheduleWriteRetry();
      }
    ).then(() => {
      inflight = Math.max(0, inflight - 1);
      if (!stopped && myGen === gen) setStatus();
    });
    activeWrites.add(p);
    p.finally(() => activeWrites.delete(p));
    return p;
  }
  const scheduleChanged = () => { clearTimeout(chgTimer); chgTimer = setTimeout(() => { o.changed && o.changed(); }, 50); };

  function fromRemote(col, r, local) { // build local object from remote doc
    const item = Object.assign({}, r); delete item.deleted;
    if (col === "notes") item.ver = (local && local.ver) || [];
    return item;
  }
  // apply a single remote doc using last-writer-wins; returns "applied" | "kept" | "repush"
  function applyOne(S, col, id, r, changedIds, stateFlags) {
    const l = find(S, col, id), lu = l ? (l.u || 0) : 0, ru = r.u || 0;
    noteRemoteU(ru);
    const hasKnownItem = Object.prototype.hasOwnProperty.call(known[col], id);
    const dirty = l ? known[col][id] !== hOf(l, col) : false;
    if (r.deleted) {
      if (!l) {
        if (hasKnownItem && (!pendingDel[col][id] || ru >= pendingDel[col][id].u)) {
          delete known[col][id]; delete knownU[col][id];
          if (stateFlags) stateFlags.knownDirty = true;
        }
        return "kept";
      }
      if (dirty) return "kept";                       // local edits made after the last sync win over a delete
      if (ru >= lu) {
        S[col] = S[col].filter(x => x.id !== id);
        delete known[col][id]; delete knownU[col][id];
        if (stateFlags) stateFlags.knownDirty = true;
        return "applied";
      }
      delete known[col][id]; delete knownU[col][id];
      if (stateFlags) stateFlags.knownDirty = true;
      return "repush";                                // our copy is newer than the tombstone: assert it again
    }
    if (!l) {
      if (hasKnownItem || pendingDel[col][id]) {
        // Local delete hasn't been confirmed by cloud yet; keep deleted so pushDirty sends the tombstone.
        return "kept";
      }
      S[col].push(fromRemote(col, r, null));
      knownU[col][id] = Math.max(knownU[col][id] || 0, ru);
      changedIds.push(id);
      return "applied";
    }
    const rh = hOf(r, col), lh = hOf(l, col);
    if (rh === lh) {
      if (known[col][id] !== rh || (knownU[col][id] || 0) < Math.max(ru, lu)) {
        if (stateFlags) stateFlags.knownDirty = true;
      }
      known[col][id] = rh;
      knownU[col][id] = Math.max(knownU[col][id] || 0, ru, lu);
      if (ru > lu) { l.u = ru; if (stateFlags) stateFlags.sDirty = true; }
      return "kept";
    }
    if (dirty) return "kept";                         // we have unsynced local edits: they'll be pushed with a newer u
    if (ru > lu || (ru === lu && rh > lh)) {
      S[col][S[col].indexOf(l)] = fromRemote(col, r, l);
      knownU[col][id] = Math.max(knownU[col][id] || 0, ru);
      changedIds.push(id);
      return "applied";
    }
    if (ru < lu || (ru === lu && rh < lh)) {
      delete known[col][id];
      if (stateFlags) stateFlags.knownDirty = true;
      return "repush";                                // cloud regressed behind us: assert ours again
    }
    return "kept";
  }
  function applyMeta(S, r) {
    if (!r) return;
    noteRemoteU(r.u || 0);
    const metaDirty = metaKnown && metaKnown !== hash(stable(metaOf(S)));
    if (!metaDirty && (r.u || 0) > (S.mu || 0)) { S.set = Object.assign(S.set || {}, r.set || {}); S.mu = r.u; }
    S.stats = maxMerge(S.stats, r.stats); S.focus = maxMerge(S.focus, r.focus);
    metaKnown = hash(stable(JSON.parse(JSON.stringify({ set: r.set || {}, stats: r.stats || {}, focus: r.focus || {} }))));
    knownMetaU = Math.max(knownMetaU, r.u || 0);
  }
  function applyBatch(col, docs) {
    if (stopped) return;
    const S = o.getS(); let any = false; const ids = [];
    const flags = { knownDirty: false, sDirty: false };
    const hasNonPending = !docs.length || docs.some(d => !d.pending);
    if (hasNonPending && colErrs[col]) { delete colErrs[col]; }
    if (col === "meta") {
      docs.forEach(d => { if (!d.pending && d.id === "main") { applyMeta(S, d.data); any = true; } });
    } else {
      docs.forEach(d => {
        if (d.pending) return;
        const res = applyOne(S, col, d.id, d.data, ids, flags);
        if (res === "applied") any = true;
      });
    }
    if (any) {
      o.normalize && o.normalize();
      ids.forEach(id => {
        const x = find(S, col, id);
        if (x) {
          known[col][id] = hOf(x, col);
          knownU[col][id] = Math.max(knownU[col][id] || 0, x.u || 0);
        }
      });
      o.persist(); saveKnown(); scheduleChanged();
    } else {
      if (flags.sDirty) o.persist();
      if (flags.knownDirty) saveKnown();
    }
    if (hasNonPending) {
      setStatus();
      if (docs.length) schedulePush(0);
    }
  }

  function pushDirty() {
    clearTimeout(pushTimer); pushTimer = null;
    if (stopped) return;
    const S = o.getS();
    if (!merged && !hasKnown) return;
    let n = 0;
    const t = effNow();
    for (const col of COLS) {
      const ids = new Set();
      for (const it of S[col]) {
        if (it.demo) continue;
        ids.add(it.id);
        const h = hOf(it, col);
        const ps = pendingSet[col][it.id];
        if (known[col][it.id] !== h && (!ps || ps.h !== h)) {
          const prevU = Math.max(it.u || 0, knownU[col][it.id] || 0);
          it.u = Math.max(t, prevU + 1);
          const seq = ++writeSeq;
          delete pendingDel[col][it.id];
          pendingSet[col][it.id] = { h, u: it.u, seq };
          const payload = Object.assign(clean(it, col), { u: it.u, deleted: false });
          const itemId = it.id;
          sendWrite(
            col,
            itemId,
            payload,
            () => {
              const curP = pendingSet[col][itemId];
              if (curP && curP.seq === seq) delete pendingSet[col][itemId];
              if (!pendingDel[col][itemId] || pendingDel[col][itemId].seq < seq) {
                known[col][itemId] = h;
                knownU[col][itemId] = Math.max(knownU[col][itemId] || 0, payload.u);
                saveKnown();
              }
              const curItem = find(o.getS(), col, itemId);
              if (curItem && hOf(curItem, col) !== h && !pendingSet[col][itemId]) schedulePush(0);
            },
            () => {
              const curP = pendingSet[col][itemId];
              if (curP && curP.seq === seq) delete pendingSet[col][itemId];
            }
          );
          n++;
        }
      }
      for (const id of Object.keys(known[col])) {
        if (!ids.has(id) && !pendingDel[col][id]) {
          const prevU = knownU[col][id] || 0;
          const delU = Math.max(t, prevU + 1);
          const seq = ++writeSeq;
          delete pendingSet[col][id];
          pendingDel[col][id] = { u: delU, seq };
          sendWrite(
            col,
            id,
            { id, deleted: true, u: delU },
            () => {
              const curP = pendingDel[col][id];
              if (curP && curP.seq === seq) delete pendingDel[col][id];
              if (!pendingSet[col][id] || pendingSet[col][id].seq < seq) {
                delete known[col][id];
                delete knownU[col][id];
                saveKnown();
              }
              const curItem = find(o.getS(), col, id);
              if (curItem && !pendingSet[col][id]) schedulePush(0);
            },
            () => {
              const curP = pendingDel[col][id];
              if (curP && curP.seq === seq) delete pendingDel[col][id];
            }
          );
          n++;
        }
      }
    }
    const m = metaOf(S), mh = hash(stable(m));
    if (mh !== metaKnown && (!pendingMeta || pendingMeta.h !== mh)) {
      const prevMu = Math.max(S.mu || 0, knownMetaU || 0);
      S.mu = Math.max(t, prevMu + 1);
      const seq = ++writeSeq;
      pendingMeta = { h: mh, u: S.mu, seq };
      const payload = Object.assign({}, m, { u: S.mu });
      sendWrite(
        "meta",
        "main",
        payload,
        () => {
          if (pendingMeta && pendingMeta.seq === seq) pendingMeta = null;
          metaKnown = mh;
          knownMetaU = Math.max(knownMetaU, payload.u);
          saveKnown();
          if (hash(stable(metaOf(o.getS()))) !== mh && !pendingMeta) schedulePush(0);
        },
        () => {
          if (pendingMeta && pendingMeta.seq === seq) pendingMeta = null;
        }
      );
      n++;
    }
    if (n) o.persist();
  }
  function schedulePush(ms) { clearTimeout(pushTimer); pushTimer = setTimeout(pushDirty, ms == null ? 600 : ms); }

  async function initialMerge() {
    const S = o.getS();
    for (const col of COLS) S[col] = S[col].filter(x => !x.demo);
    const remote = {};
    for (const col of COLS.concat("meta")) remote[col] = await o.adapter.fetchAll(col); // throws when offline
    for (const col of COLS) {
      const ids = [];
      const remoteIds = new Set();
      remote[col].forEach(d => {
        remoteIds.add(d.id);
        applyOne(S, col, d.id, d.data, ids);
      });
      // Self-heal stale local known entries for docs absent on server (e.g. failed prior writes)
      for (const id of Object.keys(known[col])) {
        if (!remoteIds.has(id)) {
          delete known[col][id];
          delete knownU[col][id];
        }
      }
      o.normalize && o.normalize();
      ids.forEach(id => {
        const x = find(S, col, id);
        if (x) {
          known[col][id] = hOf(x, col);
          knownU[col][id] = Math.max(knownU[col][id] || 0, x.u || 0);
        }
      });
    }
    const m = remote.meta.find(d => d.id === "main");
    if (m) applyMeta(S, m.data);
    else if (metaKnown) { metaKnown = ""; knownMetaU = 0; }
    o.normalize && o.normalize(); o.persist(); saveKnown(); scheduleChanged();
  }

  function attachListeners(myGen) {
    if (listenersAttached || stopped || myGen !== gen) return;
    listenersAttached = true;
    for (const col of COLS.concat("meta")) {
      unsubs.push(o.adapter.listen(
        col,
        docs => { if (!stopped && myGen === gen) applyBatch(col, docs); },
        err => { if (!stopped && myGen === gen) { colErrs[col] = String((err && err.message) || err); setStatus(); } }
      ));
    }
  }

  function runMerge(myGen) {
    if (stopped || myGen !== gen) return Promise.resolve(false);
    if (merging) return merging;
    merging = (async () => {
      try {
        await initialMerge();
        if (stopped || myGen !== gen) return false;
        merged = true;
        initErr = "";
        if (!Object.keys(writeErrs).length) { retryDelay = 1500; clearRetry(); }
        attachListeners(myGen);
        pushDirty();
        setStatus();
        return true;
      } catch (e) {
        if (stopped || myGen !== gen) return false;
        initErr = String((e && e.message) || e);
        if (hasKnown) {
          attachListeners(myGen);
          pushDirty();
        }
        scheduleRetry(() => {
          if (!stopped && myGen === gen && !merged) runMerge(myGen);
        });
        setStatus();
        return false;
      } finally {
        merging = null;
      }
    })();
    return merging;
  }

  async function start(newUid) {
    stop();
    uid = newUid; stopped = false; merged = false; listenersAttached = false;
    initErr = ""; colErrs = {}; writeErrs = {}; retryDelay = 1500;
    const myGen = gen;
    hasKnown = loadKnown(); setStatus();
    return runMerge(myGen);
  }
  function flush() {
    clearTimeout(pushTimer); pushTimer = null;
    if (stopped) return Promise.resolve();
    const myGen = gen;
    const online = o.online ? o.online() : true;
    if (!merged && !hasKnown) {
      if (!online) { setStatus(); return Promise.resolve(); }
      return runMerge(myGen).then(() => Promise.all(Array.from(activeWrites)));
    }
    if (!merged && hasKnown && online) {
      return runMerge(myGen).then(() => {
        if (!stopped && myGen === gen) pushDirty();
        return Promise.all(Array.from(activeWrites));
      });
    }
    pushDirty();
    return Promise.all(Array.from(activeWrites));
  }
  function stop() {
    gen++;
    clearRetry();
    unsubs.forEach(u => { try { u(); } catch (e) {} });
    unsubs = []; listenersAttached = false; merging = null;
    clearTimeout(pushTimer); pushTimer = null; clearTimeout(chgTimer); chgTimer = null;
    pendingSet = emptyMap(); pendingDel = emptyMap(); pendingMeta = null;
    initErr = ""; colErrs = {}; writeErrs = {};
    inflight = 0; stopped = true; merged = false; setStatus();
  }
  function forget() {
    try { o.storage.set("sk_known:" + uid, ""); } catch (e) {}
    known = emptyMap(); knownU = emptyMap(); metaKnown = ""; knownMetaU = 0;
  }
  return { start, stop, forget, saved: () => schedulePush(600), flush, setStatus, _known: () => known };
}

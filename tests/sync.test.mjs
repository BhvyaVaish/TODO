import { createSync, COLS } from "../src/sync.js";
import { FakeCloud } from "./fake.mjs";
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL:", m); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const blank = () => ({ tasks: [], comps: [], goals: [], notes: [], stats: {}, focus: {}, set: { theme: "auto", rem: "09:00", pin: "1234", aiKey: "SECRET" } });
function device(cloud, uid, S, storage) {
  const c = cloud.adapter(uid); const st = { S, store: storage || new Map(), changes: 0, statuses: [] };
  st.sync = createSync({ getS: () => st.S, persist() {}, normalize() {}, changed() { st.changes++; }, adapter: c.adapter, online: () => c.online,
    status: s => st.statuses.push(s), storage: { get: k => st.store.get(k) || null, set: (k, v) => st.store.set(k, v) } });
  st.c = c; return st;
}
const t = (id, x) => Object.assign({ id, t: id, done: false }, x || {});
(async () => {
  const cloud = new FakeCloud();
  // 1. A signs in with local data, cloud empty -> uploaded (demo items excluded, secrets excluded)
  const A = device(cloud, "u1", Object.assign(blank(), { tasks: [t("t1"), t("t2"), t("d1", { demo: 1 })], notes: [{ id: "n1", title: "N", body: "b", ver: [{ at: 1 }] }] }));
  await A.sync.start("u1"); await sleep(5);
  ok(Object.keys(cloud.docs).filter(k => k.includes("/tasks/")).length === 2, "A uploaded 2 tasks (demo skipped)");
  ok(!cloud.docs["u1/tasks/d1"], "demo not uploaded");
  ok(!("ver" in cloud.docs["u1/notes/n1"]), "note version history stays on device");
  const meta = cloud.docs["u1/meta/main"]; ok(meta && meta.set.theme === "auto" && !("pin" in meta.set) && !("aiKey" in meta.set), "meta excludes pin and AI key");
  // 2. B signs in empty (with demo data) -> receives A's data, demo dropped
  const B = device(cloud, "u1", Object.assign(blank(), { tasks: [t("dB", { demo: 1 })] }));
  await B.sync.start("u1"); await sleep(5);
  ok(B.S.tasks.map(x => x.id).sort().join() === "t1,t2", "B got A's tasks, dropped demo: " + B.S.tasks.map(x => x.id));
  ok(B.S.notes[0] && B.S.notes[0].title === "N", "B got note");
  // 3. edit on A -> B
  A.S.tasks[0].t = "Edited"; A.sync.flush(); await sleep(70);
  ok(B.S.tasks.find(x => x.id === "t1").t === "Edited", "edit propagates A->B");
  ok(B.changes === undefined || B.changes > 0, "B notified");
  // 4. new item on B -> A
  B.S.tasks.push(t("t3")); B.sync.flush(); await sleep(70);
  ok(A.S.tasks.some(x => x.id === "t3"), "add propagates B->A");
  // 5. delete on A -> B
  A.S.tasks = A.S.tasks.filter(x => x.id !== "t2"); A.sync.flush(); await sleep(70);
  ok(!B.S.tasks.some(x => x.id === "t2"), "delete propagates (tombstone)");
  ok(cloud.docs["u1/tasks/t2"].deleted === true, "tombstone stored");
  // 6. no echo loop: after settling, nothing re-pushed
  const w0 = JSON.stringify(cloud.docs); await sleep(900); ok(JSON.stringify(cloud.docs) === w0, "no echo loop / no spurious writes");
  // 7. restart persistence: same local data + stored known => no writes
  const before = JSON.stringify(cloud.docs);
  const A2 = device(cloud, "u1", JSON.parse(JSON.stringify(A.S)), A.store); await A2.sync.start("u1"); await sleep(5); A2.sync.flush(); await sleep(20);
  ok(JSON.stringify(cloud.docs) === before, "restart does not rewrite unchanged docs");
  A2.sync.stop();
  // 8. offline edit then reconnect, with newer edit made elsewhere in the meantime (conflict): later edit must win everywhere
  B.c.online = false; B.S.tasks.find(x => x.id === "t1").t = "B offline (older)"; B.sync.flush(); await sleep(5);
  await sleep(5); A.S.tasks.find(x => x.id === "t1").t = "A newer"; A.sync.flush(); await sleep(70);
  B.c.flush(); await sleep(80); A.sync.flush(); await sleep(900);
  const final = [A.S, B.S].map(S => S.tasks.find(x => x.id === "t1").t), cl = cloud.docs["u1/tasks/t1"].t;
  ok(final[0] === final[1] && final[1] === cl, "conflict converges: A=" + final[0] + " B=" + final[1] + " cloud=" + cl);
  ok(final[0] === "A newer", "latest edit wins");
  // 9. offline status + pending
  B.c.online = false; B.S.tasks.push(t("t9")); B.sync.flush(); await sleep(5);
  ok(B.statuses[B.statuses.length - 1] === "offline", "status offline: " + B.statuses[B.statuses.length - 1]);
  B.c.online = true; B.c.flush(); await sleep(30); ok(A.S.tasks.some(x => x.id === "t9"), "offline add syncs after reconnect");
  // 10. different user isolation
  const C = device(cloud, "u2", blank()); await C.sync.start("u2"); await sleep(5); ok(C.S.tasks.length === 0, "other account sees nothing");
  // 11. first sign-in offline (no known): must not push or clobber
  const D = device(cloud, "u1", Object.assign(blank(), { tasks: [t("guest1")] })); D.c.online = false; let retried = false; D.sync = createSync({ getS: () => D.S, persist() {}, normalize() {}, changed() {}, adapter: D.c.adapter, online: () => false, storage: { get: () => null, set() {} }, retryLater: () => { retried = true; } });
  await D.sync.start("u1"); D.sync.flush(); await sleep(20); ok(retried && !cloud.docs["u1/tasks/guest1"], "offline first sign-in waits instead of pushing");
  // 12. meta merge: stats take per-day max
  A.S.stats = { "2026-01-01": 3 }; B.S.stats = { "2026-01-01": 5, "2026-01-02": 1 }; B.c.online = true;
  A.sync.flush(); B.sync.flush(); await sleep(900); A.sync.flush(); B.sync.flush(); await sleep(100);
  ok(A.S.stats["2026-01-01"] === 5 && B.S.stats["2026-01-02"] === 1, "stats merge by max: " + JSON.stringify(A.S.stats));
  // 13. undo (restore deleted item) resurrects it
  A.S.tasks = A.S.tasks.filter(x => x.id !== "t3"); A.sync.flush(); await sleep(70); ok(!B.S.tasks.some(x => x.id === "t3"), "deleted before undo");
  A.S.tasks.push(t("t3", { t: "back" })); A.sync.flush(); await sleep(70); ok(B.S.tasks.some(x => x.id === "t3" && x.t === "back"), "restored item resurrects");

  // 14. startup initialMerge error surfaces "error" status, does not lie "synced", and flush() retries
  let allowInit = false;
  const E = { S: Object.assign(blank(), { tasks: [t("e1")] }), store: new Map(), statuses: [] };
  const ec = cloud.adapter("u_err");
  const errAdapter = {
    fetchAll: async col => { if (!allowInit) throw new Error("permission-denied"); return ec.adapter.fetchAll(col); },
    listen: ec.adapter.listen,
    set: ec.adapter.set
  };
  E.sync = createSync({
    getS: () => E.S, persist() {}, normalize() {}, changed() {},
    adapter: errAdapter, online: () => true,
    status: (s, i) => E.statuses.push({ s, err: i && i.error }),
    storage: { get: k => E.store.get(k) || null, set: (k, v) => E.store.set(k, v) }
  });
  const okInit = await E.sync.start("u_err");
  ok(okInit === false && E.statuses[E.statuses.length - 1].s === "error" && /permission-denied/.test(E.statuses[E.statuses.length - 1].err), "startup failure surfaces error status");
  ok(!cloud.docs["u_err/tasks/e1"], "failed startup does not push before merge");
  allowInit = true;
  await E.sync.flush(); await sleep(20);
  ok(!!cloud.docs["u_err/tasks/e1"] && E.statuses[E.statuses.length - 1].s === "synced", "flush() retries failed startup merge and syncs");
  E.sync.stop();

  // 15. failed write does NOT mark known synced; other succeeding writes don't mask failure; retry + failed delete works
  let failTaskWrite = true;
  const F = { S: Object.assign(blank(), { tasks: [t("f1"), t("f2")] }), store: new Map(), statuses: [] };
  const fc = cloud.adapter("u_fail");
  const failAdapter = {
    fetchAll: fc.adapter.fetchAll,
    listen: fc.adapter.listen,
    set: async (col, id, data) => {
      if (col === "tasks" && id === "f1" && failTaskWrite) throw new Error("write-rejected");
      return fc.adapter.set(col, id, data);
    }
  };
  F.sync = createSync({
    getS: () => F.S, persist() {}, normalize() {}, changed() {},
    adapter: failAdapter, online: () => true,
    status: s => F.statuses.push(s),
    storage: { get: k => F.store.get(k) || null, set: (k, v) => F.store.set(k, v) }
  });
  await F.sync.start("u_fail"); await sleep(20);
  ok(!cloud.docs["u_fail/tasks/f1"] && !!cloud.docs["u_fail/tasks/f2"], "f2 saved while f1 failed");
  ok(F.statuses[F.statuses.length - 1] === "error", "error status preserved even though f2/meta succeeded: " + F.statuses[F.statuses.length - 1]);
  ok(!F.sync._known().tasks.f1, "failed write not marked in known");
  failTaskWrite = false;
  await F.sync.flush(); await sleep(20);
  ok(!!cloud.docs["u_fail/tasks/f1"] && F.statuses[F.statuses.length - 1] === "synced", "flush() retries failed write and turns synced");

  // Failed delete must keep item deleted locally (even if snapshot/merge runs) and retry tombstone on flush()
  failTaskWrite = true;
  F.S.tasks = F.S.tasks.filter(x => x.id !== "f1");
  await F.sync.flush(); await sleep(20);
  ok(cloud.docs["u_fail/tasks/f1"].deleted !== true && F.statuses[F.statuses.length - 1] === "error", "failed delete leaves error status");
  // Simulate second device/restart merge before delete succeeds: f1 must NOT resurrect
  const F_re = { S: JSON.parse(JSON.stringify(F.S)), store: F.store, statuses: [] };
  const fcRe = cloud.adapter("u_fail");
  F.sync.stop();
  failTaskWrite = false;
  F_re.sync = createSync({
    getS: () => F_re.S, persist() {}, normalize() {}, changed() {},
    adapter: fcRe.adapter, online: () => true,
    status: s => F_re.statuses.push(s),
    storage: { get: k => F_re.store.get(k) || null, set: (k, v) => F_re.store.set(k, v) }
  });
  await F_re.sync.start("u_fail"); await sleep(20);
  ok(!F_re.S.tasks.some(x => x.id === "f1") && cloud.docs["u_fail/tasks/f1"].deleted === true, "failed local delete does not resurrect on restart and pushes tombstone");
  F_re.sync.stop();

  // 16. self-healing stale sk_known when localStorage claims synced but cloud lacks the doc
  const healStore = new Map();
  const healTask = t("h1", { t: "Poisoned" });
  const temp = device(cloud, "u_heal", Object.assign(blank(), { tasks: [healTask] }), healStore);
  await temp.sync.start("u_heal"); await sleep(10); temp.sync.stop();
  delete cloud.docs["u_heal/tasks/h1"]; // simulate doc missing in cloud while sk_known still remembers h1
  const H = device(cloud, "u_heal", Object.assign(blank(), { tasks: [healTask] }), healStore);
  await H.sync.start("u_heal"); await sleep(20);
  ok(!!cloud.docs["u_heal/tasks/h1"] && cloud.docs["u_heal/tasks/h1"].t === "Poisoned", "initialMerge self-heals stale sk_known and uploads missing doc");
  H.sync.stop();

  // 17. clock skew: ahead device creates item, slower device deletes it -> delete wins instead of resurrecting
  const skewBase = Date.now();
  const scFast = cloud.adapter("u_skew"), scSlow = cloud.adapter("u_skew");
  const Fast = { S: Object.assign(blank(), { tasks: [t("sk1", { t: "From fast clock" })] }), store: new Map() };
  const Slow = { S: blank(), store: new Map() };
  Fast.sync = createSync({ getS: () => Fast.S, persist() {}, normalize() {}, changed() {}, adapter: scFast.adapter, now: () => skewBase + 600000, storage: { get: k => Fast.store.get(k) || null, set: (k, v) => Fast.store.set(k, v) } });
  Slow.sync = createSync({ getS: () => Slow.S, persist() {}, normalize() {}, changed() {}, adapter: scSlow.adapter, now: () => skewBase, storage: { get: k => Slow.store.get(k) || null, set: (k, v) => Slow.store.set(k, v) } });
  await Fast.sync.start("u_skew"); await sleep(20);
  await Slow.sync.start("u_skew"); await sleep(20);
  ok(Slow.S.tasks.some(x => x.id === "sk1"), "slow-clock device received item from fast-clock device");
  Slow.S.tasks = Slow.S.tasks.filter(x => x.id !== "sk1");
  await Slow.sync.flush(); await sleep(80);
  ok(cloud.docs["u_skew/tasks/sk1"].deleted === true && !Fast.S.tasks.some(x => x.id === "sk1") && !Slow.S.tasks.some(x => x.id === "sk1"), "delete from slower clock propagates and stays deleted on faster clock");
  Fast.sync.stop(); Slow.sync.stop();

  console.log("sync tests pass", pass, "fail", fail); process.exit(fail ? 1 : 0);
})();

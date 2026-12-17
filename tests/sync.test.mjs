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
  console.log("sync tests pass", pass, "fail", fail); process.exit(fail ? 1 : 0);
})();

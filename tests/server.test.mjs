import http from "node:http";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createApp } from "../server/app.js";
import { createSync } from "../src/sync.js";
import { extractMetadataFromHtml, isPrivateIp } from "../server/scraper.js";
import { generateVapidKeys, encryptWebPushPayload, buildVapidAuthHeader } from "../server/push.js";
import { gcalEventIdForKey, buildWantedGcalEvents, syncGoogleCalendar, formatGcalError } from "../src/gcal.js";
import { buildUserIcs } from "../server/ics.js";
import { parseIcsEvents, extractPdfFallbackText, normalizeAiMeta } from "../src/share.js";
import vercelExtractHandler from "../api/extract-url.js";
import vercelPushHandler from "../api/push.js";

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL:", m); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function reqJson(base, p, { method = "GET", token = "", body = null, headers = {} } = {}) {
  const res = await fetch(base + p, {
    method,
    headers: Object.assign(
      { "Content-Type": "application/json" },
      token ? { Authorization: "Bearer " + token } : {},
      headers
    ),
    body: body != null ? JSON.stringify(body) : undefined
  });
  let data = null;
  try { data = await res.json(); } catch {}
  return { status: res.status, data, res };
}

function makeHttpAdapter(base, token, clientId) {
  let sseReq = null;
  let sseReadyResolve = null;
  const sseReady = new Promise(r => { sseReadyResolve = r; });
  const listeners = new Map();
  return {
    sseReady,
    fetchAll: async col => {
      const r = await reqJson(base, "/api/sync/" + encodeURIComponent(col), { token });
      if (r.status !== 200) throw new Error("fetchAll failed: " + r.status);
      return r.data.docs || [];
    },
    listen: (col, cb) => {
      let set = listeners.get(col);
      if (!set) { set = new Set(); listeners.set(col, set); }
      set.add(cb);
      if (!sseReq) {
        const u = new URL(base + "/api/sync/events?token=" + encodeURIComponent(token) + "&clientId=" + encodeURIComponent(clientId));
        sseReq = http.get(u, res => {
          let buf = "";
          res.on("data", chunk => {
            buf += chunk.toString("utf8");
            let idx;
            while ((idx = buf.indexOf("\n\n")) >= 0) {
              const raw = buf.slice(0, idx);
              buf = buf.slice(idx + 2);
              const evLine = raw.split("\n").find(l => l.startsWith("event:"));
              const dataLine = raw.split("\n").find(l => l.startsWith("data:"));
              const evName = evLine ? evLine.slice(6).trim() : "";
              if (evName === "ready" && sseReadyResolve) { sseReadyResolve(); sseReadyResolve = null; }
              if (evName === "doc" && dataLine) {
                const msg = JSON.parse(dataLine.slice(5).trim());
                const s = listeners.get(msg.col);
                if (s) s.forEach(fn => fn([{ id: msg.id, data: msg.data, pending: false }]));
              }
            }
          });
        });
      }
      return () => {
        set.delete(cb);
        if (!set.size) listeners.delete(col);
        if (!listeners.size && sseReq) { sseReq.destroy(); sseReq = null; }
      };
    },
    set: async (col, id, data) => {
      const r = await reqJson(base, `/api/sync/${encodeURIComponent(col)}/${encodeURIComponent(id)}`, {
        method: "PUT",
        token,
        body: data,
        headers: { "X-Client-Id": clientId }
      });
      if (r.status !== 200) throw new Error("set failed: " + r.status);
    }
  };
}

(async () => {
  const testVapid = generateVapidKeys();
  const pushDeliveries = [];
  const { server, runPushTick } = createApp({
    dbPath: ":memory:",
    distDir: path.resolve(process.cwd(), "dist"),
    geminiApiKey: "SERVER_KEY_TEST",
    vapidPublicKey: testVapid.publicKey,
    vapidPrivateKey: testVapid.privateKey,
    vapidSubject: "mailto:test@todo.local",
    exposeResetCode: true,
    fetchImpl: async (url, init) => {
      if (String(url).startsWith("https://push.test/")) {
        pushDeliveries.push({ url: String(url), headers: init.headers, body: Buffer.from(init.body) });
        return { ok: true, status: 201 };
      }
      if (String(url).includes("generativelanguage.googleapis.com")) {
        const body = JSON.parse(init.body);
        const parts = body.contents[0].parts || [];
        if (parts.some(p => p.inlineData)) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              candidates: [{ content: { parts: [{ text: JSON.stringify({ type: "competition", kind: "competition", name: "PosterHack 2030", organizer: "ACM", location: "Main Auditorium", prize: "50000", fee: "0", dates: [{ label: "Submission", date: "2030-07-15" }] }) }] } }]
            })
          };
        }
        return {
          ok: true,
          status: 200,
          json: async () => ({
            candidates: [{ content: { parts: [{ text: "Server AI says hi to: " + parts[0].text }] } }]
          })
        };
      }
      return {
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "text/html" }),
        text: async () => `
          <html><head>
            <title>BuildFest 2030</title>
            <meta property="og:site_name" content="DevClub">
          </head><body>
            <h1>BuildFest 2030</h1>
            <p>Registration closes on 10 May 2030</p>
            <p>Final submission deadline: 2030-05-25</p>
            <p>Prize pool: ₹50,000</p>
          </body></html>`
      };
    }
  });

  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address();
  const base = `http://127.0.0.1:${addr.port}`;

  try {
    // 1. Health & Static
    const h = await reqJson(base, "/api/health");
    ok(h.status === 200 && h.data.ok === true && h.data.aiServerConfigured === true, "health endpoint reports server ready + AI configured");
    const idxRes = await fetch(base + "/");
    ok(idxRes.status === 200 && (await idxRes.text()).includes("<title>TODO</title>"), "serves built dist/index.html");
    const manRes = await fetch(base + "/manifest.webmanifest");
    const manJson = await manRes.json();
    ok(manRes.status === 200 && manJson.short_name === "TODO" && manJson.icons.some(i => i.sizes === "192x192") && manJson.icons.some(i => i.sizes === "512x512"), "serves valid PWA manifest with 192 & 512 icons");
    const swRes = await fetch(base + "/sw.js");
    ok(swRes.status === 200 && (swRes.headers.get("cache-control") || "").includes("no-cache"), "serves PWA service worker with no-cache");
    const icRes = await fetch(base + "/icons/icon-192.png");
    ok(icRes.status === 200 && (icRes.headers.get("content-type") || "").includes("image/png"), "serves PNG PWA icon");

    // 2. Auth lifecycle
    const bad = await reqJson(base, "/api/auth/signup", { method: "POST", body: { email: "nope", password: "123" } });
    ok(bad.status === 400 && bad.data.code === "auth/invalid-email", "rejects invalid email");

    const s1 = await reqJson(base, "/api/auth/signup", { method: "POST", body: { email: "alice@example.com", password: "secret12" } });
    ok(s1.status === 201 && s1.data.token && s1.data.user.email === "alice@example.com" && s1.data.user.calToken, "signup creates user + token + calToken");

    const dup = await reqJson(base, "/api/auth/signup", { method: "POST", body: { email: "alice@example.com", password: "secret12" } });
    ok(dup.status === 409 && dup.data.code === "auth/email-already-in-use", "rejects duplicate signup");

    const badLogin = await reqJson(base, "/api/auth/login", { method: "POST", body: { email: "alice@example.com", password: "wrong" } });
    ok(badLogin.status === 401 && badLogin.data.code === "auth/invalid-credential", "rejects wrong password");

    const l1 = await reqJson(base, "/api/auth/login", { method: "POST", body: { email: "alice@example.com", password: "secret12" } });
    ok(l1.status === 200 && l1.data.token, "login succeeds");
    const tokA = l1.data.token;

    const me = await reqJson(base, "/api/auth/me", { token: tokA });
    ok(me.status === 200 && me.data.user.email === "alice@example.com", "/api/auth/me validates token");

    // 3. Two-device real HTTP + SSE sync
    const devA = { S: { tasks: [{ id: "t1", t: "Draft pitch", date: "2030-05-01", done: false }], comps: [{ id: "c1", name: "HackX", status: "Registered", ms: [{ id: "m1", type: "Submission", date: "2030-05-15", done: false }] }], goals: [{ id: "g1", kind: "short", t: "Finish slides", due: "2030-05-10", prog: 20, ms: [] }], notes: [], stats: { "2030-05-01": 2 }, focus: {}, set: { theme: "dark" } }, store: new Map() };
    const syncA = createSync({
      getS: () => devA.S, persist() {}, normalize() {}, changed() {},
      adapter: makeHttpAdapter(base, tokA, "devA"),
      storage: { get: k => devA.store.get(k) || null, set: (k, v) => devA.store.set(k, v) }
    });
    await syncA.start(s1.data.user.uid);

    const devB = { S: { tasks: [], comps: [], goals: [], notes: [], stats: {}, focus: {}, set: {} }, store: new Map(), changes: 0 };
    const adpB = makeHttpAdapter(base, tokA, "devB");
    const syncB = createSync({
      getS: () => devB.S, persist() {}, normalize() {}, changed() { devB.changes++; },
      adapter: adpB,
      storage: { get: k => devB.store.get(k) || null, set: (k, v) => devB.store.set(k, v) }
    });
    await syncB.start(s1.data.user.uid);
    await adpB.sseReady;
    ok(devB.S.tasks.some(t => t.id === "t1" && t.t === "Draft pitch"), "device B downloads initial state from SQLite backend");
    ok(devB.S.set.theme === "dark" && devB.S.stats["2030-05-01"] === 2, "device B receives synced meta + stats");

    // Live SSE push A -> B
    devA.S.tasks[0].t = "Draft pitch v2";
    syncA.flush();
    await sleep(150);
    ok(devB.S.tasks.find(t => t.id === "t1").t === "Draft pitch v2", "SSE pushes edit from device A to device B in real time");

    // 4. Live .ics calendar feed
    const icsRes = await fetch(base + "/api/calendar/" + encodeURIComponent(s1.data.user.calToken) + ".ics");
    const icsText = await icsRes.text();
    ok(icsRes.status === 200 && icsText.includes("BEGIN:VCALENDAR") && icsText.includes("HackX") && icsText.includes("Goal due: Finish slides"), "live .ics feed includes milestones and goals");

    // 5. Account isolation
    const s2 = await reqJson(base, "/api/auth/signup", { method: "POST", body: { email: "bob@example.com", password: "secret99" } });
    const bobTasks = await reqJson(base, "/api/sync/tasks", { token: s2.data.token });
    ok(bobTasks.status === 200 && bobTasks.data.docs.length === 0, "second user cannot see first user's data");

    // 6. URL extraction & SSRF guard
    ok(isPrivateIp("127.0.0.1") && isPrivateIp("10.0.0.1") && isPrivateIp("192.168.1.5") && isPrivateIp("169.254.169.254") && !isPrivateIp("8.8.8.8"), "SSRF IP classifier blocks private/link-local ranges");
    const ssrf = await reqJson(base, "/api/extract-url", { method: "POST", body: { url: "http://127.0.0.1:8080/secret" } });
    ok(ssrf.status === 500 && /not allowed|private/i.test(ssrf.data.error), "blocks localhost/private URL scraping");

    const ext = await reqJson(base, "/api/extract-url", { method: "POST", body: { url: "https://example.com/buildfest", today: "2030-05-01" } });
    ok(ext.status === 200 && ext.data.name === "BuildFest 2030" && ext.data.organizer === "DevClub" && ext.data.dates.length === 2, "extracts competition title, organizer and dates from HTML");

    const metaDirect = extractMetadataFromHtml('<script type="application/ld+json">{"@type":"Event","name":"CodeCup","startDate":"2030-06-01","endDate":"2030-06-05"}</script>', "https://codecup.org", "2030-05-01");
    ok(metaDirect.name === "CodeCup" && metaDirect.dates.length === 2, "parses JSON-LD Event dates");

    // 7. Server-side AI proxy
    const aiNoAuth = await reqJson(base, "/api/ai/chat", { method: "POST", body: { user: "hello" } });
    ok(aiNoAuth.status === 401, "AI proxy requires signed-in user");
    const aiOk = await reqJson(base, "/api/ai/chat", { method: "POST", token: tokA, body: { user: "plan my day", context: "Today is 2030-05-01", history: [], tools: [] } });
    ok(aiOk.status === 200 && /Server AI says hi/.test(aiOk.data.text), "server AI proxy calls Gemini when configured");

    // 8. Shared team competitions & invites (Alice <-> Bob)
    const tokB = s2.data.token;
    const shCreate = await reqJson(base, "/api/shared", {
      method: "POST",
      token: tokA,
      body: { id: "comp_team_1", data: { name: "SIH 2030", status: "Registered", ms: [{ id: "m_sih", type: "Submission", date: "2030-06-01", done: false }], chk: [], subs: [], team: ["Alice", "Bob"] } }
    });
    ok(shCreate.status === 201 && /^SK-/.test(shCreate.data.comp.inviteCode) && shCreate.data.comp.members.length === 1, "creates shared team competition with invite code");

    const invSend = await reqJson(base, "/api/shared/comp_team_1/invite", { method: "POST", token: tokA, body: { email: "bob@example.com" } });
    ok(invSend.status === 201, "sends direct email invite to teammate");

    const bobShared0 = await reqJson(base, "/api/shared", { token: tokB });
    ok(bobShared0.status === 200 && bobShared0.data.invites.length === 1 && bobShared0.data.invites[0].compName === "SIH 2030", "teammate sees pending invite");

    const bobAcc = await reqJson(base, `/api/shared/invites/${bobShared0.data.invites[0].id}/respond`, { method: "POST", token: tokB, body: { accept: true } });
    ok(bobAcc.status === 200 && bobAcc.data.accepted === true && bobAcc.data.comp.members.length === 2, "teammate accepts invite and joins team");

    // Non-member (Charlie) cannot read/update Alice & Bob's shared comp
    const s3 = await reqJson(base, "/api/auth/signup", { method: "POST", body: { email: "charlie@example.com", password: "secret99" } });
    const charlieEdit = await reqJson(base, "/api/shared/comp_team_1", { method: "PUT", token: s3.data.token, body: { data: { name: "Hacked" } } });
    ok(charlieEdit.status === 403, "non-member blocked from editing shared competition");

    // Bob pushes milestone update -> persisted for Alice
    const bobEdit = await reqJson(base, "/api/shared/comp_team_1", {
      method: "PUT",
      token: tokB,
      body: { data: { name: "SIH 2030 Finals", status: "In progress", ms: [{ id: "m_sih", type: "Submission", date: "2030-06-01", done: true }], u: Date.now() + 5000 } }
    });
    ok(bobEdit.status === 200 && bobEdit.data.comp.data.name === "SIH 2030 Finals", "teammate edit updates shared competition");
    const aliceList = await reqJson(base, "/api/shared", { token: tokA });
    ok(aliceList.data.comps[0].data.ms[0].done === true, "owner sees teammate milestone update");

    const bobLeave = await reqJson(base, "/api/shared/comp_team_1/leave", { method: "DELETE", token: tokB });
    ok(bobLeave.status === 200, "member can leave team competition");
    const aliceDelShare = await reqJson(base, "/api/shared/comp_team_1", { method: "DELETE", token: tokA });
    ok(aliceDelShare.status === 200, "owner can stop sharing competition");

    // 9. Change password revokes old token, reset password, delete account
    const chp = await reqJson(base, "/api/auth/change-password", { method: "POST", token: tokA, body: { oldPassword: "secret12", newPassword: "newsecret12" } });
    ok(chp.status === 200 && chp.data.token && chp.data.token !== tokA, "change-password issues new token");
    const oldMe = await reqJson(base, "/api/auth/me", { token: tokA });
    ok(oldMe.status === 401, "old token revoked after password change");

    const rr = await reqJson(base, "/api/auth/reset-request", { method: "POST", body: { email: "alice@example.com" } });
    ok(rr.status === 200 && rr.data.resetCode, "reset-request issues code");
    const rc = await reqJson(base, "/api/auth/reset-confirm", { method: "POST", body: { resetCode: rr.data.resetCode, newPassword: "resetpw123" } });
    ok(rc.status === 200 && rc.data.token, "reset-confirm updates password and logs in");

    syncA.stop();
    syncB.stop();

    const del = await reqJson(base, "/api/auth/account", { method: "DELETE", token: rc.data.token });
    ok(del.status === 200, "delete account succeeds");
    const afterDel = await reqJson(base, "/api/auth/me", { token: rc.data.token });
    ok(afterDel.status === 401, "deleted account token is invalid");

    // 10. Vercel serverless handler (api/extract-url.js)
    const callVercel = async (method, body) => {
      let out = "", status = 0; const hdrs = {};
      await vercelExtractHandler(
        { method, body },
        { setHeader(k, v) { hdrs[k] = v; }, set statusCode(s) { status = s; }, get statusCode() { return status; }, end(s) { out = s || ""; } }
      );
      return { status, body: out ? JSON.parse(out) : null, hdrs };
    };
    const vGet = await callVercel("GET");
    ok(vGet.status === 405, "vercel extract-url rejects GET");
    const vEmpty = await callVercel("POST", {});
    ok(vEmpty.status === 400, "vercel extract-url rejects empty url");
    const vSsrf = await callVercel("POST", { url: "http://127.0.0.1:9000" });
    ok(vSsrf.status === 400 && /private/i.test(vSsrf.body.error), "vercel extract-url enforces SSRF guard");

    // 11. Web Push VAPID + RFC 8291 encryption & server dispatch
    const rcvEcdh = crypto.createECDH("prime256v1");
    rcvEcdh.generateKeys();
    const rcvPub = rcvEcdh.getPublicKey(null, "uncompressed");
    const rcvAuth = crypto.randomBytes(16);
    const clientSub = { endpoint: "https://push.test/sub/1", keys: { p256dh: rcvPub.toString("base64url"), auth: rcvAuth.toString("base64url") } };
    const pushCipher = encryptWebPushPayload(clientSub, { title: "WebPush", body: "Alarm works!" });
    // Decrypt independently using RFC 8291 aes128gcm receiver rules
    const salt = pushCipher.subarray(0, 16);
    const asPubLen = pushCipher.readUInt8(20);
    const asPub = pushCipher.subarray(21, 21 + asPubLen);
    const encData = pushCipher.subarray(21 + asPubLen);
    const sharedSec = rcvEcdh.computeSecret(asPub);
    const ikm = Buffer.from(crypto.hkdfSync("sha256", sharedSec, rcvAuth, Buffer.concat([Buffer.from("WebPush: info\0"), rcvPub, asPub]), 32));
    const cek = Buffer.from(crypto.hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: aes128gcm\0"), 16));
    const nonce = Buffer.from(crypto.hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: nonce\0"), 12));
    const dcipher = crypto.createDecipheriv("aes-128-gcm", cek, nonce);
    dcipher.setAuthTag(encData.subarray(encData.length - 16));
    const plainPadded = Buffer.concat([dcipher.update(encData.subarray(0, encData.length - 16)), dcipher.final()]);
    const decrypted = JSON.parse(plainPadded.subarray(0, plainPadded.lastIndexOf(0x02)).toString("utf8"));
    ok(decrypted.title === "WebPush" && decrypted.body === "Alarm works!", "RFC 8291 aes128gcm Web Push payload decrypts cleanly with receiver P-256 key");

    const vapidHdr = buildVapidAuthHeader({ endpoint: clientSub.endpoint, publicKey: testVapid.publicKey, privateKey: testVapid.privateKey, subject: "mailto:test@todo.local" });
    ok(/^vapid t=[^.]+\.[^.]+\.[^,]+, k=/.test(vapidHdr), "VAPID ES256 Authorization header well-formed");

    const pCfg = await reqJson(base, "/api/push/config");
    ok(pCfg.status === 200 && pCfg.data.enabled === true && pCfg.data.publicKey === testVapid.publicKey, "GET /api/push/config exposes VAPID public key");

    const sPush = await reqJson(base, "/api/auth/signup", { method: "POST", body: { email: "push@example.com", password: "secret99" } });
    const pSub = await reqJson(base, "/api/push/subscribe", { method: "POST", token: sPush.data.token, body: { subscription: clientSub, tzOffset: 0 } });
    ok(pSub.status === 201 && pSub.data.ok === true, "POST /api/push/subscribe saves client subscription");

    const pTest = await reqJson(base, "/api/push/test", { method: "POST", token: sPush.data.token, body: {} });
    ok(pTest.status === 200 && pTest.data.sent === 1 && pushDeliveries.length === 1 && /^vapid t=/.test(pushDeliveries[0].headers.Authorization), "POST /api/push/test delivers encrypted Web Push");

    const nowMs = Date.now();
    await reqJson(base, "/api/sync/tasks/ptask1", { method: "PUT", token: sPush.data.token, body: { id: "ptask1", t: "Submit demo", rem: 1, remAt: nowMs - 2000, nf: 0, done: false, u: nowMs } });
    const pushedCount = await runPushTick(nowMs);
    ok(pushedCount === 1 && pushDeliveries.length === 2, "runPushTick delivers due reminder alert automatically in background");

    // Vercel push handler (without env VAPID keys)
    const callVercelPush = async (method, urlPath, body) => {
      let out = "", status = 0; const hdrs = {};
      await vercelPushHandler(
        { method, url: urlPath, body },
        { setHeader(k, v) { hdrs[k] = v; }, set statusCode(s) { status = s; }, get statusCode() { return status; }, end(s) { out = s || ""; } }
      );
      return { status, body: out ? JSON.parse(out) : null };
    };
    const vpCfg = await callVercelPush("GET", "/api/push?action=config");
    const vpNoKeys = await callVercelPush("POST", "/api/push?action=test", { subscription: clientSub });
    ok(vpCfg.status === 200 && vpNoKeys.status === 503, "vercel push handler returns config & 503 when VAPID env vars are unset");

    // 12. Real-time Google Calendar Sync (push + pull edits + external meeting import + ICS timed tasks)
    ok(/^[a-v0-9]{10,40}$/.test(gcalEventIdForKey("t:abc123")), "gcalEventIdForKey emits valid base32hex ID");
    const fakeStore = new Map();
    const gcalFetch = async (url, init = {}) => {
      const u = new URL(String(url));
      const m = (init.method || "GET").toUpperCase();
      if (m === "GET" && u.pathname.endsWith("/events")) {
        const priv = u.searchParams.get("privateExtendedProperty");
        let items = Array.from(fakeStore.values());
        if (priv === "todoSource=todo") items = items.filter(x => x.extendedProperties?.private?.todoSource === "todo");
        return { ok: true, status: 200, json: async () => ({ items }) };
      }
      if (m === "POST" && u.pathname.endsWith("/events")) {
        const b = JSON.parse(init.body);
        const ev = Object.assign({ status: "confirmed", updated: "2030-05-01T10:00:00Z" }, b);
        fakeStore.set(ev.id, ev);
        return { ok: true, status: 200, json: async () => ev };
      }
      if (m === "PATCH" && u.pathname.includes("/events/")) {
        const id = decodeURIComponent(u.pathname.split("/events/")[1]);
        const curEv = fakeStore.get(id);
        if (!curEv) return { ok: false, status: 404, json: async () => ({ error: { message: "Not found" } }) };
        const upd = Object.assign({}, curEv, JSON.parse(init.body), { updated: "2030-05-01T10:05:00Z" });
        fakeStore.set(id, upd);
        return { ok: true, status: 200, json: async () => upd };
      }
      if (m === "DELETE" && u.pathname.includes("/events/")) {
        const id = decodeURIComponent(u.pathname.split("/events/")[1]);
        fakeStore.delete(id);
        return { ok: true, status: 204 };
      }
      return { ok: false, status: 404, json: async () => ({ error: { message: "Unhandled" } }) };
    };
    const S_gc = {
      tasks: [
        { id: "gt1", t: "Design review", date: "2030-05-10", time: "14:00", dur: 45, done: false, rep: "", u: 100 },
        { id: "gt_rep", t: "Water", date: "2030-05-10", time: "08:00", rep: "daily", done: false }
      ],
      comps: [{ id: "gc1", name: "HackFinals", status: "Registered", time: "18:00", loc: "Main Hall", ms: [{ id: "gm1", type: "Demo", date: "2030-05-12", done: false }], u: 100 }],
      goals: [{ id: "gg1", t: "Ship v2", kind: "short", due: "2030-05-20", paused: 0, prog: 20, ms: [], u: 100 }]
    };
    const gc1 = await syncGoogleCalendar({ S: S_gc, token: "TOK_GC", map: {}, pull: true, timeZone: "Asia/Kolkata", fetchImpl: gcalFetch, now: () => 500 });
    ok(gc1.pushed === 3 && fakeStore.size === 3 && fakeStore.get(gcalEventIdForKey("t:gt1")).start.dateTime === "2030-05-10T14:00:00", "pushes timed task, milestone, and goal to Google Calendar");

    // Simulate editing task directly inside Google Calendar -> pulled back into TODO
    const gidT1 = gcalEventIdForKey("t:gt1");
    fakeStore.set(gidT1, Object.assign({}, fakeStore.get(gidT1), {
      start: { dateTime: "2030-05-11T16:30:00", timeZone: "Asia/Kolkata" },
      end: { dateTime: "2030-05-11T17:30:00", timeZone: "Asia/Kolkata" },
      updated: "2030-05-01T11:00:00Z"
    }));
    // Also add an external Google Calendar meeting -> imported into TODO tasks
    fakeStore.set("ext_meet_1", {
      id: "ext_meet_1",
      summary: "Mentor Call",
      status: "confirmed",
      start: { dateTime: "2030-05-10T11:00:00+05:30" },
      end: { dateTime: "2030-05-10T11:30:00+05:30" },
      hangoutLink: "https://meet.google.com/abc-def"
    });
    const gc2 = await syncGoogleCalendar({ S: S_gc, token: "TOK_GC", map: gc1.map, pull: true, importMeetings: true, timeZone: "Asia/Kolkata", fetchImpl: gcalFetch, now: () => 600 });
    ok(gc2.localChanged === true && S_gc.tasks[0].date === "2030-05-11" && S_gc.tasks[0].time === "16:30", "pulls rescheduled event date/time from Google Calendar back into TODO");
    ok(S_gc.tasks.some(t => t.gcalExtId === "ext_meet_1" && t.t === "Mentor Call" && t.time === "11:00"), "imports external Google Calendar meetings into TODO");

    // Mark task done in TODO -> deletes event from Google Calendar
    S_gc.tasks[0].done = true;
    const gc3 = await syncGoogleCalendar({ S: S_gc, token: "TOK_GC", map: gc2.map, pull: false, timeZone: "Asia/Kolkata", fetchImpl: gcalFetch, now: () => 700 });
    ok(gc3.deleted === 1 && !fakeStore.has(gidT1), "completing task in TODO deletes event from Google Calendar");

    ok(/Calendar API/i.test(formatGcalError({ status: 403, message: "Calendar API has not been used" })) && /expired/i.test(formatGcalError({ status: 401, message: "Invalid" })), "formats Google Calendar API errors clearly");

    const icsOut = buildUserIcs([
      { col: "tasks", data: { id: "it1", t: "Pitch rehearsal", date: "2030-05-10", time: "14:00", dur: 45, done: false } },
      { col: "comps", data: { name: "CodeFest", status: "Registered", time: "10:00", loc: "Hall A", ms: [{ id: "im1", type: "Final", date: "2030-05-12", done: false }] } }
    ]);
    ok(/Pitch rehearsal/.test(icsOut) && /DTSTART:20300510T140000/.test(icsOut) && /REFRESH-INTERVAL;VALUE=DURATION:PT5M/.test(icsOut), "buildUserIcs includes timed tasks and refresh hints");

    // 13. PWA Share Target manifest + SW + server multimodal file extraction + ICS/PDF helpers
    const manShare = await (await fetch(base + "/manifest.webmanifest")).json();
    ok(manShare.share_target && manShare.share_target.action === "./share-target" && manShare.share_target.method === "POST" && manShare.share_target.enctype === "multipart/form-data" && Array.isArray(manShare.share_target.params.files) && Array.isArray(manShare.file_handlers), "manifest declares PWA share_target (POST multipart with files) and file_handlers");
    const swSrc = fs.readFileSync(path.resolve(process.cwd(), "public/sw.js"), "utf8");
    ok(/share-target/.test(swSrc) && /todo-share-db/.test(swSrc), "sw.js handles share-target POST and stores payload in IndexedDB");

    const parsedIcs = parseIcsEvents("BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nSUMMARY:Hack Summit\r\nDTSTART:20300810T153000\r\nLOCATION:Room 101\r\nDESCRIPTION:Bring laptop https://hacksummit.dev\r\nEND:VEVENT\r\nEND:VCALENDAR");
    ok(parsedIcs.length === 1 && parsedIcs[0].name === "Hack Summit" && parsedIcs[0].time === "15:30" && parsedIcs[0].location === "Room 101" && parsedIcs[0].link === "https://hacksummit.dev" && parsedIcs[0].dates[0].date === "2030-08-10", "parseIcsEvents extracts event details from .ics files");

    const pdfFb = extractPdfFallbackText(Buffer.from("%PDF-1.4\n(Smart Campus Hackathon 2030) Tj\n/URI (https://campus.dev/hack)\n%%EOF", "latin1"));
    ok(/Smart Campus Hackathon/.test(pdfFb.text) && pdfFb.urls[0] === "https://campus.dev/hack", "extractPdfFallbackText extracts text and URI links from PDF");

    const normMeta = normalizeAiMeta({ type: "event", name: "AI Talk", time: "9:30", dates: [{ label: "Event", date: "2030-09-01" }] });
    ok(normMeta.kind === "event" && normMeta.time === "09:30" && normMeta.dates.length === 1, "normalizeAiMeta normalizes time and dates cleanly");

    const extFileNoAuth = await reqJson(base, "/api/ai/extract-file", { method: "POST", body: { base64: "QQ==", mimeType: "image/png" } });
    ok(extFileNoAuth.status === 401, "/api/ai/extract-file requires authentication");
    const extFileOk = await reqJson(base, "/api/ai/extract-file", { method: "POST", token: tokB, body: { name: "poster.png", mimeType: "image/png", base64: "iVBORw0KGgo=", today: "2030-05-01" } });
    ok(extFileOk.status === 200 && extFileOk.data.name === "PosterHack 2030" && extFileOk.data.dates[0].date === "2030-07-15", "/api/ai/extract-file extracts competition metadata from poster via server AI");
  } finally {
    await new Promise(resolve => server.close(resolve));
  }

  console.log("server tests pass", pass, "fail", fail);
  process.exit(fail ? 1 : 0);
})();

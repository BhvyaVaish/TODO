import { getVapidConfig, sendWebPush } from "../server/push.js";

function sendJson(res, status, data) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(data));
}

async function readBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  return raw ? JSON.parse(raw) : {};
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    return res.end();
  }

  const vapid = getVapidConfig();
  const u = new URL(req.url || "/api/push", "http://localhost");
  const action = u.searchParams.get("action") || "";

  if (req.method === "GET") {
    return sendJson(res, 200, {
      enabled: vapid.enabled,
      publicKey: vapid.publicKey || "",
      serverless: true
    });
  }

  if (req.method === "POST") {
    try {
      const body = await readBody(req);
      const act = action || body.action || "subscribe";
      if (act === "test") {
        if (!vapid.enabled) {
          return sendJson(res, 503, { error: "Web Push requires VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY env vars." });
        }
        const sub = body.subscription;
        if (!sub || !sub.endpoint || !sub.keys) {
          return sendJson(res, 400, { error: "Valid PushSubscription is required." });
        }
        const payload = body.payload || {
          title: "Sidekick Push Test",
          body: "Background Web Push notifications are active.",
          url: "./?tab=today",
          tag: "sk-test"
        };
        const r = await sendWebPush(sub, payload, vapid);
        return sendJson(res, r.ok ? 200 : 502, { ok: r.ok, status: r.status });
      }
      if (!body.subscription || !body.subscription.endpoint) {
        return sendJson(res, 400, { error: "Push subscription endpoint required." });
      }
      return sendJson(res, 200, { ok: true, serverless: true });
    } catch (err) {
      return sendJson(res, 400, { error: (err && err.message) || "Push request failed." });
    }
  }

  if (req.method === "DELETE") {
    return sendJson(res, 200, { ok: true });
  }

  return sendJson(res, 405, { error: "Method not allowed" });
}

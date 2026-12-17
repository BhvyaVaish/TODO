import http from "node:http";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { openDb, VALID_COLS } from "./db.js";
import { createAuthService, normalizeEmail, validateEmail } from "./auth.js";
import { scrapeCompetitionUrl } from "./scraper.js";
import { buildUserIcs } from "./ics.js";
import { askGemini, testKey, DEFAULT_MODEL } from "../src/ai.js";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8"
};

const MAX_BODY_BYTES = 2 * 1024 * 1024;

function json(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  res.end(payload);
}

async function readJsonBody(req) {
  let size = 0;
  const chunks = [];
  for await (const ch of req) {
    size += ch.length;
    if (size > MAX_BODY_BYTES) {
      const err = new Error("Payload too large");
      err.status = 413;
      throw err;
    }
    chunks.push(ch);
  }
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    const err = new Error("Invalid JSON body");
    err.status = 400;
    throw err;
  }
}

function bearerToken(req, url) {
  const auth = req.headers.authorization || "";
  if (auth.startsWith("Bearer ")) return auth.slice(7).trim();
  return url.searchParams.get("token") || "";
}

export function createApp(options = {}) {
  const dbPath = options.dbPath || process.env.SIDEKICK_DB_PATH || path.resolve(process.cwd(), "server/data/sidekick.db");
  const distDir = options.distDir || path.resolve(process.cwd(), "dist");
  const serverGeminiKey = options.geminiApiKey !== undefined ? options.geminiApiKey : (process.env.GEMINI_API_KEY || "");
  const serverGeminiModel = options.geminiModel || process.env.GEMINI_MODEL || DEFAULT_MODEL;
  const fetchImpl = options.fetchImpl || fetch;

  const db = openDb(dbPath);
  const auth = createAuthService(db);

  // Active SSE clients by userId: Set<{ res, clientId }>
  const sseClients = new Map();
  // Lightweight in-memory rate limit bucket: key -> { count, resetAt }
  const rateBuckets = new Map();

  function rateLimit(key, limit, windowMs) {
    const now = Date.now();
    const b = rateBuckets.get(key);
    if (!b || b.resetAt < now) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      return true;
    }
    b.count++;
    return b.count <= limit;
  }

  function broadcastUserEvent(userId, eventName, payload, sourceClientId) {
    const set = sseClients.get(userId);
    if (!set || !set.size) return;
    const msg = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const c of set) {
      if (sourceClientId && c.clientId === sourceClientId) continue;
      try { c.res.write(msg); } catch { /* closed */ }
    }
  }

  function broadcastDoc(userId, col, id, data, sourceClientId) {
    broadcastUserEvent(userId, "doc", { col, id, data, clientId: sourceClientId || "" }, sourceClientId);
  }

  function broadcastShared(memberUids, eventName, payload, sourceClientId) {
    for (const uid of memberUids) {
      broadcastUserEvent(uid, eventName, payload, sourceClientId);
    }
  }

  function generateInviteCode() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let code = "SK-";
    const bytes = crypto.randomBytes(6);
    for (let i = 0; i < 6; i++) code += chars[bytes[i] % chars.length];
    return code;
  }

  const heartbeat = setInterval(() => {
    for (const set of sseClients.values()) {
      for (const c of set) {
        try { c.res.write(": ping\n\n"); } catch { /* closed */ }
      }
    }
  }, 25000);
  if (heartbeat.unref) heartbeat.unref();

  function applyCors(req, res) {
    const origin = req.headers.origin;
    if (origin) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type, X-Client-Id");
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
    }
    res.setHeader("X-Content-Type-Options", "nosniff");
  }

  function serveStatic(req, res, pathname) {
    const rel = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
    const safeRel = path.normalize(rel).replace(/^(\.\.[/\\])+/, "");
    let filePath = path.join(distDir, safeRel);
    if (!filePath.startsWith(distDir)) {
      res.writeHead(403);
      return res.end("Forbidden");
    }
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      const idx = path.join(distDir, "index.html");
      if (fs.existsSync(idx) && !pathname.startsWith("/api/")) {
        filePath = idx;
      } else {
        res.writeHead(404);
        return res.end("Not found");
      }
    }
    const ext = path.extname(filePath).toLowerCase();
    const baseName = path.basename(filePath).toLowerCase();
    const noCache = ext === ".html" || baseName === "sw.js" || ext === ".webmanifest";
    res.writeHead(200, {
      "Content-Type": MIME[ext] || "application/octet-stream",
      "Cache-Control": noCache ? "no-cache" : "public, max-age=86400"
    });
    fs.createReadStream(filePath).pipe(res);
  }

  const server = http.createServer(async (req, res) => {
    applyCors(req, res);
    if (req.method === "OPTIONS") {
      res.writeHead(204);
      return res.end();
    }

    const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    const pathname = url.pathname;
    const ip = req.socket?.remoteAddress || "local";

    try {
      // ---- Health ----
      if (req.method === "GET" && pathname === "/api/health") {
        return json(res, 200, {
          ok: true,
          mode: "self-hosted",
          version: "1.0.0",
          aiServerConfigured: !!serverGeminiKey,
          time: Date.now()
        });
      }

      // ---- Auth ----
      if (req.method === "POST" && pathname === "/api/auth/signup") {
        if (!rateLimit(`auth:${ip}`, 30, 60_000)) return json(res, 429, { error: "Too many attempts. Wait a minute and try again." });
        const body = await readJsonBody(req);
        const r = auth.signup(body);
        if (r.error) return json(res, r.status, { error: r.error, code: r.code });
        return json(res, 201, { user: r.user, token: r.token });
      }

      if (req.method === "POST" && pathname === "/api/auth/login") {
        if (!rateLimit(`auth:${ip}`, 30, 60_000)) return json(res, 429, { error: "Too many attempts. Wait a minute and try again." });
        const body = await readJsonBody(req);
        const r = auth.login(body);
        if (r.error) return json(res, r.status, { error: r.error, code: r.code });
        return json(res, 200, { user: r.user, token: r.token });
      }

      if (req.method === "POST" && pathname === "/api/auth/logout") {
        auth.logout(bearerToken(req, url));
        return json(res, 200, { ok: true });
      }

      if (req.method === "GET" && pathname === "/api/auth/me") {
        const user = auth.authenticate(bearerToken(req, url));
        if (!user) return json(res, 401, { error: "Unauthorized" });
        return json(res, 200, { user });
      }

      if (req.method === "POST" && pathname === "/api/auth/change-password") {
        const user = auth.authenticate(bearerToken(req, url));
        if (!user) return json(res, 401, { error: "Unauthorized" });
        const body = await readJsonBody(req);
        const r = auth.changePassword(user.uid, body);
        if (r.error) return json(res, r.status, { error: r.error, code: r.code });
        return json(res, 200, { user: r.user, token: r.token });
      }

      if (req.method === "POST" && pathname === "/api/auth/reset-request") {
        if (!rateLimit(`reset:${ip}`, 15, 60_000)) return json(res, 429, { error: "Too many attempts. Wait a minute." });
        const body = await readJsonBody(req);
        const r = auth.requestReset(body.email);
        const exposeCode = options.exposeResetCode !== undefined ? options.exposeResetCode : process.env.NODE_ENV !== "production";
        return json(res, 200, {
          ok: true,
          ...(exposeCode && r.resetCode ? { resetCode: r.resetCode } : {})
        });
      }

      if (req.method === "POST" && pathname === "/api/auth/reset-confirm") {
        const body = await readJsonBody(req);
        const r = auth.confirmReset(body);
        if (r.error) return json(res, r.status, { error: r.error });
        return json(res, 200, { user: r.user, token: r.token });
      }

      if (req.method === "DELETE" && pathname === "/api/auth/account") {
        const user = auth.authenticate(bearerToken(req, url));
        if (!user) return json(res, 401, { error: "Unauthorized" });
        auth.deleteAccount(user.uid);
        const set = sseClients.get(user.uid);
        if (set) {
          for (const c of set) { try { c.res.end(); } catch {} }
          sseClients.delete(user.uid);
        }
        return json(res, 200, { ok: true });
      }

      // ---- Live Calendar Feed (token in URL) ----
      if (req.method === "GET" && pathname.startsWith("/api/calendar/") && pathname.endsWith(".ics")) {
        const calToken = decodeURIComponent(pathname.slice("/api/calendar/".length, -4));
        const userRow = db.users.byCalToken(calToken);
        if (!userRow) {
          res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
          return res.end("Calendar not found");
        }
        const icsText = buildUserIcs(db.items.listActiveAll(userRow.id));
        res.writeHead(200, {
          "Content-Type": "text/calendar; charset=utf-8",
          "Content-Disposition": 'inline; filename="sidekick.ics"',
          "Cache-Control": "no-cache"
        });
        return res.end(icsText);
      }

      // ---- SSE Sync Stream ----
      if (req.method === "GET" && pathname === "/api/sync/events") {
        const user = auth.authenticate(bearerToken(req, url));
        if (!user) return json(res, 401, { error: "Unauthorized" });
        const clientId = url.searchParams.get("clientId") || "";
        res.writeHead(200, {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          "Connection": "keep-alive"
        });
        res.write(`event: ready\ndata: ${JSON.stringify({ uid: user.uid })}\n\n`);
        let set = sseClients.get(user.uid);
        if (!set) { set = new Set(); sseClients.set(user.uid, set); }
        const client = { res, clientId };
        set.add(client);
        req.on("close", () => {
          set.delete(client);
          if (!set.size) sseClients.delete(user.uid);
        });
        return;
      }

      // ---- Sync Collection & Item Endpoints ----
      if (pathname.startsWith("/api/sync/")) {
        const user = auth.authenticate(bearerToken(req, url));
        if (!user) return json(res, 401, { error: "Unauthorized" });
        const parts = pathname.slice("/api/sync/".length).split("/").map(decodeURIComponent);
        const col = parts[0];
        if (!VALID_COLS.includes(col)) return json(res, 400, { error: "Invalid collection" });

        if (req.method === "GET" && parts.length === 1) {
          return json(res, 200, { docs: db.items.listCol(user.uid, col) });
        }

        if (req.method === "PUT" && parts.length === 2 && parts[1]) {
          const docId = parts[1];
          const body = await readJsonBody(req);
          if (!body || typeof body !== "object" || Array.isArray(body)) {
            return json(res, 400, { error: "Invalid document payload" });
          }
          const incomingU = Number(body.u) || 0;
          const existing = db.items.getOne(user.uid, col, docId);
          // Enforce monotonic LWW on server: ignore stale overwrites only if strictly older
          if (existing && existing.u > incomingU) {
            return json(res, 200, { ok: true, doc: existing.data, conflict: "kept_newer" });
          }
          db.items.put(user.uid, col, docId, body);
          const clientId = String(req.headers["x-client-id"] || "");
          broadcastDoc(user.uid, col, docId, body, clientId);
          return json(res, 200, { ok: true, doc: body });
        }

        return json(res, 404, { error: "Not found" });
      }

      // ---- Shared Team Competitions & Invites ----
      if (pathname === "/api/shared" && req.method === "GET") {
        const user = auth.authenticate(bearerToken(req, url));
        if (!user) return json(res, 401, { error: "Unauthorized" });
        const comps = db.shared.listForUser(user.uid);
        const invites = db.shared.listPendingForEmail(user.email);
        return json(res, 200, { comps, invites });
      }

      if (pathname === "/api/shared" && req.method === "POST") {
        const user = auth.authenticate(bearerToken(req, url));
        if (!user) return json(res, 401, { error: "Unauthorized" });
        const body = await readJsonBody(req);
        const compData = body && body.data;
        if (!compData || typeof compData !== "object" || Array.isArray(compData)) {
          return json(res, 400, { error: "Competition data is required." });
        }
        const id = String((body.id || compData.id || "")).trim() || ("sc_" + crypto.randomUUID().replace(/-/g, "").slice(0, 14));
        const existing = db.shared.get(id);
        if (existing) {
          if (!db.shared.isMember(id, user.uid)) return json(res, 403, { error: "Not a member of this shared competition." });
          return json(res, 200, { comp: existing });
        }
        let inviteCode = generateInviteCode();
        while (db.shared.byCode(inviteCode)) inviteCode = generateInviteCode();
        const now = Date.now();
        const u = Math.max(now, Number(compData.u) || 0);
        const comp = db.shared.create({
          id,
          inviteCode,
          ownerUid: user.uid,
          ownerEmail: user.email,
          data: Object.assign({}, compData, { id, u }),
          u,
          now
        });
        return json(res, 201, { comp });
      }

      if (pathname === "/api/shared/join" && req.method === "POST") {
        const user = auth.authenticate(bearerToken(req, url));
        if (!user) return json(res, 401, { error: "Unauthorized" });
        const body = await readJsonBody(req);
        const rawCode = String(body.code || "").trim().toUpperCase();
        const m = rawCode.match(/SK-[A-Z0-9]{4,10}/);
        const code = m ? m[0] : rawCode;
        if (!code) return json(res, 400, { error: "Enter a valid invite code." });
        const comp = db.shared.byCode(code);
        if (!comp) return json(res, 404, { error: "No shared competition matches that invite code." });
        const updated = db.shared.addMember(comp.sharedId, user.uid, user.email, "member");
        const clientId = String(req.headers["x-client-id"] || "");
        broadcastShared(updated.members.map(x => x.uid), "shared", { comp: updated }, clientId);
        return json(res, 200, { comp: updated });
      }

      if (pathname.startsWith("/api/shared/invites/") && pathname.endsWith("/respond") && req.method === "POST") {
        const user = auth.authenticate(bearerToken(req, url));
        if (!user) return json(res, 401, { error: "Unauthorized" });
        const inviteId = decodeURIComponent(pathname.slice("/api/shared/invites/".length, -"/respond".length));
        const inv = db.shared.getInvite(inviteId);
        if (!inv || inv.invitee_email !== user.email) return json(res, 404, { error: "Invite not found." });
        if (inv.status !== "pending") return json(res, 400, { error: "Invite already handled." });
        const body = await readJsonBody(req);
        const accept = !!body.accept;
        db.shared.setInviteStatus(inviteId, accept ? "accepted" : "declined");
        if (!accept) return json(res, 200, { ok: true, accepted: false });
        const comp = db.shared.addMember(inv.shared_id, user.uid, user.email, "member");
        const clientId = String(req.headers["x-client-id"] || "");
        if (comp) broadcastShared(comp.members.map(x => x.uid), "shared", { comp }, clientId);
        return json(res, 200, { ok: true, accepted: true, comp });
      }

      if (pathname.startsWith("/api/shared/")) {
        const user = auth.authenticate(bearerToken(req, url));
        if (!user) return json(res, 401, { error: "Unauthorized" });
        const parts = pathname.slice("/api/shared/".length).split("/").map(decodeURIComponent);
        const sharedId = parts[0];
        if (!sharedId) return json(res, 404, { error: "Not found" });

        if (parts.length === 1 && req.method === "PUT") {
          const comp = db.shared.get(sharedId);
          if (!comp) return json(res, 404, { error: "Shared competition not found." });
          if (!db.shared.isMember(sharedId, user.uid)) return json(res, 403, { error: "Not a member." });
          const body = await readJsonBody(req);
          const data = body && body.data;
          if (!data || typeof data !== "object" || Array.isArray(data)) return json(res, 400, { error: "Invalid competition data." });
          const now = Date.now();
          const incomingU = Number(data.u) || now;
          if (comp.u > incomingU) return json(res, 200, { comp, conflict: "kept_newer" });
          const updated = db.shared.updateData(sharedId, Object.assign({}, data, { id: sharedId, u: incomingU }), incomingU, now);
          const clientId = String(req.headers["x-client-id"] || "");
          broadcastShared(updated.members.map(x => x.uid), "shared", { comp: updated }, clientId);
          return json(res, 200, { comp: updated });
        }

        if (parts.length === 2 && parts[1] === "invite" && req.method === "POST") {
          const comp = db.shared.get(sharedId);
          if (!comp) return json(res, 404, { error: "Shared competition not found." });
          if (!db.shared.isMember(sharedId, user.uid)) return json(res, 403, { error: "Not a member." });
          const body = await readJsonBody(req);
          const inviteeEmail = normalizeEmail(body.email);
          if (!validateEmail(inviteeEmail)) return json(res, 400, { error: "Enter a valid teammate email address." });
          if (comp.members.some(m => m.email === inviteeEmail)) return json(res, 409, { error: "That teammate is already in the team." });
          const existingInv = db.shared.findPendingInvite(sharedId, inviteeEmail);
          if (existingInv) return json(res, 200, { invite: existingInv, alreadySent: true });
          const inv = db.shared.createInvite({
            id: "inv_" + crypto.randomUUID().replace(/-/g, "").slice(0, 14),
            sharedId,
            inviteCode: comp.inviteCode,
            inviterUid: user.uid,
            inviterEmail: user.email,
            inviteeEmail,
            compName: (comp.data && comp.data.name) || "Team competition",
            createdAt: Date.now()
          });
          const targetUser = db.users.byEmail(inviteeEmail);
          if (targetUser) {
            broadcastUserEvent(targetUser.id, "invite", {
              invite: {
                id: inv.id,
                sharedId: inv.shared_id,
                inviteCode: inv.invite_code,
                inviterEmail: inv.inviter_email,
                compName: inv.comp_name,
                createdAt: inv.created_at
              }
            });
          }
          return json(res, 201, { invite: inv });
        }

        if (parts.length === 2 && parts[1] === "leave" && req.method === "DELETE") {
          const comp = db.shared.get(sharedId);
          if (!comp) return json(res, 404, { error: "Shared competition not found." });
          if (!db.shared.isMember(sharedId, user.uid)) return json(res, 403, { error: "Not a member." });
          if (comp.ownerUid === user.uid) return json(res, 400, { error: "Owner cannot leave — use Stop sharing instead." });
          const updated = db.shared.removeMember(sharedId, user.uid);
          const clientId = String(req.headers["x-client-id"] || "");
          broadcastShared(updated.members.map(x => x.uid), "shared", { comp: updated }, clientId);
          return json(res, 200, { ok: true });
        }

        if (parts.length === 1 && req.method === "DELETE") {
          const comp = db.shared.get(sharedId);
          if (!comp) return json(res, 404, { error: "Shared competition not found." });
          if (comp.ownerUid !== user.uid) return json(res, 403, { error: "Only the owner can stop sharing." });
          const memberUids = comp.members.map(x => x.uid);
          db.shared.remove(sharedId);
          const clientId = String(req.headers["x-client-id"] || "");
          broadcastShared(memberUids, "shared_removed", { sharedId }, clientId);
          return json(res, 200, { ok: true });
        }

        return json(res, 404, { error: "Not found" });
      }

      // ---- Server-side Competition URL Scraper ----
      if (req.method === "POST" && pathname === "/api/extract-url") {
        if (!rateLimit(`scrape:${ip}`, 20, 60_000)) return json(res, 429, { error: "Too many URL requests. Wait a moment." });
        const body = await readJsonBody(req);
        if (!body.url || typeof body.url !== "string") {
          return json(res, 400, { error: "URL is required." });
        }
        const meta = await scrapeCompetitionUrl(body.url.trim(), {
          fetchImpl,
          today: body.today,
          allowLocalhostForTest: !!options.allowLocalhostScrapeForTest
        });
        return json(res, 200, meta);
      }

      // ---- Server-side AI Proxy (uses server GEMINI_API_KEY when client doesn't provide one) ----
      if (req.method === "POST" && pathname === "/api/ai/chat") {
        const user = auth.authenticate(bearerToken(req, url));
        if (!user) return json(res, 401, { error: "Sign in to use the server AI assistant, or add your own Gemini key in You → AI." });
        if (!serverGeminiKey) return json(res, 503, { error: "Server AI key is not configured. Add your own Gemini key in You → AI." });
        if (!rateLimit(`ai:${user.uid}`, 30, 60_000)) return json(res, 429, { error: "Rate limit reached. Try again in a minute." });
        const body = await readJsonBody(req);
        const result = await askGemini({
          key: serverGeminiKey,
          model: body.model || serverGeminiModel,
          context: String(body.context || ""),
          history: Array.isArray(body.history) ? body.history : [],
          user: String(body.user || ""),
          tools: Array.isArray(body.tools) ? body.tools : [],
          fetchImpl
        });
        return json(res, 200, result);
      }

      if (req.method === "POST" && pathname === "/api/ai/test") {
        const user = auth.authenticate(bearerToken(req, url));
        if (!user) return json(res, 401, { error: "Unauthorized" });
        if (!serverGeminiKey) return json(res, 503, { error: "Server AI key is not configured." });
        const body = await readJsonBody(req);
        const r = await testKey({ key: serverGeminiKey, model: body.model || serverGeminiModel, fetchImpl });
        return json(res, 200, { ok: true, reply: r });
      }

      // ---- Unknown API route ----
      if (pathname.startsWith("/api/")) {
        return json(res, 404, { error: "API endpoint not found" });
      }

      // ---- Static Frontend ----
      return serveStatic(req, res, pathname);
    } catch (err) {
      const code = err && err.status ? err.status : 500;
      return json(res, code, { error: (err && err.message) || "Internal server error" });
    }
  });

  server.on("close", () => {
    clearInterval(heartbeat);
    for (const set of sseClients.values()) {
      for (const c of set) { try { c.res.end(); } catch {} }
    }
    sseClients.clear();
    db.close();
  });

  return { server, db, auth };
}

import crypto from "node:crypto";

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const RESET_TTL_MS = 30 * 60 * 1000; // 30 minutes
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const key = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${key}`;
}

export function verifyPassword(password, stored) {
  if (!stored || typeof stored !== "string") return false;
  const parts = stored.split(":");
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const actual = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

export function randomToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString("base64url");
}

export function sha256(token) {
  return crypto.createHash("sha256").update(String(token)).digest("hex");
}

export function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

export function validateEmail(email) {
  return EMAIL_RE.test(normalizeEmail(email));
}

export function publicUser(row) {
  if (!row) return null;
  return {
    uid: row.user_id || row.id,
    email: row.email,
    name: row.name || "",
    calToken: row.cal_token
  };
}

export function createAuthService(db) {
  function issueSession(userId) {
    const token = randomToken(32);
    const now = Date.now();
    db.sessions.prune(now);
    db.sessions.create({
      tokenHash: sha256(token),
      userId,
      createdAt: now,
      expiresAt: now + SESSION_TTL_MS
    });
    return token;
  }

  function signup({ email, password, name }) {
    const cleanEmail = normalizeEmail(email);
    if (!validateEmail(cleanEmail)) {
      return { status: 400, code: "auth/invalid-email", error: "That email address doesn’t look right." };
    }
    if (typeof password !== "string" || password.length < 6) {
      return { status: 400, code: "auth/weak-password", error: "Use a password with at least 6 characters." };
    }
    if (db.users.byEmail(cleanEmail)) {
      return { status: 409, code: "auth/email-already-in-use", error: "An account with this email already exists. Try signing in." };
    }
    const id = "u_" + crypto.randomUUID().replace(/-/g, "").slice(0, 20);
    const calToken = randomToken(24);
    const createdAt = Date.now();
    db.users.create({
      id,
      email: cleanEmail,
      name: String(name || "").trim().slice(0, 80),
      passwordHash: hashPassword(password),
      calToken,
      createdAt
    });
    const token = issueSession(id);
    const user = publicUser(db.users.byId(id));
    return { status: 201, user, token };
  }

  function login({ email, password }) {
    const cleanEmail = normalizeEmail(email);
    if (!validateEmail(cleanEmail)) {
      return { status: 400, code: "auth/invalid-email", error: "That email address doesn’t look right." };
    }
    if (typeof password !== "string" || !password) {
      return { status: 400, code: "auth/missing-password", error: "Enter your password." };
    }
    const user = db.users.byEmail(cleanEmail);
    if (!user || !verifyPassword(password, user.password_hash)) {
      return { status: 401, code: "auth/invalid-credential", error: "Wrong email or password." };
    }
    const token = issueSession(user.id);
    return { status: 200, user: publicUser(user), token };
  }

  function authenticate(token) {
    if (!token) return null;
    const sess = db.sessions.get(sha256(token));
    if (!sess) return null;
    if (sess.expires_at < Date.now()) {
      db.sessions.remove(sess.token_hash);
      return null;
    }
    return publicUser(sess);
  }

  function logout(token) {
    if (token) db.sessions.remove(sha256(token));
  }

  function changePassword(userId, { oldPassword, newPassword }) {
    const user = db.users.byId(userId);
    if (!user) return { status: 404, error: "Account not found." };
    if (!verifyPassword(String(oldPassword || ""), user.password_hash)) {
      return { status: 401, code: "auth/wrong-password", error: "Current password is incorrect." };
    }
    if (typeof newPassword !== "string" || newPassword.length < 6) {
      return { status: 400, code: "auth/weak-password", error: "Use a password with at least 6 characters." };
    }
    db.users.setPassword(userId, hashPassword(newPassword));
    db.sessions.removeForUser(userId);
    const token = issueSession(userId);
    return { status: 200, token, user: publicUser(db.users.byId(userId)) };
  }

  function requestReset(email) {
    const cleanEmail = normalizeEmail(email);
    const user = db.users.byEmail(cleanEmail);
    if (!user) return { ok: true, resetCode: null };
    const resetCode = randomToken(18);
    db.resets.create({
      tokenHash: sha256(resetCode),
      userId: user.id,
      expiresAt: Date.now() + RESET_TTL_MS
    });
    return { ok: true, resetCode };
  }

  function confirmReset({ resetCode, newPassword }) {
    if (!resetCode || typeof newPassword !== "string" || newPassword.length < 6) {
      return { status: 400, error: "Provide a valid reset code and a password of at least 6 characters." };
    }
    const row = db.resets.get(sha256(String(resetCode).trim()));
    if (!row || row.used || row.expires_at < Date.now()) {
      return { status: 400, error: "That reset code is invalid or expired." };
    }
    db.resets.markUsed(row.token_hash);
    db.users.setPassword(row.user_id, hashPassword(newPassword));
    db.sessions.removeForUser(row.user_id);
    const token = issueSession(row.user_id);
    return { status: 200, token, user: publicUser(db.users.byId(row.user_id)) };
  }

  function deleteAccount(userId) {
    db.users.remove(userId);
  }

  return {
    signup,
    login,
    authenticate,
    logout,
    changePassword,
    requestReset,
    confirmReset,
    deleteAccount
  };
}

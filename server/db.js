import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

export const VALID_COLS = ["tasks", "comps", "goals", "notes", "meta"];

export function openDb(dbPath) {
  if (dbPath !== ":memory:") {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  if (dbPath !== ":memory:") {
    db.exec("PRAGMA journal_mode = WAL;");
  }
  db.exec(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL,
      cal_token TEXT NOT NULL UNIQUE,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

    CREATE TABLE IF NOT EXISTS password_resets (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL,
      used INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS items (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      col TEXT NOT NULL,
      id TEXT NOT NULL,
      data TEXT NOT NULL,
      u INTEGER NOT NULL DEFAULT 0,
      deleted INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL,
      PRIMARY KEY (user_id, col, id)
    );
    CREATE INDEX IF NOT EXISTS idx_items_user_col ON items(user_id, col);

    CREATE TABLE IF NOT EXISTS shared_comps (
      id TEXT PRIMARY KEY,
      invite_code TEXT NOT NULL UNIQUE,
      owner_uid TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      data TEXT NOT NULL,
      u INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS shared_members (
      shared_id TEXT NOT NULL REFERENCES shared_comps(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      email TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'member',
      joined_at INTEGER NOT NULL,
      PRIMARY KEY (shared_id, user_id)
    );
    CREATE INDEX IF NOT EXISTS idx_shared_members_user ON shared_members(user_id);

    CREATE TABLE IF NOT EXISTS shared_invites (
      id TEXT PRIMARY KEY,
      shared_id TEXT NOT NULL REFERENCES shared_comps(id) ON DELETE CASCADE,
      invite_code TEXT NOT NULL,
      inviter_uid TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      inviter_email TEXT NOT NULL,
      invitee_email TEXT NOT NULL,
      comp_name TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_shared_invites_email ON shared_invites(invitee_email, status);

    CREATE TABLE IF NOT EXISTS push_subscriptions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL DEFAULT '',
      endpoint TEXT NOT NULL UNIQUE,
      p256dh TEXT NOT NULL,
      auth TEXT NOT NULL,
      tz_offset INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_push_user ON push_subscriptions(user_id);
  `);

  const stmt = {
    insertUser: db.prepare("INSERT INTO users (id, email, name, password_hash, cal_token, created_at) VALUES (?, ?, ?, ?, ?, ?)"),
    getUserByEmail: db.prepare("SELECT * FROM users WHERE email = ?"),
    getUserById: db.prepare("SELECT * FROM users WHERE id = ?"),
    getUserByCalToken: db.prepare("SELECT * FROM users WHERE cal_token = ?"),
    updateUserPassword: db.prepare("UPDATE users SET password_hash = ? WHERE id = ?"),
    updateUserName: db.prepare("UPDATE users SET name = ? WHERE id = ?"),
    deleteUser: db.prepare("DELETE FROM users WHERE id = ?"),

    insertSession: db.prepare("INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)"),
    getSession: db.prepare("SELECT s.token_hash, s.user_id, s.expires_at, u.email, u.name, u.cal_token FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?"),
    deleteSession: db.prepare("DELETE FROM sessions WHERE token_hash = ?"),
    deleteUserSessions: db.prepare("DELETE FROM sessions WHERE user_id = ?"),
    pruneSessions: db.prepare("DELETE FROM sessions WHERE expires_at < ?"),

    insertReset: db.prepare("INSERT INTO password_resets (token_hash, user_id, expires_at, used) VALUES (?, ?, ?, 0)"),
    getReset: db.prepare("SELECT * FROM password_resets WHERE token_hash = ?"),
    markResetUsed: db.prepare("UPDATE password_resets SET used = 1 WHERE token_hash = ?"),

    getItemsByCol: db.prepare("SELECT id, data FROM items WHERE user_id = ? AND col = ?"),
    getItem: db.prepare("SELECT data, u FROM items WHERE user_id = ? AND col = ? AND id = ?"),
    upsertItem: db.prepare(`
      INSERT INTO items (user_id, col, id, data, u, deleted, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id, col, id) DO UPDATE SET
        data = excluded.data,
        u = excluded.u,
        deleted = excluded.deleted,
        updated_at = excluded.updated_at
    `),
    getActiveItems: db.prepare("SELECT col, id, data FROM items WHERE user_id = ? AND deleted = 0"),

    insertSharedComp: db.prepare("INSERT INTO shared_comps (id, invite_code, owner_uid, data, u, updated_at) VALUES (?, ?, ?, ?, ?, ?)"),
    getSharedComp: db.prepare("SELECT * FROM shared_comps WHERE id = ?"),
    getSharedCompByCode: db.prepare("SELECT * FROM shared_comps WHERE invite_code = ?"),
    updateSharedComp: db.prepare("UPDATE shared_comps SET data = ?, u = ?, updated_at = ? WHERE id = ?"),
    deleteSharedComp: db.prepare("DELETE FROM shared_comps WHERE id = ?"),
    listSharedForUser: db.prepare(`
      SELECT sc.* FROM shared_comps sc
      JOIN shared_members sm ON sm.shared_id = sc.id
      WHERE sm.user_id = ?
      ORDER BY sc.updated_at DESC
    `),

    upsertSharedMember: db.prepare(`
      INSERT INTO shared_members (shared_id, user_id, email, role, joined_at)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(shared_id, user_id) DO UPDATE SET email = excluded.email
    `),
    getSharedMember: db.prepare("SELECT * FROM shared_members WHERE shared_id = ? AND user_id = ?"),
    listSharedMembers: db.prepare("SELECT user_id AS uid, email, role, joined_at AS joinedAt FROM shared_members WHERE shared_id = ? ORDER BY joined_at ASC"),
    deleteSharedMember: db.prepare("DELETE FROM shared_members WHERE shared_id = ? AND user_id = ?"),

    insertInvite: db.prepare("INSERT INTO shared_invites (id, shared_id, invite_code, inviter_uid, inviter_email, invitee_email, comp_name, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?)"),
    getInviteById: db.prepare("SELECT * FROM shared_invites WHERE id = ?"),
    getPendingInviteForEmail: db.prepare("SELECT * FROM shared_invites WHERE shared_id = ? AND invitee_email = ? AND status = 'pending'"),
    listPendingInvitesForEmail: db.prepare("SELECT * FROM shared_invites WHERE invitee_email = ? AND status = 'pending' ORDER BY created_at DESC"),
    listInvitesForShared: db.prepare("SELECT id, invitee_email AS inviteeEmail, status, created_at AS createdAt FROM shared_invites WHERE shared_id = ? ORDER BY created_at DESC"),
    setInviteStatus: db.prepare("UPDATE shared_invites SET status = ? WHERE id = ?"),
    markMatchingInvitesAccepted: db.prepare("UPDATE shared_invites SET status = 'accepted' WHERE shared_id = ? AND invitee_email = ? AND status = 'pending'"),

    upsertPush: db.prepare(`
      INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth, tz_offset, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(endpoint) DO UPDATE SET
        user_id = CASE WHEN excluded.user_id != '' THEN excluded.user_id ELSE push_subscriptions.user_id END,
        p256dh = excluded.p256dh,
        auth = excluded.auth,
        tz_offset = excluded.tz_offset,
        updated_at = excluded.updated_at
    `),
    getPushByEndpoint: db.prepare("SELECT * FROM push_subscriptions WHERE endpoint = ?"),
    listPushForUser: db.prepare("SELECT * FROM push_subscriptions WHERE user_id = ? ORDER BY updated_at DESC"),
    listAllPush: db.prepare("SELECT * FROM push_subscriptions ORDER BY updated_at DESC"),
    deletePushByEndpoint: db.prepare("DELETE FROM push_subscriptions WHERE endpoint = ?")
  };

  function hydrateShared(row) {
    if (!row) return null;
    return {
      sharedId: row.id,
      inviteCode: row.invite_code,
      ownerUid: row.owner_uid,
      data: JSON.parse(row.data),
      u: row.u,
      members: stmt.listSharedMembers.all(row.id)
    };
  }

  return {
    raw: db,
    close: () => db.close(),
    users: {
      create(u) { stmt.insertUser.run(u.id, u.email, u.name || "", u.passwordHash, u.calToken, u.createdAt); },
      byEmail(email) { return stmt.getUserByEmail.get(email) || null; },
      byId(id) { return stmt.getUserById.get(id) || null; },
      byCalToken(tok) { return stmt.getUserByCalToken.get(tok) || null; },
      setPassword(id, hash) { stmt.updateUserPassword.run(hash, id); },
      setName(id, name) { stmt.updateUserName.run(name, id); },
      remove(id) { stmt.deleteUser.run(id); }
    },
    sessions: {
      create(s) { stmt.insertSession.run(s.tokenHash, s.userId, s.createdAt, s.expiresAt); },
      get(tokenHash) { return stmt.getSession.get(tokenHash) || null; },
      remove(tokenHash) { stmt.deleteSession.run(tokenHash); },
      removeForUser(userId) { stmt.deleteUserSessions.run(userId); },
      prune(now) { stmt.pruneSessions.run(now); }
    },
    resets: {
      create(r) { stmt.insertReset.run(r.tokenHash, r.userId, r.expiresAt); },
      get(tokenHash) { return stmt.getReset.get(tokenHash) || null; },
      markUsed(tokenHash) { stmt.markResetUsed.run(tokenHash); }
    },
    items: {
      listCol(userId, col) {
        return stmt.getItemsByCol.all(userId, col).map(r => ({ id: r.id, data: JSON.parse(r.data) }));
      },
      getOne(userId, col, id) {
        const r = stmt.getItem.get(userId, col, id);
        return r ? { data: JSON.parse(r.data), u: r.u } : null;
      },
      put(userId, col, id, data, now = Date.now()) {
        const u = Number(data && data.u) || 0;
        const deleted = data && data.deleted ? 1 : 0;
        stmt.upsertItem.run(userId, col, id, JSON.stringify(data), u, deleted, now);
      },
      listActiveAll(userId) {
        return stmt.getActiveItems.all(userId).map(r => ({ col: r.col, id: r.id, data: JSON.parse(r.data) }));
      }
    },
    shared: {
      create({ id, inviteCode, ownerUid, ownerEmail, data, u, now = Date.now() }) {
        stmt.insertSharedComp.run(id, inviteCode, ownerUid, JSON.stringify(data), u || now, now);
        stmt.upsertSharedMember.run(id, ownerUid, ownerEmail, "owner", now);
        return hydrateShared(stmt.getSharedComp.get(id));
      },
      get(sharedId) {
        return hydrateShared(stmt.getSharedComp.get(sharedId));
      },
      byCode(code) {
        return hydrateShared(stmt.getSharedCompByCode.get(code));
      },
      listForUser(userId) {
        return stmt.listSharedForUser.all(userId).map(hydrateShared);
      },
      isMember(sharedId, userId) {
        return !!stmt.getSharedMember.get(sharedId, userId);
      },
      memberUids(sharedId) {
        return stmt.listSharedMembers.all(sharedId).map(m => m.uid);
      },
      addMember(sharedId, userId, email, role = "member", now = Date.now()) {
        stmt.upsertSharedMember.run(sharedId, userId, email, role, now);
        stmt.markMatchingInvitesAccepted.run(sharedId, email);
        return hydrateShared(stmt.getSharedComp.get(sharedId));
      },
      removeMember(sharedId, userId) {
        stmt.deleteSharedMember.run(sharedId, userId);
        return hydrateShared(stmt.getSharedComp.get(sharedId));
      },
      updateData(sharedId, data, u, now = Date.now()) {
        stmt.updateSharedComp.run(JSON.stringify(data), u, now, sharedId);
        return hydrateShared(stmt.getSharedComp.get(sharedId));
      },
      remove(sharedId) {
        stmt.deleteSharedComp.run(sharedId);
      },
      createInvite(inv) {
        stmt.insertInvite.run(inv.id, inv.sharedId, inv.inviteCode, inv.inviterUid, inv.inviterEmail, inv.inviteeEmail, inv.compName, inv.createdAt);
        return stmt.getInviteById.get(inv.id);
      },
      getInvite(id) {
        return stmt.getInviteById.get(id) || null;
      },
      findPendingInvite(sharedId, inviteeEmail) {
        return stmt.getPendingInviteForEmail.get(sharedId, inviteeEmail) || null;
      },
      listPendingForEmail(email) {
        return stmt.listPendingInvitesForEmail.all(email).map(r => ({
          id: r.id,
          sharedId: r.shared_id,
          inviteCode: r.invite_code,
          inviterEmail: r.inviter_email,
          compName: r.comp_name,
          createdAt: r.created_at
        }));
      },
      listInvitesForShared(sharedId) {
        return stmt.listInvitesForShared.all(sharedId);
      },
      setInviteStatus(id, status) {
        stmt.setInviteStatus.run(status, id);
      }
    },
    push: {
      upsert(sub) {
        const now = sub.now || Date.now();
        stmt.upsertPush.run(sub.id, sub.userId || "", sub.endpoint, sub.p256dh, sub.auth, Number(sub.tzOffset) || 0, now, now);
        return stmt.getPushByEndpoint.get(sub.endpoint);
      },
      byEndpoint(endpoint) { return stmt.getPushByEndpoint.get(endpoint) || null; },
      listForUser(userId) { return stmt.listPushForUser.all(userId); },
      listAll() { return stmt.listAllPush.all(); },
      removeByEndpoint(endpoint) { stmt.deletePushByEndpoint.run(endpoint); }
    }
  };
}

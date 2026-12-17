// Test double for src/firebase.js: in-memory auth + the FakeCloud adapter shared between simulated devices.
export const configured = true;
const W = () => window;
function ensureShared() {
  if (!W().__CLOUD__.__shared) {
    W().__CLOUD__.__shared = { comps: {}, invites: [], listeners: new Set() };
  }
  return W().__CLOUD__.__shared;
}
export const fb = {
  mode: "firebase",
  configured: true,
  hasGoogle: true,
  onUser(cb) { W().__authCb = cb; setTimeout(() => cb(W().__USER__ || null), 0); return () => {}; },
  async signIn(e, p) { const a = W().__ACCOUNTS__[e]; if (!a || a.pw !== p) { const err = new Error("bad"); err.code = "auth/invalid-credential"; throw err; } W().__USER__ = { uid: a.uid, email: e }; W().__authCb(W().__USER__); },
  async signUp(e, p) { if (W().__ACCOUNTS__[e]) { const err = new Error("dup"); err.code = "auth/email-already-in-use"; throw err; } W().__ACCOUNTS__[e] = { uid: "uid-" + Object.keys(W().__ACCOUNTS__).length, pw: p }; return fb.signIn(e, p); },
  async signInWithGoogle() {
    const e = "google-user@example.com";
    if (!W().__ACCOUNTS__[e]) W().__ACCOUNTS__[e] = { uid: "uid-google", pw: "" };
    W().__USER__ = { uid: W().__ACCOUNTS__[e].uid, email: e, displayName: "Google User" };
    W().__authCb(W().__USER__);
    return { user: W().__USER__ };
  },
  async reset() {}, async signOut() { W().__USER__ = null; W().__authCb(null); }, async settle() {},
  shared: {
    async list() {
      const sh = ensureShared(), u = W().__USER__;
      if (!u) return { comps: [], invites: [] };
      const comps = Object.values(sh.comps).filter(c => c.members.some(m => m.uid === u.uid));
      const invites = sh.invites.filter(i => i.inviteeEmail === u.email && i.status === "pending");
      return { comps: JSON.parse(JSON.stringify(comps)), invites: JSON.parse(JSON.stringify(invites)) };
    },
    listen(handlers) {
      const sh = ensureShared(), u = W().__USER__;
      const entry = { uid: u && u.uid, email: u && u.email, handlers };
      sh.listeners.add(entry);
      return () => sh.listeners.delete(entry);
    },
    async share(id, data) {
      const sh = ensureShared(), u = W().__USER__;
      const code = "SK-" + String(id).slice(0, 6).toUpperCase();
      const sc = { sharedId: id, inviteCode: code, ownerUid: u.uid, members: [{ uid: u.uid, email: u.email, role: "owner" }], data: JSON.parse(JSON.stringify(data)), u: Date.now() };
      sh.comps[id] = sc;
      return JSON.parse(JSON.stringify(sc));
    },
    async push(sharedId, data) {
      const sh = ensureShared(), u = W().__USER__;
      const sc = sh.comps[sharedId]; if (!sc) return;
      sc.data = JSON.parse(JSON.stringify(data)); sc.u = data.u || Date.now();
      sh.listeners.forEach(l => {
        if (l.uid !== u.uid && sc.members.some(m => m.uid === l.uid)) {
          l.handlers.onComp && l.handlers.onComp(JSON.parse(JSON.stringify(sc)));
        }
      });
    },
    async joinByCode(rawCode) {
      const sh = ensureShared(), u = W().__USER__;
      const upper = String(rawCode).trim().toUpperCase();
      const m = upper.match(/SK-[A-Z0-9]{4,10}/);
      const code = m ? m[0] : upper;
      const sc = Object.values(sh.comps).find(c => c.inviteCode === code);
      if (!sc) throw new Error("No shared competition matches that invite code.");
      if (!sc.members.some(m => m.uid === u.uid)) sc.members.push({ uid: u.uid, email: u.email, role: "member" });
      sh.listeners.forEach(l => {
        if (sc.members.some(m => m.uid === l.uid)) l.handlers.onComp && l.handlers.onComp(JSON.parse(JSON.stringify(sc)));
      });
      return JSON.parse(JSON.stringify(sc));
    },
    async inviteEmail(sharedId, compName, inviteCode, email) {
      const sh = ensureShared(), u = W().__USER__;
      const clean = email.trim().toLowerCase();
      const inv = { id: "inv-" + sh.invites.length, sharedId, inviteCode, inviterEmail: u.email, inviteeEmail: clean, compName, status: "pending", createdAt: Date.now() };
      sh.invites.push(inv);
      sh.listeners.forEach(l => { if (l.email === clean) l.handlers.onInvite && l.handlers.onInvite(JSON.parse(JSON.stringify(inv))); });
      return { invite: inv };
    },
    async respondInvite(inviteId, accept) {
      const sh = ensureShared();
      const inv = sh.invites.find(i => i.id === inviteId);
      if (!inv) throw new Error("Invite not found.");
      inv.status = accept ? "accepted" : "declined";
      if (!accept) return { ok: true, accepted: false };
      const comp = await this.joinByCode(inv.inviteCode);
      return { ok: true, accepted: true, comp };
    },
    async leave(sharedId) {
      const sh = ensureShared(), u = W().__USER__;
      const sc = sh.comps[sharedId];
      if (sc) sc.members = sc.members.filter(m => m.uid !== u.uid);
    },
    async unshare(sharedId) {
      const sh = ensureShared();
      delete sh.comps[sharedId];
      sh.listeners.forEach(l => l.handlers.onRemoved && l.handlers.onRemoved(sharedId));
    }
  },
  adapter(uid) { return W().__CLOUD__.adapter(uid).adapter; }
};
export function authMessage(e) { return (e && e.code) || String(e); }

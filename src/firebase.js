import { firebaseConfig } from "./firebase-config.js";
import { createApiBackend, getServerUrl } from "./api.js";
import { GCAL_SCOPE } from "./gcal.js";
import { Capacitor } from "@capacitor/core";

export const DEFAULT_PUBLIC_WEB_URL = "https://todo-planned.vercel.app";
export function getPublicWebUrl() {
  const custom = getServerUrl();
  if (custom) return custom;
  const envUrl = (typeof import.meta !== "undefined" && import.meta.env && import.meta.env.VITE_API_URL) || "";
  if (envUrl) return String(envUrl).trim().replace(/\/+$/, "");
  if (Capacitor.isNativePlatform()) return DEFAULT_PUBLIC_WEB_URL;
  if (typeof location !== "undefined" && /^https?:/i.test(location.protocol)) return location.origin;
  return DEFAULT_PUBLIC_WEB_URL;
}
function apiBaseUrl() {
  const custom = getServerUrl();
  if (custom) return custom;
  if (Capacitor.isNativePlatform()) return DEFAULT_PUBLIC_WEB_URL;
  return "";
}

const fbConfigured = !!firebaseConfig.apiKey && !/^YOUR_/.test(firebaseConfig.apiKey);

function randomInviteCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "SK-";
  const bytes = typeof crypto !== "undefined" && crypto.getRandomValues ? crypto.getRandomValues(new Uint8Array(6)) : null;
  for (let i = 0; i < 6; i++) {
    const idx = bytes ? (bytes[i] % chars.length) : Math.floor(Math.random() * chars.length);
    out += chars[idx];
  }
  return out;
}

function createLazyFirebase() {
  let ready = null;
  let auth = null, db = null, fns = null, pendingGcalToken = null;

  async function init() {
    if (fns) return fns;
    if (!ready) {
      ready = (async () => {
        const [{ initializeApp }, authMod, fsMod] = await Promise.all([
          import("firebase/app"),
          import("firebase/auth"),
          import("firebase/firestore")
        ]);
        const app = initializeApp(firebaseConfig);
        auth = authMod.initializeAuth(app, {
          persistence: [authMod.indexedDBLocalPersistence, authMod.browserLocalPersistence],
          popupRedirectResolver: authMod.browserPopupRedirectResolver
        });
        db = fsMod.initializeFirestore(app, {
          localCache: fsMod.persistentLocalCache({ tabManager: fsMod.persistentMultipleTabManager() })
        });
        // Finish any pending Google redirect login / Calendar connect cleanly
        try {
          const rr = await authMod.getRedirectResult(auth);
          if (rr) {
            const cred = authMod.GoogleAuthProvider.credentialFromResult(rr);
            if (cred && cred.accessToken) {
              pendingGcalToken = { accessToken: cred.accessToken, expiresIn: 3300, email: (rr.user && rr.user.email) || "" };
            }
          }
        } catch {}
        fns = { authMod, fsMod };
        return fns;
      })();
    }
    return ready;
  }

  function docToShared(id, raw) {
    if (!raw) return null;
    return {
      sharedId: id,
      inviteCode: raw.inviteCode || "",
      ownerUid: raw.ownerUid || "",
      members: Array.isArray(raw.members) ? raw.members : [],
      data: raw.data || {},
      u: raw.u || 0
    };
  }

  return {
    mode: "firebase",
    configured: true,
    hasGoogle: true,
    onUser: cb => {
      let unsub = () => {};
      let canceled = false;
      init().then(({ authMod }) => {
        if (!canceled) unsub = authMod.onAuthStateChanged(auth, cb, () => cb(null));
      }).catch(() => cb(null));
      return () => { canceled = true; unsub(); };
    },
    signIn: async (e, p) => (await init()).authMod.signInWithEmailAndPassword(auth, e, p),
    signUp: async (e, p) => (await init()).authMod.createUserWithEmailAndPassword(auth, e, p),
    signInWithGoogle: async () => {
      const { authMod } = await init();
      const provider = new authMod.GoogleAuthProvider();
      try { if (localStorage.getItem("sk_gcal_on") === "1") provider.addScope(GCAL_SCOPE); } catch {}
      provider.setCustomParameters({ prompt: "select_account" });
      try {
        const res = await authMod.signInWithPopup(auth, provider);
        const cred = authMod.GoogleAuthProvider.credentialFromResult(res);
        if (cred && cred.accessToken) {
          pendingGcalToken = { accessToken: cred.accessToken, expiresIn: 3300, email: (res.user && res.user.email) || "" };
        }
        return res;
      } catch (err) {
        if (err && (err.code === "auth/popup-blocked" || err.code === "auth/operation-not-supported-in-this-environment")) {
          return await authMod.signInWithRedirect(auth, provider);
        }
        throw err;
      }
    },
    signInWithGoogleToken: async idToken => {
      const { authMod } = await init();
      const cred = authMod.GoogleAuthProvider.credential(idToken);
      return await authMod.signInWithCredential(auth, cred);
    },
    consumeGoogleToken: async () => {
      await init();
      const t = pendingGcalToken;
      pendingGcalToken = null;
      return t;
    },
    connectGoogleCalendar: async () => {
      const { authMod } = await init();
      const provider = new authMod.GoogleAuthProvider();
      provider.addScope(GCAL_SCOPE);
      provider.setCustomParameters({ prompt: "consent select_account", include_granted_scopes: "true" });
      let res;
      try {
        if (auth.currentUser) {
          const hasGoogle = (auth.currentUser.providerData || []).some(p => p.providerId === "google.com");
          if (hasGoogle) {
            res = await authMod.reauthenticateWithPopup(auth.currentUser, provider);
          } else {
            try {
              res = await authMod.linkWithPopup(auth.currentUser, provider);
            } catch (linkErr) {
              if (linkErr && (linkErr.code === "auth/credential-already-in-use" || linkErr.code === "auth/provider-already-linked")) {
                res = await authMod.reauthenticateWithPopup(auth.currentUser, provider);
              } else {
                throw linkErr;
              }
            }
          }
        } else {
          res = await authMod.signInWithPopup(auth, provider);
        }
      } catch (err) {
        if (err && (err.code === "auth/popup-blocked" || err.code === "auth/operation-not-supported-in-this-environment")) {
          if (auth.currentUser) await authMod.reauthenticateWithRedirect(auth.currentUser, provider);
          else await authMod.signInWithRedirect(auth, provider);
          return null;
        }
        throw err;
      }
      const cred = authMod.GoogleAuthProvider.credentialFromResult(res);
      if (!cred || !cred.accessToken) throw new Error("No Google Calendar access token returned.");
      return { accessToken: cred.accessToken, expiresIn: 3300, email: (res.user && res.user.email) || "" };
    },
    reset: async e => (await init()).authMod.sendPasswordResetEmail(auth, e),
    signOut: async () => (await init()).authMod.signOut(auth),
    settle: async () => { const { fsMod } = await init(); return fsMod.waitForPendingWrites(db); },
    async extractUrl(url, today) {
      const res = await fetch(apiBaseUrl() + "/api/extract-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, today })
      });
      const ct = (res.headers.get("content-type") || "").toLowerCase();
      if (!ct.includes("application/json")) throw new Error("URL extraction endpoint unavailable");
      const data = await res.json();
      if (!res.ok) throw new Error((data && data.error) || ("HTTP " + res.status));
      return data;
    },
    shared: {
      async list() {
        const { fsMod } = await init();
        const u = auth.currentUser;
        if (!u) return { comps: [], invites: [] };
        const qComps = fsMod.query(fsMod.collection(db, "sharedComps"), fsMod.where("memberUids", "array-contains", u.uid));
        const snapComps = await fsMod.getDocs(qComps);
        const comps = snapComps.docs.map(d => docToShared(d.id, d.data()));
        let invites = [];
        if (u.email) {
          const qInv = fsMod.query(
            fsMod.collection(db, "sharedInvites"),
            fsMod.where("inviteeEmail", "==", u.email.toLowerCase())
          );
          const snapInv = await fsMod.getDocs(qInv);
          invites = snapInv.docs
            .map(d => Object.assign({ id: d.id }, d.data()))
            .filter(d => d.status === "pending");
        }
        return { comps, invites };
      },
      listen(handlers) {
        let unsubs = [];
        let canceled = false;
        init().then(({ fsMod }) => {
          const u = auth.currentUser;
          if (canceled || !u) return;
          const qComps = fsMod.query(fsMod.collection(db, "sharedComps"), fsMod.where("memberUids", "array-contains", u.uid));
          unsubs.push(fsMod.onSnapshot(qComps, snap => {
            snap.docChanges().forEach(ch => {
              if (ch.doc.metadata.hasPendingWrites) return;
              if (ch.type === "removed") handlers.onRemoved && handlers.onRemoved(ch.doc.id);
              else handlers.onComp && handlers.onComp(docToShared(ch.doc.id, ch.doc.data()));
            });
          }));
          if (u.email) {
            const qInv = fsMod.query(
              fsMod.collection(db, "sharedInvites"),
              fsMod.where("inviteeEmail", "==", u.email.toLowerCase())
            );
            unsubs.push(fsMod.onSnapshot(qInv, snap => {
              snap.docChanges().forEach(ch => {
                const inv = Object.assign({ id: ch.doc.id }, ch.doc.data());
                if (ch.type === "added" && inv.status === "pending" && handlers.onInvite) {
                  handlers.onInvite(inv);
                }
              });
            }));
          }
        }).catch(() => {});
        return () => { canceled = true; unsubs.forEach(fn => { try { fn(); } catch {} }); };
      },
      async share(id, compData) {
        const { fsMod } = await init();
        const u = auth.currentUser;
        if (!u) throw new Error("Sign in first to share a competition.");
        const sharedId = id || ("sc_" + Date.now().toString(36));
        const inviteCode = randomInviteCode();
        const now = Date.now();
        const member = { uid: u.uid, email: u.email || "", role: "owner" };
        const docData = {
          id: sharedId,
          inviteCode,
          ownerUid: u.uid,
          memberUids: [u.uid],
          members: [member],
          data: Object.assign({}, compData, { id: sharedId, u: now }),
          u: now
        };
        await fsMod.setDoc(fsMod.doc(db, "sharedComps", sharedId), docData);
        await fsMod.setDoc(fsMod.doc(db, "inviteCodes", inviteCode), {
          sharedId,
          compName: compData.name || "Team competition",
          ownerUid: u.uid,
          ownerEmail: u.email || ""
        });
        return docToShared(sharedId, docData);
      },
      async push(sharedId, compData) {
        const { fsMod } = await init();
        const u = Number(compData && compData.u) || Date.now();
        await fsMod.updateDoc(fsMod.doc(db, "sharedComps", sharedId), {
          data: Object.assign({}, compData, { id: sharedId, u }),
          u
        });
      },
      async joinByCode(rawCode) {
        const { fsMod } = await init();
        const u = auth.currentUser;
        if (!u) throw new Error("Sign in first.");
        const upper = String(rawCode || "").trim().toUpperCase();
        const m = upper.match(/SK-[A-Z0-9]{4,10}/);
        const code = m ? m[0] : upper;
        if (!code || /\//.test(code)) throw new Error("Enter a valid invite code (like SK-A4K92B).");
        const codeSnap = await fsMod.getDoc(fsMod.doc(db, "inviteCodes", code));
        if (!codeSnap.exists()) throw new Error("No shared competition matches that invite code.");
        const codeData = codeSnap.data() || {};
        const { sharedId, ownerUid } = codeData;
        if (!sharedId) throw new Error("Invalid invite code.");
        const ref = fsMod.doc(db, "sharedComps", sharedId);
        let existingSnap = null;
        try { existingSnap = await fsMod.getDoc(ref); } catch {}
        if (existingSnap && existingSnap.exists()) {
          const ex = existingSnap.data();
          if (Array.isArray(ex.memberUids) && ex.memberUids.includes(u.uid)) {
            return docToShared(sharedId, ex);
          }
        }
        try {
          await fsMod.updateDoc(ref, {
            memberUids: fsMod.arrayUnion(u.uid),
            members: fsMod.arrayUnion({ uid: u.uid, email: u.email || "", role: ownerUid === u.uid ? "owner" : "member" }),
            u: Date.now()
          });
        } catch (err) {
          if (err && err.code === "not-found") throw new Error("Shared competition no longer exists.");
          throw err;
        }
        const after = await fsMod.getDoc(ref);
        if (!after.exists()) throw new Error("Shared competition no longer exists.");
        return docToShared(sharedId, after.data());
      },
      async inviteEmail(sharedId, compName, inviteCode, email) {
        const { fsMod } = await init();
        const u = auth.currentUser;
        if (!u) throw new Error("Sign in first.");
        const cleanEmail = String(email || "").trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) throw new Error("Enter a valid teammate email address.");
        const id = "inv_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        const inv = {
          sharedId,
          inviteCode,
          inviterUid: u.uid,
          inviterEmail: u.email || "",
          inviteeEmail: cleanEmail,
          compName: compName || "Team competition",
          status: "pending",
          createdAt: Date.now()
        };
        await fsMod.setDoc(fsMod.doc(db, "sharedInvites", id), inv);
        return { invite: Object.assign({ id }, inv) };
      },
      async respondInvite(inviteId, accept) {
        const { fsMod } = await init();
        const u = auth.currentUser;
        if (!u) throw new Error("Sign in first.");
        const invRef = fsMod.doc(db, "sharedInvites", inviteId);
        const invSnap = await fsMod.getDoc(invRef);
        if (!invSnap.exists()) throw new Error("Invite not found.");
        const inv = invSnap.data();
        if (!accept) {
          await fsMod.updateDoc(invRef, { status: "declined" });
          return { ok: true, accepted: false };
        }
        const comp = await this.joinByCode(inv.inviteCode);
        await fsMod.updateDoc(invRef, { status: "accepted" });
        return { ok: true, accepted: true, comp };
      },
      async leave(sharedId) {
        const { fsMod } = await init();
        const u = auth.currentUser;
        if (!u) return;
        const ref = fsMod.doc(db, "sharedComps", sharedId);
        const snap = await fsMod.getDoc(ref);
        if (!snap.exists()) return;
        const cur = snap.data();
        const members = (cur.members || []).filter(m => m.uid !== u.uid);
        const memberUids = (cur.memberUids || []).filter(id => id !== u.uid);
        await fsMod.updateDoc(ref, { memberUids, members, u: Date.now() });
      },
      async unshare(sharedId) {
        const { fsMod } = await init();
        const ref = fsMod.doc(db, "sharedComps", sharedId);
        const snap = await fsMod.getDoc(ref);
        if (snap.exists()) {
          const code = snap.data().inviteCode;
          if (code) { try { await fsMod.deleteDoc(fsMod.doc(db, "inviteCodes", code)); } catch {} }
        }
        await fsMod.deleteDoc(ref);
      }
    },
    adapter(uid) {
      return {
        fetchAll: async c => {
          const { fsMod } = await init();
          const col = fsMod.collection(db, "users", uid, c);
          return (await fsMod.getDocsFromServer(col)).docs.map(d => ({ id: d.id, data: d.data() }));
        },
        listen: (c, cb, err) => {
          let unsub = () => {};
          let canceled = false;
          init().then(({ fsMod }) => {
            if (canceled) return;
            const col = fsMod.collection(db, "users", uid, c);
            unsub = fsMod.onSnapshot(col, snap => {
              const ch = snap.docChanges()
                .filter(x => x.type !== "removed")
                .map(x => ({ id: x.doc.id, data: x.doc.data(), pending: x.doc.metadata.hasPendingWrites }));
              if (ch.length || !snap.metadata.fromCache) cb(ch);
            }, err);
          }).catch(e => err && err(e));
          return () => { canceled = true; unsub(); };
        },
        set: async (c, id, data) => {
          const { fsMod } = await init();
          return fsMod.setDoc(fsMod.doc(db, "users", uid, c, id), data);
        }
      };
    }
  };
}

export const fb = fbConfigured ? createLazyFirebase() : createApiBackend();
export const configured = fb.configured;

export function authMessage(e) {
  const c = (e && e.code) || "";
  return ({
    "auth/invalid-email": "That email address doesn’t look right.",
    "auth/missing-password": "Enter your password.",
    "auth/weak-password": "Use a password with at least 6 characters.",
    "auth/email-already-in-use": "An account with this email already exists. Try signing in.",
    "auth/invalid-credential": "Wrong email or password.",
    "auth/wrong-password": "Wrong email or password.",
    "auth/user-not-found": "No account with this email. Create one instead.",
    "auth/too-many-requests": "Too many attempts. Wait a minute and try again.",
    "auth/network-request-failed": "No connection. Check your internet and try again.",
    "auth/popup-closed-by-user": "Google sign-in was closed before finishing.",
    "auth/popup-blocked": "Pop-up was blocked by your browser. Allow pop-ups or try again.",
    "auth/cancelled-popup-request": "Google sign-in was cancelled.",
    "auth/account-exists-with-different-credential": "An account already exists with this email using password login.",
    "auth/unauthorized-domain": "Add this domain under Firebase Console → Authentication → Settings → Authorized domains.",
    "auth/operation-not-allowed": "Enable this sign-in method in Firebase Console → Authentication → Sign-in method (see README.md)."
  })[c] || ((e && e.message) || "Something went wrong.");
}

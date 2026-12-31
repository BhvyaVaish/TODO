import { Capacitor, registerPlugin } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { App } from "@capacitor/app";
import { hash } from "./sync.js";

export const isNative = Capacitor.isNativePlatform();
const WidgetBridge = registerPlugin("WidgetBridge");
const TodoNative = registerPlugin("TodoNative");
const CH = "todo_silent";
const REM_ACTION_TYPE = "sk_rem";
const NOTE_ACTION_TYPE = "sk_note";
export const rem = { perm: "unknown", exact: "unknown", count: 0, cal: false, calGranted: false };
export const bio = { available: false, enrolled: false, biometric: false, label: "" };
export const gauth = { configured: false, hasGoogleServices: false, clientId: "" };
export const perms = {
  apiLevel: 0,
  notifications: "unknown",
  mic: "unknown",
  modifyAudio: "unknown",
  calendar: "unknown",
  exactAlarm: "unknown",
  fullScreenIntent: "unknown",
  batteryIgnored: true,
  biometric: "unknown",
  biometricLabel: ""
};
let timer = null;
let reschedRunning = false;
let reschedQueued = false;
let calRunning = false;

function base64ToBytes(b64) {
  const bin = atob(b64 || "");
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function hydrateNativeShare(raw) {
  if (!raw || typeof raw !== "object") return null;
  const files = Array.isArray(raw.files)
    ? raw.files.map(f => ({
        name: f.name || "shared-file",
        type: f.type || "application/octet-stream",
        buffer: f.base64 ? base64ToBytes(f.base64) : null
      }))
    : [];
  return {
    title: String(raw.title || ""),
    text: String(raw.text || ""),
    url: String(raw.url || ""),
    files
  };
}

export function idFor(key, used) {
  let id = parseInt(hash(key).slice(0, 7), 36) % 2147483000 + 1;
  while (used.has(id)) id++;
  used.add(id);
  return id;
}

export async function refreshGoogleAuth() {
  if (!isNative) return gauth;
  try {
    const r = await TodoNative.googleSignInStatus();
    gauth.configured = !!r.configured;
    gauth.hasGoogleServices = !!r.hasGoogleServices;
    gauth.clientId = r.clientId || "";
  } catch {}
  return gauth;
}

export async function googleSignIn(serverClientId) {
  if (!isNative) return { ok: false, error: "Native Google Sign-In is only available in the Android app." };
  try {
    return await TodoNative.googleSignIn({ serverClientId: String(serverClientId || "").trim() });
  } catch (e) {
    return { ok: false, error: (e && e.message) || "Google Sign-In failed." };
  }
}

export async function googleSignOut() {
  if (!isNative) return;
  try { await TodoNative.googleSignOut(); } catch {}
}

export async function refreshBio() {
  if (!isNative) return bio;
  try {
    const r = await TodoNative.biometricStatus();
    bio.available = !!r.available;
    bio.enrolled = !!r.enrolled;
    bio.biometric = !!r.biometric;
    bio.label = r.label || "";
  } catch {}
  return bio;
}

export async function biometricAuth(title, subtitle) {
  if (!isNative) return { ok: false, error: "Biometric unlock is only available in the Android app." };
  try {
    return await TodoNative.biometricAuthenticate({
      title: title || "Unlock TODO",
      subtitle: subtitle || "Confirm your identity to continue"
    });
  } catch (e) {
    return { ok: false, error: (e && e.message) || "Could not open biometric prompt." };
  }
}

export async function shareFile(filename, content, mimeType, isBase64 = false) {
  if (!isNative) return false;
  await TodoNative.shareFile({
    filename: filename || "todo-export.txt",
    content: String(content || ""),
    mimeType: mimeType || "text/plain",
    base64: !!isBase64
  });
  return true;
}

export async function openExternal(url) {
  if (!isNative) return false;
  await TodoNative.openExternal({ url: String(url || "") });
  return true;
}

function applyNativePerms(r) {
  if (!r || typeof r !== "object") return perms;
  perms.apiLevel = Number(r.apiLevel) || 0;
  perms.notifications = r.notifications || "unknown";
  perms.mic = r.mic || "unknown";
  perms.modifyAudio = r.modifyAudio || "unknown";
  perms.calendar = r.calendar || "unknown";
  perms.exactAlarm = r.exactAlarm || "unknown";
  perms.fullScreenIntent = r.fullScreenIntent || "unknown";
  perms.batteryIgnored = r.batteryIgnored !== false;
  perms.biometric = r.biometric || "unknown";
  perms.biometricLabel = r.biometricLabel || "";
  rem.perm = perms.notifications === "granted" ? "granted" : (perms.notifications === "denied" ? "denied" : "prompt");
  rem.exact = perms.exactAlarm === "granted" ? "granted" : "denied";
  rem.calGranted = perms.calendar === "granted";
  return perms;
}

export async function refreshAllPerms() {
  if (!isNative) return perms;
  try { return applyNativePerms(await TodoNative.getAllPermissionsStatus()); }
  catch { return perms; }
}

export async function requestPermByKey(key) {
  if (!isNative) return perms;
  try { return applyNativePerms(await TodoNative.requestPermissionByKey({ key: String(key || "") })); }
  catch { return perms; }
}

export async function requestAllRuntimePerms() {
  if (!isNative) return perms;
  try { return applyNativePerms(await TodoNative.requestAllRuntimePermissions()); }
  catch { return perms; }
}

export async function openExactAlarmSettings() {
  if (!isNative) return;
  try { await TodoNative.openExactAlarmSettings(); } catch { await openExact(); }
}

export async function openFullScreenIntentSettings() {
  if (!isNative) return;
  try { await TodoNative.openFullScreenIntentSettings(); } catch {}
}

export async function openAppSettings() {
  if (!isNative) return;
  try { await TodoNative.openAppSettings(); } catch {}
}

export async function startNativeAudioRecording() {
  if (!isNative) return { ok: false, error: "Native audio recording is Android-only." };
  try { return await TodoNative.startAudioRecording(); }
  catch (e) { return { ok: false, error: (e && e.message) || "Could not start recording." }; }
}

export async function stopNativeAudioRecording() {
  if (!isNative) return { ok: false, error: "Native audio recording is Android-only." };
  try { return await TodoNative.stopAudioRecording(); }
  catch (e) { return { ok: false, error: (e && e.message) || "Could not stop recording." }; }
}

export async function cancelNativeAudioRecording() {
  if (!isNative) return;
  try { await TodoNative.cancelAudioRecording(); } catch {}
}

export async function setSystemBars(dark) {
  if (!isNative) return;
  try { await TodoNative.setSystemBars({ dark: !!dark }); } catch {}
}

export async function refreshRem() {
  if (!isNative) return rem;
  try { rem.perm = (await LocalNotifications.checkPermissions()).display; } catch {}
  try { rem.exact = (await LocalNotifications.checkExactNotificationSetting()).exact_alarm; } catch { rem.exact = "granted"; }
  try {
    const cs = await TodoNative.calendarStatus();
    rem.cal = !!(cs && cs.available);
    rem.calGranted = !!(cs && cs.granted);
  } catch {
    rem.cal = false;
    rem.calGranted = false;
  }
  try { rem.count = (await LocalNotifications.getPending()).notifications.length; } catch {}
  return rem;
}

export async function requestPerm() {
  const r = await LocalNotifications.requestPermissions();
  rem.perm = r.display;
  return r.display;
}

export async function openExact() {
  try { await LocalNotifications.changeExactNotificationSetting(); } catch {}
}

export async function testNotification() {
  await LocalNotifications.schedule({
    notifications: [{
      id: 2147483001,
      title: "TODO silent test",
      body: "Silent notifications are working.",
      channelId: CH,
      schedule: { at: new Date(Date.now() + 5000), allowWhileIdle: true },
      extra: { key: "test:0" }
    }]
  });
}

export async function testRingingAlarm() {
  if (!isNative) return;
  await TodoNative.testRingingAlarm({ delaySec: 5 });
}

export async function takePendingAlarmActions() {
  if (!isNative || !window.S) return false;
  let changed = false;
  try {
    const r = await TodoNative.takePendingAlarmActions();
    for (const a of (r && r.items) || []) {
      if (!a || !a.itemId) continue;
      if (a.kind === "n") {
        const n = window.getN && window.getN(a.itemId);
        if (!n) continue;
        if (a.action === "snooze") {
          const tg = new Date(a.at || (Date.now() + 5 * 60000));
          n.rem = 1; n.remAt = tg.getTime();
          n.remDate = window.ds(tg);
          n.remTime = ("0" + tg.getHours()).slice(-2) + ":" + ("0" + tg.getMinutes()).slice(-2);
          n.nf = 0; n.upd = Date.now(); changed = true;
        }
      } else {
        if (a.action === "done" && window.A && window.A.rmdone) { window.A.rmdone(a.itemId); changed = true; }
        else if (a.action === "snooze" && window.A && window.A.rmsnz) { window.A.rmsnz(a.itemId); changed = true; }
      }
    }
  } catch {}
  if (changed) { window.save(); window.render(); }
  return changed;
}

export async function reschedule() {
  if (!isNative || !window.S) return;
  if (reschedRunning) { reschedQueued = true; return; }
  reschedRunning = true;
  try {
    try { await WidgetBridge.setSnapshot({ json: window.widgetSnapshot() }); } catch {}
    try {
      const planned = window.planReminders(30);
      const alarms = planned.filter(p => !!p.alarm).map(p => ({
        key: p.key,
        title: p.title,
        body: p.body,
        at: p.at,
        kind: p.kind || (p.key.startsWith("nr:") ? "n" : "t"),
        itemId: p.itemId || p.key.split(":")[1] || ""
      }));
      const silent = planned.filter(p => !p.alarm);

      try { await TodoNative.syncRingingAlarms({ alarms }); } catch (e) { console.error("alarm sync failed", e); }

      const st = await LocalNotifications.checkPermissions();
      rem.perm = st.display;
      if (st.display === "granted") {
        const pend = await LocalNotifications.getPending();
        const mine = pend.notifications.filter(n => n.id !== 2147483001);
        if (mine.length) await LocalNotifications.cancel({ notifications: mine.map(n => ({ id: n.id })) });
        const used = new Set([2147483001]);
        const list = silent.map(p => {
          const isTaskRem = p.key.startsWith("tr:") || p.key.startsWith("t:");
          const isNoteRem = p.key.startsWith("nr:");
          const itemId = p.itemId || p.key.split(":")[1] || "";
          return {
            id: idFor(p.key, used),
            title: p.title,
            body: p.body,
            channelId: CH,
            actionTypeId: isTaskRem && itemId ? REM_ACTION_TYPE : (isNoteRem && itemId ? NOTE_ACTION_TYPE : undefined),
            schedule: { at: new Date(p.at), allowWhileIdle: true },
            extra: { key: p.key, taskId: isTaskRem ? itemId : "", noteId: isNoteRem ? itemId : "" }
          };
        });
        if (list.length) await LocalNotifications.schedule({ notifications: list });
        rem.count = list.length + alarms.length;
      } else {
        rem.count = alarms.length;
      }
    } catch (e) { console.error("reschedule failed", e); }
    try { await calendarSync(); } catch (e) { console.error("calendar sync failed", e); }
  } finally {
    reschedRunning = false;
    if (reschedQueued) { reschedQueued = false; reschedule(); }
  }
}

export function scheduleSoon() {
  if (!isNative) return;
  clearTimeout(timer);
  timer = setTimeout(() => { reschedule().catch(() => {}); }, 1000);
}

/* ---- Built-in Android CalendarContract sync (offline, no OAuth required) ---- */
const CAL_KEY = "sk_cal_map", CAL_ON = "sk_cal_on";
export const calEnabled = () => localStorage.getItem(CAL_ON) === "1";

export async function setCalEnabled(on) {
  if (on) {
    const r = await TodoNative.requestCalendarPermission();
    if (!r || !r.granted) throw new Error("Calendar permission was not granted.");
    rem.calGranted = true;
    localStorage.setItem(CAL_ON, "1");
    scheduleSoon();
    return;
  }
  localStorage.setItem(CAL_ON, "0");
  // Clean up previously added events when user explicitly disables sync
  let map = {};
  try { map = JSON.parse(localStorage.getItem(CAL_KEY) || "{}"); } catch {}
  for (const k of Object.keys(map)) {
    try { await TodoNative.deleteCalendarEvent({ id: map[k].id }); } catch {}
  }
  localStorage.removeItem(CAL_KEY);
}

export function wantedEvents(S) {
  const w = {};
  (S.comps || []).forEach(c => {
    if (c.status === "Won" || c.status === "Lost") return;
    (c.ms || []).forEach(m => {
      if (!m.done && m.date) {
        w["m:" + m.id] = {
          title: c.name + " – " + m.type,
          date: m.date,
          location: c.loc || "",
          description: [c.org ? "Organizer: " + c.org : "", c.link ? "Link: " + c.link : "", "Synced from TODO"].filter(Boolean).join("\n")
        };
      }
    });
  });
  (S.goals || []).forEach(g => {
    if (g.kind !== "daily" && g.due && (g.ms.length ? g.ms.some(x => !x.done) : g.prog < 100)) {
      w["g:" + g.id] = {
        title: "Goal due: " + g.t,
        date: g.due,
        location: "",
        description: "Synced from TODO"
      };
    }
  });
  return w;
}

export async function calendarSync() {
  if (!isNative || !calEnabled() || !window.S || calRunning) return;
  calRunning = true;
  try {
    const cs = await TodoNative.calendarStatus();
    rem.calGranted = !!(cs && cs.granted);
    if (!rem.calGranted) return;
    let map = {};
    try { map = JSON.parse(localStorage.getItem(CAL_KEY) || "{}"); } catch {}
    const want = wantedEvents(window.S);
    for (const k of Object.keys(map)) {
      if (!want[k]) {
        try { await TodoNative.deleteCalendarEvent({ id: map[k].id }); } catch {}
        delete map[k];
      }
    }
    for (const k of Object.keys(want)) {
      const w = want[k];
      const cur = map[k];
      if (cur && cur.date === w.date && cur.title === w.title && (cur.location || "") === (w.location || "")) continue;
      const r = await TodoNative.upsertCalendarEvent({
        id: cur ? cur.id : "",
        title: w.title,
        date: w.date,
        allDay: true,
        location: w.location,
        description: w.description
      });
      if (r && r.id) map[k] = { id: r.id, date: w.date, title: w.title, location: w.location };
    }
    localStorage.setItem(CAL_KEY, JSON.stringify(map));
  } finally {
    calRunning = false;
  }
}

export async function takeWidgetPending() {
  if (!isNative) return false;
  let changed = false;
  try {
    const r = await WidgetBridge.takePending();
    (r.items || []).forEach(p => { if (window.applyWidgetToggle(p)) changed = true; });
  } catch {}
  if (changed) { window.save(); window.render(); }
  return changed;
}

export async function initNative(hooks = {}) {
  if (!isNative) return;
  try { await TodoNative.ensureAlarmChannels(); } catch {}
  try {
    await LocalNotifications.registerActionTypes({
      types: [
        {
          id: REM_ACTION_TYPE,
          actions: [
            { id: "done", title: "Done" },
            { id: "snooze", title: "+5m Snooze" }
          ]
        },
        {
          id: NOTE_ACTION_TYPE,
          actions: [
            { id: "snooze_note", title: "+5m Snooze" }
          ]
        }
      ]
    });
  } catch {}

  await Promise.all([takeWidgetPending(), takePendingAlarmActions(), refreshRem(), refreshBio(), refreshGoogleAuth(), refreshAllPerms()]);
  await reschedule();

  // Pull any cold-start Share-to-TODO payload, shortcut action, invite deep link, or note notification
  try {
    const pn = await TodoNative.takePendingOpenNote();
    if (pn && pn.noteId && window.openNote) { window.tab = "notes"; window.render(1); window.openNote(pn.noteId); }
  } catch {}
  try {
    const ps = await TodoNative.takePendingShare();
    if (ps && ps.payload && hooks.onShare) hooks.onShare(hydrateNativeShare(ps.payload));
  } catch {}
  try {
    const pa = await TodoNative.takePendingAction();
    if (pa && pa.action && hooks.onAction) hooks.onAction(pa.action);
  } catch {}
  try {
    const pi = await TodoNative.takePendingInviteUrl();
    if (pi && pi.url && hooks.onInviteUrl) hooks.onInviteUrl(pi.url);
  } catch {}

  TodoNative.addListener("openNote", ev => {
    if (ev && ev.noteId && window.openNote) { window.tab = "notes"; window.render(1); window.openNote(ev.noteId); }
  }).catch(() => {});

  TodoNative.addListener("shareReceived", raw => {
    const p = hydrateNativeShare(raw);
    if (p && hooks.onShare) hooks.onShare(p);
  }).catch(() => {});
  TodoNative.addListener("shortcutAction", ev => {
    if (ev && ev.action && hooks.onAction) hooks.onAction(ev.action);
  }).catch(() => {});
  TodoNative.addListener("inviteUrl", ev => {
    if (ev && ev.url && hooks.onInviteUrl) hooks.onInviteUrl(ev.url);
  }).catch(() => {});

  App.addListener("appUrlOpen", ev => {
    if (ev && ev.url && hooks.onInviteUrl) hooks.onInviteUrl(ev.url);
  });
  App.addListener("backButton", () => {
    if (hooks.onBack && hooks.onBack()) return;
    App.minimizeApp();
  });
  App.addListener("resume", async () => {
    await Promise.all([takeWidgetPending(), takePendingAlarmActions()]);
    try {
      const pn = await TodoNative.takePendingOpenNote();
      if (pn && pn.noteId && window.openNote) { window.tab = "notes"; window.render(1); window.openNote(pn.noteId); }
    } catch {}
    try {
      const ps = await TodoNative.takePendingShare();
      if (ps && ps.payload && hooks.onShare) hooks.onShare(hydrateNativeShare(ps.payload));
    } catch {}
    try {
      const pa = await TodoNative.takePendingAction();
      if (pa && pa.action && hooks.onAction) hooks.onAction(pa.action);
    } catch {}
    try {
      const pi = await TodoNative.takePendingInviteUrl();
      if (pi && pi.url && hooks.onInviteUrl) hooks.onInviteUrl(pi.url);
    } catch {}
    if (hooks.onResume) hooks.onResume();
    await Promise.all([refreshRem(), refreshBio(), refreshAllPerms()]);
    scheduleSoon();
    window.render();
  });

  LocalNotifications.addListener("localNotificationActionPerformed", ev => {
    const extra = (ev.notification && ev.notification.extra) || {};
    const taskId = extra.taskId || "";
    const noteId = extra.noteId || "";
    if (ev.actionId === "done" && taskId && window.A && window.A.rmdone) {
      window.A.rmdone(taskId);
      return;
    }
    if (ev.actionId === "snooze" && taskId && window.A && window.A.rmsnz) {
      window.A.rmsnz(taskId);
      return;
    }
    if (ev.actionId === "snooze_note" && noteId && window.A && window.A.nrsnz) {
      window.A.nrsnz(noteId);
      return;
    }
    if (noteId && window.openNote) {
      window.tab = "notes";
      window.render(1);
      window.openNote(noteId);
      return;
    }
    const k = extra.key || "";
    const p = k.split(":")[0];
    window.tab = p === "m" ? "comps" : (p === "g" || p === "h") ? "goals" : (p === "nr" ? "notes" : "today");
    window.render(1);
  });
}

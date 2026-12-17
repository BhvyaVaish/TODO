import { Capacitor, registerPlugin } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { App } from "@capacitor/app";
import { hash } from "./sync.js";

export const isNative = Capacitor.isNativePlatform();
const WidgetBridge = registerPlugin("WidgetBridge");
const Calendar = registerPlugin("CapacitorCalendar"); // optional add-on plugin (see README.md)
const CH = "sidekick";
export const rem = { perm: "unknown", exact: "unknown", count: 0, cal: false };
let timer = null;

export function idFor(key, used) { let id = parseInt(hash(key).slice(0, 7), 36) % 2147483000 + 1; while (used.has(id)) id++; used.add(id); return id; }
export async function refreshRem() {
  if (!isNative) return rem;
  try { rem.perm = (await LocalNotifications.checkPermissions()).display; } catch (e) {}
  try { rem.exact = (await LocalNotifications.checkExactNotificationSetting()).exact_alarm; } catch (e) { rem.exact = "granted"; }
  rem.cal = Capacitor.isPluginAvailable("CapacitorCalendar");
  try { rem.count = (await LocalNotifications.getPending()).notifications.length; } catch (e) {}
  return rem;
}
export async function requestPerm() { const r = await LocalNotifications.requestPermissions(); rem.perm = r.display; return r.display; }
export async function openExact() { try { await LocalNotifications.changeExactNotificationSetting(); } catch (e) {} }
export async function testNotification() {
  await LocalNotifications.schedule({ notifications: [{ id: 2147483001, title: "Sidekick test", body: "Reminders are working.", channelId: CH, schedule: { at: new Date(Date.now() + 10000), allowWhileIdle: true } }] });
}
export async function reschedule() {
  if (!isNative || !window.S) return;
  try { await WidgetBridge.setSnapshot({ json: window.widgetSnapshot() }); } catch (e) {}
  try {
    const st = await LocalNotifications.checkPermissions(); rem.perm = st.display;
    if (st.display === "granted") {
      const pend = await LocalNotifications.getPending();
      const mine = pend.notifications.filter(n => n.id !== 2147483001);
      if (mine.length) await LocalNotifications.cancel({ notifications: mine.map(n => ({ id: n.id })) });
      const used = new Set([2147483001]);
      const list = window.planReminders(14).map(p => ({ id: idFor(p.key, used), title: p.title, body: p.body, channelId: CH, schedule: { at: new Date(p.at), allowWhileIdle: true }, extra: { key: p.key } }));
      if (list.length) await LocalNotifications.schedule({ notifications: list });
      rem.count = list.length;
    }
  } catch (e) { console.error("reschedule failed", e); }
  try { await calendarSync(); } catch (e) { console.error("calendar sync failed", e); }
}
export function scheduleSoon() { if (!isNative) return; clearTimeout(timer); timer = setTimeout(reschedule, 1500); }

/* ---- optional phone-calendar sync (needs @ebarooni/capacitor-calendar) ---- */
const CAL_KEY = "sk_cal_map", CAL_ON = "sk_cal_on";
export const calEnabled = () => localStorage.getItem(CAL_ON) === "1";
export async function setCalEnabled(on) {
  if (on) {
    if (!Capacitor.isPluginAvailable("CapacitorCalendar")) throw new Error("The calendar add-on isn’t installed in this build (see README.md).");
    const r = await Calendar.requestFullCalendarAccess(); const g = r && (r.result || r.writeCalendar || r.readCalendar);
    if (g && g !== "granted") throw new Error("Calendar permission was not granted.");
  }
  localStorage.setItem(CAL_ON, on ? "1" : "0"); if (on) scheduleSoon();
}
export function wantedEvents(S) { // key -> {title,date}
  const w = {};
  S.comps.forEach(c => { if (c.status !== "Won" && c.status !== "Lost") c.ms.forEach(m => { if (!m.done && m.date) w["m:" + m.id] = { title: c.name + " – " + m.type, date: m.date }; }); });
  S.goals.forEach(g => { if (g.kind !== "daily" && g.due && (g.ms.length ? g.ms.some(x => !x.done) : g.prog < 100)) w["g:" + g.id] = { title: "Goal due: " + g.t, date: g.due }; });
  return w;
}
export async function calendarSync(plugin) {
  const P = plugin || Calendar; if (!calEnabled() || (!plugin && !Capacitor.isPluginAvailable("CapacitorCalendar"))) return;
  let map = {}; try { map = JSON.parse(localStorage.getItem(CAL_KEY) || "{}"); } catch (e) {}
  const want = wantedEvents(window.S), day = 86400000;
  for (const k of Object.keys(map)) { const w = want[k]; if (!w || w.date !== map[k].date || w.title !== map[k].title) { try { await P.deleteEvent({ id: map[k].id }); } catch (e) {} delete map[k]; } }
  for (const k of Object.keys(want)) {
    if (map[k]) continue; const w = want[k], start = new Date(w.date + "T00:00:00").getTime();
    const r = await P.createEvent({ title: w.title, startDate: start, endDate: start + day, isAllDay: true, alerts: [-1440, -60], description: "Added by Sidekick" });
    if (r && r.id) map[k] = { id: r.id, date: w.date, title: w.title };
  }
  localStorage.setItem(CAL_KEY, JSON.stringify(map));
}

export async function takeWidgetPending() {
  if (!isNative) return false; let changed = false;
  try { const r = await WidgetBridge.takePending(); (r.items || []).forEach(p => { if (window.applyWidgetToggle(p)) changed = true; }); } catch (e) {}
  if (changed) { window.save(); window.render(); }
  return changed;
}
export async function initNative(hooks) {
  if (!isNative) return;
  try { await LocalNotifications.createChannel({ id: CH, name: "Sidekick reminders", description: "Task, goal, habit and deadline reminders", importance: 4, visibility: 1, vibration: true }); } catch (e) {}
  await takeWidgetPending(); await refreshRem(); await reschedule();
  App.addListener("resume", async () => { await takeWidgetPending(); hooks.onResume && hooks.onResume(); await refreshRem(); scheduleSoon(); window.render(); });
  LocalNotifications.addListener("localNotificationActionPerformed", ev => {
    const k = (ev.notification.extra && ev.notification.extra.key) || ""; const p = k.split(":")[0];
    window.tab = p === "m" ? "comps" : (p === "g" || p === "h") ? "goals" : "today"; window.render(1);
  });
}

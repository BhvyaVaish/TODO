// Real-time two-way Google Calendar REST v3 sync engine (browser & test-friendly, pure fetch DI).

export const GCAL_SCOPE = "https://www.googleapis.com/auth/calendar.events";
const GCAL_API = "https://www.googleapis.com/calendar/v3";

function pad2(n) {
  return String(n).padStart(2, "0");
}

function addDays(dateStr, delta) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

function localToday(now = new Date()) {
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

function fnv1a(str, seed = 2166136261) {
  let h = seed >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

/**
 * Deterministic Google Calendar event ID using only base32hex chars ([0-9a-v], 5-1024 chars).
 * Guarantees identical items across devices map to the same Google Calendar event ID without duplicates.
 */
export function gcalEventIdForKey(skKey) {
  const s = String(skKey || "");
  return ("sk" + fnv1a(s, 0x811c9dc5) + fnv1a(s.split("").reverse().join(""), 0x9e3779b1)).toLowerCase();
}

export function detectedTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export function buildEventTime(dateStr, timeStr, durMin, timeZone) {
  const tz = timeZone || detectedTimeZone();
  if (!timeStr || !/^\d{2}:\d{2}$/.test(timeStr)) {
    return {
      start: { date: dateStr },
      end: { date: addDays(dateStr, 1) }
    };
  }
  const [hh, mm] = timeStr.split(":").map(Number);
  const startTotal = hh * 60 + mm;
  const endTotal = startTotal + Math.max(15, Number(durMin) || 30);
  const dayOff = Math.floor(endTotal / 1440);
  const endMod = endTotal % 1440;
  const endDate = dayOff ? addDays(dateStr, dayOff) : dateStr;
  return {
    start: { dateTime: `${dateStr}T${pad2(hh)}:${pad2(mm)}:00`, timeZone: tz },
    end: { dateTime: `${endDate}T${pad2(Math.floor(endMod / 60))}:${pad2(endMod % 60)}:00`, timeZone: tz }
  };
}

function stableHash(v) {
  return fnv1a(JSON.stringify(v), 0x811c9dc5) + fnv1a(JSON.stringify(v).length + ":" + JSON.stringify(v), 0x9e3779b1);
}

function isGoalPaused(g, d) {
  if (!g) return false;
  if (g.paused && (!g.pauseFrom || d >= g.pauseFrom) && (!g.pauseUntil || d <= g.pauseUntil)) return true;
  return Array.isArray(g.pauses) && g.pauses.some(p => d >= p.f && d <= p.u);
}

/** Collect all TODO items that belong on Google Calendar (competitions/events, scheduled tasks, goal deadlines). */
export function buildWantedGcalEvents(S, opts = {}) {
  const tz = opts.timeZone || detectedTimeZone();
  const tdy = opts.today || localToday();
  const out = {};
  if (!S) return out;

  // 1. Competitions & events milestones
  (S.comps || []).forEach(c => {
    if (!c || c.status === "Won" || c.status === "Lost" || !Array.isArray(c.ms)) return;
    c.ms.forEach(m => {
      if (!m || m.done || !m.date || !/^\d{4}-\d{2}-\d{2}$/.test(m.date)) return;
      const skKey = "m:" + m.id;
      const tb = buildEventTime(m.date, c.time || "", 60, tz);
      const desc = [
        `Status: ${c.status || "Interested"}`,
        c.org ? `Organizer: ${c.org}` : "",
        c.link ? `Link: ${c.link}` : "",
        c.desc ? c.desc : ""
      ].filter(Boolean).join("\n");
      const body = {
        summary: `${c.name || "Competition"} – ${m.type || "Milestone"}`,
        ...(c.loc ? { location: c.loc } : {}),
        ...(desc ? { description: desc } : {}),
        start: tb.start,
        end: tb.end,
        reminders: {
          useDefault: false,
          overrides: c.time ? [{ method: "popup", minutes: 60 }, { method: "popup", minutes: 15 }] : [{ method: "popup", minutes: 1440 }, { method: "popup", minutes: 60 }]
        },
        extendedProperties: { private: { todoSource: "todo", todoKey: skKey, todoKind: "m" } }
      };
      out[skKey] = {
        gid: gcalEventIdForKey(skKey),
        skKey,
        kind: "m",
        date: m.date,
        time: c.time || "",
        body,
        hash: stableHash(body)
      };
    });
  });

  // 2. Non-recurring, non-milestone, undone tasks (excluding pulled external GCal meetings to avoid loops)
  (S.tasks || []).forEach(t => {
    if (!t || t.rep || t.mid || t.done || t.gcalExtId || !t.date || !/^\d{4}-\d{2}-\d{2}$/.test(t.date)) return;
    const skKey = "t:" + t.id;
    const tb = buildEventTime(t.date, t.time || "", t.dur || 30, tz);
    const prioTag = t.prio === 2 ? "[High priority]" : (t.prio === 1 ? "[Medium priority]" : "");
    const desc = [prioTag, t.link ? `Link: ${t.link}` : "", t.notes || ""].filter(Boolean).join("\n");
    const body = {
      summary: t.t || "Task",
      ...(desc ? { description: desc } : {}),
      start: tb.start,
      end: tb.end,
      reminders: {
        useDefault: false,
        overrides: t.rem
          ? [{ method: "popup", minutes: 5 }, { method: "popup", minutes: 0 }]
          : (t.time ? [{ method: "popup", minutes: 15 }] : [{ method: "popup", minutes: 540 }])
      },
      extendedProperties: { private: { todoSource: "todo", todoKey: skKey, todoKind: "t" } }
    };
    out[skKey] = {
      gid: gcalEventIdForKey(skKey),
      skKey,
      kind: "t",
      date: t.date,
      time: t.time || "",
      body,
      hash: stableHash(body)
    };
  });

  // 3. Long/short term goals with target deadline (excluding paused/completed)
  (S.goals || []).forEach(g => {
    if (!g || g.kind === "daily" || !g.due || !/^\d{4}-\d{2}-\d{2}$/.test(g.due) || isGoalPaused(g, tdy)) return;
    const done = Array.isArray(g.ms) && g.ms.length ? g.ms.every(m => m.done) : (g.prog || 0) >= 100;
    if (done) return;
    const skKey = "g:" + g.id;
    const tb = buildEventTime(g.due, g.time || "", 30, tz);
    const body = {
      summary: `Goal due: ${g.t || "Goal"}`,
      description: `Tracked in TODO (${g.kind || "goal"})`,
      start: tb.start,
      end: tb.end,
      reminders: { useDefault: false, overrides: [{ method: "popup", minutes: 1440 }] },
      extendedProperties: { private: { todoSource: "todo", todoKey: skKey, todoKind: "g" } }
    };
    out[skKey] = {
      gid: gcalEventIdForKey(skKey),
      skKey,
      kind: "g",
      date: g.due,
      time: g.time || "",
      body,
      hash: stableHash(body)
    };
  });

  return out;
}

export function formatGcalError(err) {
  const raw = String((err && err.message) || err || "");
  const code = (err && err.status) || 0;
  if (code === 401 || /invalid authentication credentials|unauthenticated/i.test(raw)) {
    return "Google Calendar session expired. Click Reconnect Google Calendar.";
  }
  if (/accessNotConfigured|Calendar API has not been used|API.*disabled/i.test(raw)) {
    return "Google Calendar API isn’t enabled yet in Google Cloud Console for your Firebase project.";
  }
  if (/insufficient.*permission|insufficientPermissions|forbidden/i.test(raw)) {
    return "Calendar permission was not granted. Click Connect Google Calendar and tick the calendar box.";
  }
  return raw || "Google Calendar sync failed.";
}

async function gcalReq(token, path, opts = {}, fetchImpl = fetch) {
  const res = await fetchImpl(GCAL_API + path, {
    method: opts.method || "GET",
    headers: Object.assign(
      { Authorization: "Bearer " + token },
      opts.body ? { "Content-Type": "application/json" } : {},
      opts.headers || {}
    ),
    body: opts.body ? JSON.stringify(opts.body) : undefined
  });
  let data = null;
  if (res.status !== 204) {
    try { data = await res.json(); } catch {}
  }
  if (!res.ok) {
    const gErr = data && data.error;
    const msg = (gErr && gErr.message) || `Google Calendar HTTP ${res.status}`;
    const err = new Error(msg);
    err.status = res.status;
    err.reason = (gErr && Array.isArray(gErr.errors) && gErr.errors[0] && gErr.errors[0].reason) || "";
    throw err;
  }
  return data;
}

function parseGcalStartEnd(ev) {
  if (!ev || !ev.start) return null;
  if (ev.start.date) {
    return { date: ev.start.date, time: "", dur: 0 };
  }
  const dtStr = ev.start.dateTime || "";
  const m = dtStr.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
  if (!m) return null;
  let dur = 30;
  if (ev.end && ev.end.dateTime) {
    const sMs = Date.parse(ev.start.dateTime), eMs = Date.parse(ev.end.dateTime);
    if (!isNaN(sMs) && !isNaN(eMs) && eMs > sMs) dur = Math.min(480, Math.round((eMs - sMs) / 60000));
  }
  return { date: m[1], time: m[2], dur };
}

function applyRemoteTodoEdits(S, remoteEvents, map, nowMs) {
  let localChanged = false;
  const seenRemote = new Set();

  for (const ev of remoteEvents) {
    const priv = ev && ev.extendedProperties && ev.extendedProperties.private;
    const skKey = priv && (priv.todoKey || priv.skKey);
    if (!skKey) continue;
    seenRemote.add(skKey);

    const entry = map[skKey];
    if (!entry) {
      if (ev.status !== "cancelled") {
        // Discovered an event synced from another device: adopt it cleanly without re-creating
        map[skKey] = { gid: ev.id, hash: "", gcalUpd: ev.updated || "", adopted: true };
      }
      continue;
    }

    // Ignore echoes of our own push (same Google `updated` timestamp)
    if (ev.updated && entry.gcalUpd && ev.updated === entry.gcalUpd) continue;

    const colon = skKey.indexOf(":");
    const kind = skKey.slice(0, colon), itemId = skKey.slice(colon + 1);

    if (ev.status === "cancelled") {
      // Event was deleted directly inside Google Calendar -> mark task/milestone done in TODO
      if (kind === "t") {
        const t = (S.tasks || []).find(x => x.id === itemId);
        if (t && !t.done && (t.u || 0) <= (entry.syncedAt || 0)) {
          t.done = true; t.u = nowMs; localChanged = true;
        }
      } else if (kind === "m") {
        for (const c of (S.comps || [])) {
          const m = (c.ms || []).find(x => x.id === itemId);
          if (m && !m.done && (c.u || 0) <= (entry.syncedAt || 0)) {
            m.done = true;
            const mt = (S.tasks || []).find(x => x.mid === m.id);
            if (mt) { mt.done = true; mt.u = nowMs; }
            c.u = nowMs; localChanged = true;
          }
        }
      }
      delete map[skKey];
      continue;
    }

    const parsed = parseGcalStartEnd(ev);
    if (!parsed) continue;
    if (kind === "t") {
      const t = (S.tasks || []).find(x => x.id === itemId);
      if (t && !t.done) {
        const dirty = (t.u || 0) > (entry.syncedAt || 0);
        if (!dirty && (t.date !== parsed.date || (t.time || "") !== parsed.time || (ev.summary && t.t !== ev.summary))) {
          t.date = parsed.date;
          t.time = parsed.time;
          if (parsed.dur) t.dur = parsed.dur;
          if (ev.summary) t.t = ev.summary;
          t.u = nowMs;
          entry.gcalUpd = ev.updated || "";
          entry.syncedAt = nowMs;
          entry.hash = ""; // recalculate on next push check
          localChanged = true;
        }
      }
    } else if (kind === "m") {
      for (const c of (S.comps || [])) {
        const m = (c.ms || []).find(x => x.id === itemId);
        if (m && !m.done && (c.u || 0) <= (entry.syncedAt || 0)) {
          if (m.date !== parsed.date || (c.time || "") !== parsed.time) {
            m.date = parsed.date;
            c.time = parsed.time;
            const mt = (S.tasks || []).find(x => x.mid === m.id);
            if (mt) { mt.date = parsed.date; mt.u = nowMs; }
            c.u = nowMs;
            entry.gcalUpd = ev.updated || "";
            entry.syncedAt = nowMs;
            entry.hash = "";
            localChanged = true;
          }
        }
      }
    } else if (kind === "g") {
      const g = (S.goals || []).find(x => x.id === itemId);
      if (g && (g.u || 0) <= (entry.syncedAt || 0) && (g.due !== parsed.date || (g.time || "") !== parsed.time)) {
        g.due = parsed.date;
        g.time = parsed.time;
        g.u = nowMs;
        entry.gcalUpd = ev.updated || "";
        entry.syncedAt = nowMs;
        entry.hash = "";
        localChanged = true;
      }
    }
  }

  return localChanged;
}

function mergeExternalCalendarEvents(S, items, uidFn, nowMs) {
  let changed = false;
  const activeExtIds = new Set();
  const seenExtIds = new Set();
  const dismissed = (S.set && S.set.gcalDismissed && typeof S.set.gcalDismissed === "object" && !Array.isArray(S.set.gcalDismissed))
    ? S.set.gcalDismissed
    : null;

  for (const ev of items) {
    if (!ev || ev.status === "cancelled") continue;
    const priv = ev.extendedProperties && ev.extendedProperties.private;
    if (priv && priv.todoSource === "todo") continue;
    if (ev.eventType === "birthday") continue;
    const orgEmail = (ev.organizer && ev.organizer.email) || "";
    if (orgEmail.endsWith("holiday.calendar.google.com")) continue;

    const parsed = parseGcalStartEnd(ev);
    if (!parsed) continue;
    seenExtIds.add(ev.id);
    if (dismissed && dismissed[ev.id]) continue;
    activeExtIds.add(ev.id);

    const link = ev.hangoutLink || ev.htmlLink || "";
    const title = (ev.summary || "Google Calendar event").trim();
    const upd = ev.updated || "";
    const existing = (S.tasks || []).find(t => t.gcalExtId === ev.id);
    if (existing) {
      if (existing.t !== title || existing.date !== parsed.date || existing.time !== parsed.time || existing.dur !== parsed.dur || existing.link !== link || (existing.gcalUpd || "") !== upd) {
        existing.t = title;
        existing.date = parsed.date;
        existing.time = parsed.time;
        existing.dur = parsed.dur;
        existing.link = link;
        existing.gcalUpd = upd;
        existing.u = nowMs;
        changed = true;
      }
    } else {
      S.tasks.push({
        id: uidFn ? uidFn() : ("gc_" + fnv1a(ev.id)),
        t: title,
        time: parsed.time,
        dur: parsed.dur,
        link,
        notes: ev.location ? `Location: ${ev.location}` : "",
        date: parsed.date,
        rep: "",
        hist: [],
        sub: [],
        ord: (S.tasks || []).length,
        done: false,
        rem: 0,
        remAt: 0,
        nf: 0,
        gcalExtId: ev.id,
        gcalUpd: upd,
        u: nowMs
      });
      changed = true;
    }
  }

  // Prune stale dismissed GCal event records >90 days old that are no longer in the active window
  if (dismissed) {
    for (const id of Object.keys(dismissed)) {
      if (seenExtIds.has(id)) continue;
      const val = dismissed[id];
      const ts = typeof val === "number" ? val : Date.parse(val);
      if (!isNaN(ts) && ts > 0 && nowMs - ts > 90 * 86400000) {
        delete dismissed[id];
        changed = true;
      }
    }
  }

  // Remove imported meetings that were cancelled/removed from Google Calendar
  const before = (S.tasks || []).length;
  S.tasks = (S.tasks || []).filter(t => !t.gcalExtId || activeExtIds.has(t.gcalExtId));
  if (S.tasks.length !== before) changed = true;
  return changed;
}

/**
 * Execute real-time Google Calendar sync (pull remote edits if requested, then diff & push TODO changes).
 */
export async function syncGoogleCalendar({
  S,
  token,
  map = {},
  calendarId = "primary",
  pull = false,
  importMeetings = false,
  timeZone,
  uidFn,
  fetchImpl = fetch,
  now = Date.now
}) {
  if (!token) throw new Error("Not connected to Google Calendar.");
  const cal = encodeURIComponent(calendarId);
  const workingMap = Object.assign({}, map);
  let localChanged = false;
  let pushed = 0, deleted = 0;
  const nowMs = now();

  // Step 1: Pull remote TODO events when doing a full sync or initializing empty map
  if (pull || !Object.keys(workingMap).length) {
    const r = await gcalReq(
      token,
      `/calendars/${cal}/events?privateExtendedProperty=todoSource%3Dtodo&maxResults=250&singleEvents=false&showDeleted=true`,
      { method: "GET" },
      fetchImpl
    );
    if (applyRemoteTodoEdits(S, (r && r.items) || [], workingMap, nowMs)) {
      localChanged = true;
    }
  }

  // Step 2: Optional 14-day read of external Google Calendar meetings -> Today Timeline & Overlap protection
  if (pull && importMeetings) {
    const d0 = new Date(nowMs); d0.setHours(0, 0, 0, 0);
    const d1 = new Date(d0.getTime() + 14 * 86400000);
    const extRes = await gcalReq(
      token,
      `/calendars/${cal}/events?timeMin=${encodeURIComponent(d0.toISOString())}&timeMax=${encodeURIComponent(d1.toISOString())}&singleEvents=true&orderBy=startTime&maxResults=100`,
      { method: "GET" },
      fetchImpl
    );
    if (mergeExternalCalendarEvents(S, (extRes && extRes.items) || [], uidFn, nowMs)) {
      localChanged = true;
    }
  } else if (pull && !importMeetings) {
    const before = (S.tasks || []).length;
    S.tasks = (S.tasks || []).filter(t => !t.gcalExtId);
    if (S.tasks.length !== before) localChanged = true;
  }

  // Step 3: Push deletions & changes from TODO -> Google Calendar
  const want = buildWantedGcalEvents(S, { timeZone });

  for (const skKey of Object.keys(workingMap)) {
    if (want[skKey]) continue;
    const gid = workingMap[skKey].gid || gcalEventIdForKey(skKey);
    try {
      await gcalReq(token, `/calendars/${cal}/events/${encodeURIComponent(gid)}`, { method: "DELETE" }, fetchImpl);
    } catch (e) {
      if (e.status !== 404 && e.status !== 410) throw e;
    }
    delete workingMap[skKey];
    deleted++;
  }

  for (const skKey of Object.keys(want)) {
    const spec = want[skKey];
    const prev = workingMap[skKey];
    if (prev && prev.hash === spec.hash && !prev.adopted) continue;

    let resEv = null;
    if (prev && prev.gid) {
      try {
        resEv = await gcalReq(
          token,
          `/calendars/${cal}/events/${encodeURIComponent(prev.gid)}`,
          { method: "PATCH", body: spec.body },
          fetchImpl
        );
      } catch (e) {
        if (e.status !== 404 && e.status !== 410) throw e;
      }
    }
    if (!resEv) {
      const insertBody = Object.assign({ id: spec.gid }, spec.body);
      try {
        resEv = await gcalReq(
          token,
          `/calendars/${cal}/events`,
          { method: "POST", body: insertBody },
          fetchImpl
        );
      } catch (e) {
        if (e.status === 409) {
          resEv = await gcalReq(
            token,
            `/calendars/${cal}/events/${encodeURIComponent(spec.gid)}`,
            { method: "PATCH", body: spec.body },
            fetchImpl
          );
        } else {
          throw e;
        }
      }
    }

    workingMap[skKey] = {
      gid: (resEv && resEv.id) || spec.gid,
      hash: spec.hash,
      gcalUpd: (resEv && resEv.updated) || "",
      syncedAt: nowMs
    };
    pushed++;
  }

  return {
    map: workingMap,
    pushed,
    deleted,
    total: Object.keys(want).length,
    localChanged
  };
}

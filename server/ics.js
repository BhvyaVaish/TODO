function plusOneDay(dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + 1));
  return `${dt.getUTCFullYear()}${String(dt.getUTCMonth() + 1).padStart(2, "0")}${String(dt.getUTCDate()).padStart(2, "0")}`;
}

function plusMinutes(dateStr, timeStr, durMin) {
  const [y, mo, d] = dateStr.split("-").map(Number);
  const [hh, mm] = timeStr.split(":").map(Number);
  const start = new Date(y, mo - 1, d, hh, mm, 0);
  const end = new Date(start.getTime() + Math.max(15, Number(durMin) || 30) * 60000);
  const fmt = x => `${x.getFullYear()}${String(x.getMonth() + 1).padStart(2, "0")}${String(x.getDate()).padStart(2, "0")}T${String(x.getHours()).padStart(2, "0")}${String(x.getMinutes()).padStart(2, "0")}00`;
  return { start: fmt(start), end: fmt(end) };
}

function escapeIcsText(s) {
  return String(s || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

export function buildUserIcs(items) {
  const events = [];
  for (const row of items) {
    const d = row.data;
    if (!d) continue;
    if (row.col === "comps" && d.status !== "Won" && d.status !== "Lost" && Array.isArray(d.ms)) {
      for (const m of d.ms) {
        if (!m || !m.date || !/^\d{4}-\d{2}-\d{2}$/.test(m.date) || m.done) continue;
        events.push({
          uid: `m-${m.id}@sidekick`,
          date: m.date,
          time: d.time || "",
          dur: 60,
          loc: d.loc || "",
          summary: `${d.name || "Competition"} – ${m.type || "Milestone"}`,
          desc: d.link ? `Link: ${d.link}` : ""
        });
      }
    } else if (row.col === "tasks" && !d.rep && !d.mid && !d.done && !d.gcalExtId && d.date && /^\d{4}-\d{2}-\d{2}$/.test(d.date)) {
      events.push({
        uid: `t-${d.id}@sidekick`,
        date: d.date,
        time: d.time || "",
        dur: d.dur || 30,
        summary: d.t || "Task",
        desc: [d.link ? `Link: ${d.link}` : "", d.notes || ""].filter(Boolean).join("\\n")
      });
    } else if (row.col === "goals" && d.kind !== "daily" && d.due && /^\d{4}-\d{2}-\d{2}$/.test(d.due)) {
      const done = Array.isArray(d.ms) && d.ms.length ? d.ms.every(m => m.done) : (d.prog || 0) >= 100;
      if (!done) {
        events.push({
          uid: `g-${d.id}@sidekick`,
          date: d.due,
          time: d.time || "",
          dur: 30,
          summary: `Goal due: ${d.t || "Goal"}`,
          desc: ""
        });
      }
    }
  }

  const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Sidekick//Planner//EN",
    "CALSCALE:GREGORIAN",
    "X-WR-CALNAME:Sidekick Schedule",
    "X-PUBLISHED-TTL:PT5M",
    "REFRESH-INTERVAL;VALUE=DURATION:PT5M"
  ];
  for (const ev of events) {
    const dtLines = ev.time && /^\d{2}:\d{2}$/.test(ev.time)
      ? (() => { const r = plusMinutes(ev.date, ev.time, ev.dur); return [`DTSTART:${r.start}`, `DTEND:${r.end}`]; })()
      : [`DTSTART;VALUE=DATE:${ev.date.replace(/-/g, "")}`, `DTEND;VALUE=DATE:${plusOneDay(ev.date)}`];
    lines.push(
      "BEGIN:VEVENT",
      `UID:${escapeIcsText(ev.uid)}`,
      `DTSTAMP:${stamp}`,
      ...dtLines,
      `SUMMARY:${escapeIcsText(ev.summary)}`,
      ...(ev.loc ? [`LOCATION:${escapeIcsText(ev.loc)}`] : []),
      ...(ev.desc ? [`DESCRIPTION:${escapeIcsText(ev.desc)}`] : []),
      "BEGIN:VALARM",
      ev.time ? "TRIGGER:-PT15M" : "TRIGGER:-P1D",
      "ACTION:DISPLAY",
      "DESCRIPTION:Sidekick reminder",
      "END:VALARM",
      "END:VEVENT"
    );
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

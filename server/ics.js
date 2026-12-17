function plusOneDay(dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + 1));
  return `${dt.getUTCFullYear()}${String(dt.getUTCMonth() + 1).padStart(2, "0")}${String(dt.getUTCDate()).padStart(2, "0")}`;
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
          summary: `${d.name || "Competition"} – ${m.type || "Milestone"}`,
          desc: d.link ? `Link: ${d.link}` : ""
        });
      }
    } else if (row.col === "goals" && d.kind !== "daily" && d.due && /^\d{4}-\d{2}-\d{2}$/.test(d.due)) {
      const done = Array.isArray(d.ms) && d.ms.length ? d.ms.every(m => m.done) : (d.prog || 0) >= 100;
      if (!done) {
        events.push({
          uid: `g-${d.id}@sidekick`,
          date: d.due,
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
    "X-WR-CALNAME:Sidekick Deadlines"
  ];
  for (const ev of events) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${escapeIcsText(ev.uid)}`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${ev.date.replace(/-/g, "")}`,
      `DTEND;VALUE=DATE:${plusOneDay(ev.date)}`,
      `SUMMARY:${escapeIcsText(ev.summary)}`,
      ...(ev.desc ? [`DESCRIPTION:${escapeIcsText(ev.desc)}`] : []),
      "BEGIN:VALARM",
      "TRIGGER:-P1D",
      "ACTION:DISPLAY",
      "DESCRIPTION:Sidekick reminder",
      "END:VALARM",
      "END:VEVENT"
    );
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

// Client-side opportunity clash logic, B.Tech technical filter, comparison, and multi-event smart scheduler.

export const MILESTONE_TYPES = ["Registration", "Idea Submission", "Round", "Submission", "Event", "Result", "Other"];

export const DISCOVER_CATEGORIES = [
  ["all", "All"],
  ["hackathon", "Hackathons"],
  ["internship", "Internships"],
  ["quiz", "Quizzes"],
  ["competition", "Competitions"],
  ["event", "Tech Events"]
];

const AMBASSADOR_RE = /\b(campus\s*ambassador|student\s*ambassador|brand\s*ambassador|campus\s*lead|campus\s*rep(?:resentative)?|evangelist\s*program|campus\s*partner|ambassador\s*program)\b/i;

const HARD_NON_TECH_TITLE_RE = /\b(bizz[\s-]?quiz|business\s*quiz|biz\s*quiz|movie\s*night|fashion|dance|singing|music\s*fest|poetry|shayari|stand[\s-]?up\s*comedy|photography|videography|short\s*film|painting|sketching|rangoli|debate|model\s*united\s*nations|\bmun\b|essay\s*writing|story\s*writing|creative\s*writing|content\s*writ(?:er|ing)|copywrit(?:er|ing)|social\s*media\s*market|human\s*resources?|\bhr\b\s*intern|sales\s*intern|marketing\s*intern|finance\s*intern|accounting|telecall|business\s*development|\bbde\b|\bbda\b|corporate\s*meetup|consulting\s*conclave|startup\s*conclave|brand\s*challenge|marketing\s*challenge|ad[\s-]?mad|equity\s*research|stock\s*pitch|wealth\s*management)\b/i;

const STRONG_TECH_RE = /\b(tech(?:nical|nology|nologies|fest|athon|sprint|talk|summit|conclave|showcase)?|software|coding|coder|code(?:athon|jam|chef|forces)?|program(?:ming|mer)|developer|\bdev\b|devfest|devrel|engineer(?:ing|s)?|b\.?\s?tech|computer\s*science|\bcse?\b|\bit\b\s*(?:intern|quiz|event|engineer|student|support|security)|dsa|data\s*structures?|algorithms?|competitive\s*program|full[\s-]?stack|front[\s-]?end|back[\s-]?end|\bsde\b|\bswe\b|web\s*dev(?:elopment)?|app\s*dev(?:elopment)?|mobile\s*dev|android|ios|swift|kotlin|flutter|react(?:js)?|next\.?js|vue|angular|node\.?js|express|django|flask|fastapi|python|java\b|javascript|typescript|c\+\+|golang|\brust\b|php|ruby|sql|nosql|postgres|mongodb|api\b|graphql|rest\s*api|open[\s-]?source|github|git\b|linux|unix|docker|kubernetes|\bk8s\b|cloud|aws|azure|gcp|devops|sre|mlops|ci\/cd|cyber(?:\s*security)?|infosec|pentest|ethical\s*hack|\bctf\b|network(?:ing)?|cryptograph|blockchain|web3|solidity|ethereum|smart\s*contract|quantum|\bai\b|artificial\s*intelligence|\bml\b|machine\s*learning|deep\s*learning|neural|\bllm\b|gen[\s-]?ai|generative\s*ai|\bnlp\b|computer\s*vision|rag\b|data\s*science|data\s*engineer|data\s*analyst|big\s*data|analytics|automation|playwright|selenium|testing|\bqa\b|system\s*design|distributed\s*systems|compiler|debug(?:ging)?|database|semiconductor|vlsi|fpga|verilog|vhdl|embedded|firmware|microcontroller|arduino|raspberry\s*pi|pcb|iot|internet\s*of\s*things|robotics?|robot|drone|autonomous|mechatronics?|electronics?|\bece\b|\beee\b|electrical|mechanical|civil\s*eng|aerospace|electric\s*vehicle|\bev\b\s*(?:tech|battery|vehicle|system)|cad\b|solidworks|autocad|matlab|simulink|telecom|5g|cloud\s*native|cncf|gdg|ar\/vr|\bvr\b|\bxr\b|game\s*dev|unity|unreal)\b/i;

const GDG_CASUAL_RE = /\b(shots\s*on\s*goal|social\s*@|social\s*hour|happy\s*hour|mixer|hangout|movie\s*night|brunch|dinner|bowling|trivia\s*night|coffee\s*coding|networking\s*night|smartmouth|watch\s*party|picnic|after[\s-]?party)\b/i;

const GDG_TECH_TOPIC_RE = /\b(ai|ml|machine\s*learning|deep\s*learning|llm|genai|gen[\s-]?ai|gemini|gemma|prompt(?:ing)?|automation|android|kotlin|flutter|cloud|gcp|firebase|kubernetes|k8s|docker|devops|web|react|angular|node|python|java\b|javascript|typescript|go\b|golang|rust|api|data|cyber|security|open[\s-]?source|hackathon|hackfiesta|devfest|study\s*jam|codelab|workshop|tech\s*talk|conference|summit|conclave|bootcamp|architecture|backend|frontend|full[\s-]?stack|software|engineering|developer\s*day|build\s*with)\b/i;

/**
 * Keeps only B.Tech / technical opportunities and strips campus ambassador + non-tech listings.
 */
export function isTechnicalOpportunity(item) {
  if (!item) return false;
  const cat = String(item.category || "").toLowerCase();
  if (cat === "ambassador") return false;
  const title = String(item.name || "");
  const tracks = Array.isArray(item.tracks) ? item.tracks.join(" ") : "";
  const org = String(item.organizer || "");
  const summary = String(item.summary || "").slice(0, 400);
  const titleAndTracks = `${title} ${tracks}`;
  const full = `${titleAndTracks} ${org} ${summary}`;

  if (AMBASSADOR_RE.test(title) || /\bambassador\b/i.test(cat)) return false;
  if (HARD_NON_TECH_TITLE_RE.test(title)) {
    const hasHardEng = /\b(ai|ml|software|coding|data\s*science|cyber|robotics|embedded|vlsi|blockchain|cloud|kubernetes|python|java|dev)\b/i.test(title);
    if (!hasHardEng || /\b(bizz[\s-]?quiz|business\s*quiz|movie\s*night|fashion|dance|singing|poetry|debate|\bmun\b|hr\s*intern|sales\s*intern|marketing\s*intern|finance\s*intern|corporate\s*meetup|consulting\s*conclave)\b/i.test(title)) {
      return false;
    }
  }
  // Reject non-tech role keywords even inside description if it's an internship and title lacks strong tech
  if (cat === "internship" && /\b(sales|marketing|hr|human\s*resource|finance|accounting|content\s*writ|graphic\s*design|social\s*media|campus\s*ambassador|business\s*dev|telecall|operations|recruiter|video\s*edit|pr\s*intern|public\s*relations|event\s*manage|legal|law\b|fashion|journalism|psychology)\b/i.test(title) && !/\b(software|developer|engineer|data|ml|ai|web|app|android|ios|python|java|cloud|devops|cyber|qa|sde|swe|robotics|iot|embedded|vlsi)\b/i.test(title)) {
    return false;
  }

  // Filter casual/social GDG chapter hangouts; keep only genuine technical GDG sessions/talks/workshops/hackathons
  if (item.source === "gdg") {
    if (GDG_CASUAL_RE.test(title)) return false;
    return GDG_TECH_TOPIC_RE.test(title);
  }

  // Trusted technical feeds
  if (item.source === "devpost" || item.source === "codeforces" || item.source === "cncf") {
    return !AMBASSADOR_RE.test(full);
  }
  // Hackathons are generally technical unless explicitly non-tech above
  if (cat === "hackathon") {
    return !HARD_NON_TECH_TITLE_RE.test(title);
  }
  // Quizzes, competitions, internships, and tech events MUST carry clear technical/engineering signals
  return STRONG_TECH_RE.test(titleAndTracks) || (cat === "event" && STRONG_TECH_RE.test(full));
}

function defaultGeoRank(it) {
  const hay = `${it.location || ""} ${it.country || ""} ${it.name || ""} ${it.organizer || ""}`.toLowerCase();
  const loc = `${it.location || ""} ${it.country || ""}`.toLowerCase();
  if (/\blucknow\b|\blko\b/.test(hay)) return 0;
  if (/\bkanpur\b|\bknp\b/.test(hay)) return 1;
  if (/\bvaranasi\b|\bbanaras\b|\bkashi\b/.test(hay)) return 2;
  if (/\bgreater\s*noida\b|\bnoida\b/.test(hay)) return 4;
  if (/\bnew\s*delhi\b|\bdelhi\b/.test(hay)) return 3;
  if (/\b(prayagraj|allahabad|agra|ghaziabad|meerut|aligarh|bareilly|gorakhpur|jhansi|mathura|moradabad|saharanpur|ayodhya|faizabad|uttar\s*pradesh)\b/.test(loc) || /\bu\.p\.\b/.test(loc)) return 5;
  if (/\bindia\b/.test(loc) || (it.isIndia && !/global|worldwide|anywhere/i.test(loc) && it.mode !== "online")) return 6;
  if (it.isIndia) return 7;
  return 8;
}

function addLocalDays(dateStr, days) {
  const d = new Date(dateStr + "T12:00:00");
  if (isNaN(d.getTime())) return dateStr;
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function applyDiscoverFiltersAndSort(list, flt = {}, todayStr = "") {
  const today = todayStr || new Date().toISOString().slice(0, 10);
  const rawCat = String(flt.category || "all").toLowerCase();
  const category = rawCat === "ambassador" ? "all" : rawCat;
  const mode = String(flt.mode || "all").toLowerCase();
  const scope = String(flt.scope || "all").toLowerCase();
  const fee = String(flt.fee || "all").toLowerCase();
  const location = String(flt.location || "").trim().toLowerCase();
  const qLow = String(flt.q || "").trim().toLowerCase();
  const win = String(flt.dateWin || "all").toLowerCase();
  const fromDate = String(flt.fromDate || "").trim();
  const sortMode = String(flt.sort || "date_asc").toLowerCase();

  let maxDate = "";
  if (win === "7d") maxDate = addLocalDays(today, 7);
  else if (win === "30d") maxDate = addLocalDays(today, 30);
  else if (win === "90d") maxDate = addLocalDays(today, 90);

  const filtered = (list || []).filter(it => {
    if (!isTechnicalOpportunity(it)) return false;
    if (category !== "all" && it.category !== category) return false;
    if (mode !== "all" && it.mode !== mode) return false;
    if (scope === "india" && !it.isIndia) return false;
    // Exclude international offline events unless user explicitly typed a custom location filter
    if (!location && it.mode === "offline" && !it.isIndia) return false;
    if (scope === "worldwide" && it.isIndia && it.source === "unstop" && it.mode === "offline") return false;
    if (fee === "free" && it.feeType !== "free") return false;
    if (fee === "paid" && it.feeType !== "paid") return false;
    if (location && !`${it.location} ${it.country} ${it.organizer}`.toLowerCase().includes(location)) return false;
    if (qLow) {
      const hay = `${it.name} ${it.organizer} ${(it.tracks || []).join(" ")} ${it.summary} ${it.location}`.toLowerCase();
      if (!qLow.split(/\s+/).every(tok => hay.includes(tok))) return false;
    }
    const firstDate = (it.milestones && it.milestones[0] && it.milestones[0].date) || "";
    if (fromDate && (!firstDate || firstDate < fromDate)) return false;
    if (maxDate && (!firstDate || firstDate < today || firstDate > maxDate)) return false;
    return true;
  });

  const useCustomSort = sortMode === "date_desc" || sortMode === "popular";
  filtered.sort((a, b) => {
    const ad = (a.milestones && a.milestones[0] && a.milestones[0].date) || "9999-99-99";
    const bd = (b.milestones && b.milestones[0] && b.milestones[0].date) || "9999-99-99";
    const aOpen = ad >= today ? 0 : 1;
    const bOpen = bd >= today ? 0 : 1;
    if (aOpen !== bOpen) return aOpen - bOpen;

    if (sortMode === "popular") {
      const rd = (b.registrations || 0) - (a.registrations || 0);
      if (rd !== 0) return rd;
    } else if (sortMode === "date_desc") {
      if (ad !== bd) {
        if (ad === "9999-99-99") return 1;
        if (bd === "9999-99-99") return -1;
        return bd.localeCompare(ad);
      }
    } else {
      if (ad !== bd) return ad.localeCompare(bd);
    }

    if (!useCustomSort && !location) {
      const ga = defaultGeoRank(a), gb = defaultGeoRank(b);
      if (ga !== gb) return ga - gb;
    }

    const at = (a.milestones && a.milestones[0] && a.milestones[0].time) || "99:99";
    const bt = (b.milestones && b.milestones[0] && b.milestones[0].time) || "99:99";
    if (at !== bt) return at.localeCompare(bt);
    return (b.registrations || 0) - (a.registrations || 0);
  });

  return filtered;
}

const HEAVY_LIVE = new Set(["Event"]);
const DELIVERABLE = new Set(["Submission", "Idea Submission"]);
const LIGHT_COMPAT = new Set(["Registration", "Result"]);

function parseHHMM(t) {
  const m = String(t || "").match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
  return m ? (+m[1] * 60 + +m[2]) : -1;
}

function timesOverlap(t1, d1, t2, d2) {
  const m1 = parseHHMM(t1), m2 = parseHHMM(t2);
  if (m1 < 0 || m2 < 0) return null; // unknown time
  const e1 = m1 + (Number(d1) > 0 ? Number(d1) : 60);
  const e2 = m2 + (Number(d2) > 0 ? Number(d2) : 60);
  return m1 < e2 && m2 < e1;
}

/**
 * Differentiates logically compatible vs busy vs hard-clashing milestones on the same date.
 * - Registration + Event / Submission / Idea Submission -> compatible ("ok")
 * - Result + anything -> compatible ("ok")
 * - Event + Event (same day; if both timed and non-overlapping -> "soft", else "hard")
 * - Round + Round (overlapping times -> "hard", otherwise "soft")
 * - Submission + Submission / Idea Submission + Submission / Round + Event -> "soft" (busy day)
 */
export function classifyMilestonePair(a, b) {
  const ta = a.type || "Other";
  const tb = b.type || "Other";
  if (LIGHT_COMPAT.has(ta) || LIGHT_COMPAT.has(tb)) {
    return {
      level: "ok",
      reason: `Compatible: ${ta} and ${tb} can logically happen on the same day.`
    };
  }
  const ov = timesOverlap(a.time, a.dur, b.time, b.dur);
  if (HEAVY_LIVE.has(ta) && HEAVY_LIVE.has(tb)) {
    if (ov === false) return { level: "soft", reason: `Tight schedule: two events on the same day (different times).` };
    return { level: "hard", reason: `Hard clash: two live events fall on the same day${ov === true ? " at overlapping times" : ""}.` };
  }
  if (ta === "Round" && tb === "Round" && ov === true) {
    return { level: "hard", reason: "Hard clash: two rounds overlap at the same time." };
  }
  if ((HEAVY_LIVE.has(ta) && tb === "Round") || (HEAVY_LIVE.has(tb) && ta === "Round")) {
    if (ov === true) return { level: "hard", reason: "Hard clash: an event and a live round overlap." };
    return { level: "soft", reason: "Busy day: a live event and a round occur on the same day." };
  }
  if (DELIVERABLE.has(ta) && DELIVERABLE.has(tb)) {
    return { level: "soft", reason: `Busy day: ${ta} and ${tb} are both due on the same day — plan ahead.` };
  }
  if ((DELIVERABLE.has(ta) && HEAVY_LIVE.has(tb)) || (DELIVERABLE.has(tb) && HEAVY_LIVE.has(ta))) {
    return { level: "soft", reason: `Manageable: ${ta} and ${tb} share the day — submit early before the event.` };
  }
  return { level: "soft", reason: `Busy day: ${ta} and ${tb} fall on the same date.` };
}

export function existingMilestones(S) {
  const out = [];
  for (const c of ((S && S.comps) || [])) {
    if (c.status === "Won" || c.status === "Lost") continue;
    for (const m of (c.ms || [])) {
      if (m.done || !m.date) continue;
      out.push({
        source: "existing",
        compId: c.id,
        name: c.name,
        organizer: c.org || "",
        category: c.kind === "event" ? "event" : "competition",
        mode: /online/i.test(c.loc || "") ? "online" : (c.loc ? "offline" : "unknown"),
        location: c.loc || "",
        feeLabel: c.fee ? (c.fee === "0" ? "Free" : c.fee) : "Unknown",
        prize: c.prize || "",
        teamSize: Array.isArray(c.team) && c.team.length ? `${c.team.length} listed` : (c.teamSize || ""),
        eff: Number(c.eff) || 0,
        link: c.link || "",
        type: m.type || "Other",
        label: m.type || "Milestone",
        date: m.date,
        time: c.time || "",
        dur: 120
      });
    }
  }
  return out;
}

/**
 * Evaluates a candidate opportunity against existing tracked competitions (and optional peers).
 * Returns { status: "none"|"ok"|"soft"|"hard", hard: [], soft: [], compatible: [] }
 */
export function analyzeOpportunityClashes(opp, existingList, peerOpps = []) {
  const hard = [], soft = [], compatible = [];
  const candMs = Array.isArray(opp && opp.milestones) ? opp.milestones : [];
  const against = [...(existingList || [])];
  for (const p of (peerOpps || [])) {
    if (!p || p.id === opp.id) continue;
    for (const m of (p.milestones || [])) {
      against.push({
        source: "selected",
        oppId: p.id,
        name: p.name,
        organizer: p.organizer || "",
        category: p.category || "competition",
        mode: p.mode || "online",
        location: p.location || "",
        feeLabel: p.feeLabel || "",
        prize: p.prize || "",
        teamSize: p.teamSize || "",
        eff: p.eff || 0,
        link: p.link || "",
        type: m.type,
        label: m.label || m.type,
        date: m.date,
        time: m.time || "",
        dur: 120
      });
    }
  }

  for (const cm of candMs) {
    for (const ex of against) {
      if (!cm.date || ex.date !== cm.date) continue;
      const res = classifyMilestonePair(cm, ex);
      const entry = { date: cm.date, mine: cm, other: ex, level: res.level, reason: res.reason };
      if (res.level === "hard") hard.push(entry);
      else if (res.level === "soft") soft.push(entry);
      else compatible.push(entry);
    }
  }
  const status = hard.length ? "hard" : soft.length ? "soft" : compatible.length ? "ok" : "none";
  return { status, hard, soft, compatible };
}

/**
 * Evaluates tracked competitions for the Dates tab clash banner.
 * Returns { hardDays: [...], softDays: [...], compatibleDays: [...] }
 */
export function analyzeTrackedClashes(S, todayStr) {
  const list = existingMilestones(S).filter(x => !todayStr || x.date >= todayStr);
  const byDate = new Map();
  for (const it of list) {
    if (!byDate.has(it.date)) byDate.set(it.date, []);
    byDate.get(it.date).push(it);
  }
  const hardDays = [], softDays = [], compatibleDays = [];
  for (const [date, items] of Array.from(byDate.entries()).sort((a, b) => a[0].localeCompare(b[0]))) {
    if (items.length < 2) continue;
    let worst = "ok";
    const pairs = [];
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        if (items[i].compId === items[j].compId) continue; // same event's own milestones
        const r = classifyMilestonePair(items[i], items[j]);
        pairs.push({ a: items[i], b: items[j], level: r.level, reason: r.reason });
        if (r.level === "hard") worst = "hard";
        else if (r.level === "soft" && worst !== "hard") worst = "soft";
      }
    }
    if (!pairs.length) continue;
    const rec = { d: date, items, pairs, l: items.map(x => `${x.name} – ${x.type}${x.time ? ` (${x.time})` : ""}`) };
    if (worst === "hard") hardDays.push(rec);
    else if (worst === "soft") softDays.push(rec);
    else compatibleDays.push(rec);
  }
  return { hardDays, softDays, compatibleDays };
}

function parsePrizeValue(str) {
  const s = String(str || "").toLowerCase().replace(/,/g, "");
  const m = s.match(/([$€£₹])?\s*(\d+(?:\.\d+)?)\s*(k|lakh|lakhs|cr|crore|m)?/);
  if (!m) return 0;
  let n = parseFloat(m[2]) || 0;
  const unit = m[3] || "";
  if (unit === "k") n *= 1000;
  else if (unit === "lakh" || unit === "lakhs") n *= 100000;
  else if (unit === "m") n *= 1000000;
  else if (unit === "cr" || unit === "crore") n *= 10000000;
  if (m[1] === "$") n *= 84;
  else if (m[1] === "€") n *= 91;
  else if (m[1] === "£") n *= 107;
  return n;
}

export function recommendBetween(a, b) {
  let sa = 0, sb = 0;
  const pa = parsePrizeValue(a.prize), pb = parsePrizeValue(b.prize);
  if (pa > pb * 1.15) sa += 2; else if (pb > pa * 1.15) sb += 2;
  if (/free/i.test(a.feeLabel || "")) sa += 1;
  if (/free/i.test(b.feeLabel || "")) sb += 1;
  if (a.mode === "online") sa += 1;
  if (b.mode === "online") sb += 1;
  const ea = Number(a.eff) || 12, eb = Number(b.eff) || 12;
  if (ea < eb) sa += 1; else if (eb < ea) sb += 1;
  if (sa > sb) return `Edge to “${a.name}” (stronger prize/value or lower conflict/effort).`;
  if (sb > sa) return `Edge to “${b.name}” (stronger prize/value or lower conflict/effort).`;
  return "Both look balanced — pick the one aligned best with your goals, or schedule both if online.";
}

function addDays(dateStr, delta) {
  const d = new Date(dateStr + "T12:00:00");
  if (isNaN(d.getTime())) return dateStr;
  d.setDate(d.getDate() + delta);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/**
 * Generates an editable multi-competition milestone + staggered prep schedule.
 * Respects logical co-existence (Registration + Event/Submission OK) and spreads prep blocks to avoid overload.
 */
export function buildMultiEventPlan(selectedOpps, existingS, opts = {}) {
  const today = opts.today || new Date().toISOString().slice(0, 10);
  const defTime = opts.defTime || "09:00";
  const alarm = !!opts.alarm;
  const existing = existingMilestones(existingS);

  // Track daily prep workload so prep blocks stagger cleanly across days
  const load = new Map();
  for (const t of ((existingS && existingS.tasks) || [])) {
    if (!t.done && !t.rep && t.date >= today) load.set(t.date, (load.get(t.date) || 0) + 1);
  }
  const pickSlot = (idealDate, minDate, maxDate) => {
    let best = idealDate < minDate ? minDate : (idealDate > maxDate ? maxDate : idealDate);
    for (let shift = 0; shift <= 6; shift++) {
      for (const cand of [addDays(idealDate, -shift), addDays(idealDate, shift)]) {
        if (cand < minDate || cand > maxDate) continue;
        if ((load.get(cand) || 0) < 3) {
          load.set(cand, (load.get(cand) || 0) + 1);
          return cand;
        }
      }
    }
    load.set(best, (load.get(best) || 0) + 1);
    return best;
  };

  const rows = [];
  const clashNotes = [];
  const compatibleNotes = [];

  const sortedOpps = [...(selectedOpps || [])].sort((a, b) => {
    const ad = (a.milestones && a.milestones[0] && a.milestones[0].date) || "9999";
    const bd = (b.milestones && b.milestones[0] && b.milestones[0].date) || "9999";
    return ad.localeCompare(bd);
  });

  for (const opp of sortedOpps) {
    const res = analyzeOpportunityClashes(opp, existing, sortedOpps);
    for (const h of res.hard) clashNotes.push({ oppId: opp.id, oppName: opp.name, other: h.other, date: h.date, reason: h.reason, level: "hard" });
    for (const sf of res.soft) clashNotes.push({ oppId: opp.id, oppName: opp.name, other: sf.other, date: sf.date, reason: sf.reason, level: "soft" });
    for (const cp of res.compatible) compatibleNotes.push({ oppId: opp.id, oppName: opp.name, other: cp.other, date: cp.date, reason: cp.reason });

    const ms = (Array.isArray(opp.milestones) ? opp.milestones : []).filter(m => m && m.date && m.date >= today);
    const hasHeavyOverlap = res.hard.length > 0 || res.soft.length > 0;
    const prio = hasHeavyOverlap ? 2 : (opp.category === "hackathon" ? 1 : 0);

    for (const m of ms) {
      rows.push({
        id: `m_${opp.id}_${m.type}_${m.date}`,
        oppId: opp.id,
        oppName: opp.name,
        kind: "milestone",
        type: m.type || "Other",
        title: m.label && m.label !== m.type ? `${opp.name}: ${m.label}` : `${opp.name}: ${m.type}`,
        date: m.date,
        time: m.time || defTime,
        prio,
        alarm,
        sel: true,
        source: "auto"
      });

      // Suggest staggered prep tasks ahead of key milestones
      if (m.type === "Registration" && m.date > today) {
        const pd = pickSlot(addDays(m.date, -1), today, m.date);
        rows.push({
          id: `p_reg_${opp.id}_${m.date}`,
          oppId: opp.id,
          oppName: opp.name,
          kind: "prep",
          type: "Prep",
          title: `Register & confirm team · ${opp.name}`,
          date: pd,
          time: "18:00",
          prio: m.date <= addDays(today, 2) ? 2 : 1,
          alarm: false,
          sel: true,
          source: "auto"
        });
      } else if (m.type === "Idea Submission" && m.date > today) {
        const pd = pickSlot(addDays(m.date, -2), today, addDays(m.date, -1) >= today ? addDays(m.date, -1) : today);
        rows.push({
          id: `p_idea_${opp.id}_${m.date}`,
          oppId: opp.id,
          oppName: opp.name,
          kind: "prep",
          type: "Prep",
          title: `Draft idea / PPT deck · ${opp.name}`,
          date: pd,
          time: "16:00",
          prio: 1,
          alarm: false,
          sel: true,
          source: "auto"
        });
      } else if (m.type === "Submission" && m.date > today) {
        const pd = pickSlot(addDays(m.date, hasHeavyOverlap ? -3 : -2), today, addDays(m.date, -1) >= today ? addDays(m.date, -1) : today);
        rows.push({
          id: `p_sub_${opp.id}_${m.date}`,
          oppId: opp.id,
          oppName: opp.name,
          kind: "prep",
          type: "Prep",
          title: hasHeavyOverlap ? `Submit early (avoid clash) · ${opp.name}` : `Finalize prototype & demo · ${opp.name}`,
          date: pd,
          time: "15:00",
          prio: 2,
          alarm: false,
          sel: true,
          source: "auto"
        });
      }
    }
  }

  rows.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.time || "99").localeCompare(b.time || "99")));
  return { opps: sortedOpps, rows, clashNotes, compatibleNotes };
}

// Live B.Tech technical opportunity discovery service (Unstop, Devpost, Codeforces, Remotive, CNCF, GDG) — zero auth/CAPTCHA.
import { scrapeCompetitionUrl } from "./scraper.js";
import { applyDiscoverFiltersAndSort, isTechnicalOpportunity } from "../src/discover.js";

const UA = "Mozilla/5.0 (compatible; TODOPlanner/1.0; +https://todo-planned.vercel.app)";
const TIMEOUT_MS = 9000;

function stripHtml(s) {
  return String(s || "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6])>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/₹/g, "₹")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function isoDate(raw) {
  if (!raw) return "";
  const s = String(raw).trim();
  const m = s.match(/^(\d{4}-\d{2}-\d{2})/);
  if (m) return m[1];
  const d = new Date(s);
  if (isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, "0");
  const da = String(d.getDate()).padStart(2, "0");
  return `${y}-${mo}-${da}`;
}

function timeFromIso(raw) {
  const m = String(raw || "").match(/T(\d{2}:\d{2})/);
  if (!m) return "";
  return (m[1] === "00:00" || m[1] === "23:59") ? "" : m[1];
}

export function classifyMilestoneType(label, fallback = "Other") {
  const l = String(label || "").toLowerCase();
  if (/idea|abstract|proposal|\bppt\b|deck|pitch|synopsis|concept/.test(l)) return "Idea Submission";
  if (/regist|enrol|enroll|apply|application/.test(l)) return "Registration";
  if (/result|winner|announc|shortlist\s*out|declaration/.test(l)) return "Result";
  if (/final\s*(round|sub)|prototype|project\s*sub|submi|deadline|deliverable/.test(l)) return "Submission";
  if (/round|quiz|qualif|interview|judg|semi|pitching|eliminat|assessment|screening/.test(l)) return "Round";
  if (/event|hackathon|summit|workshop|webinar|session|conference|bootcamp|fest|grand\s*finale|offline/.test(l)) return "Event";
  return fallback;
}

function estimateEffort(category, mode) {
  if (category === "hackathon") return mode === "offline" ? 28 : 20;
  if (category === "competition") return 14;
  if (category === "internship") return 6;
  if (category === "quiz") return 3;
  if (category === "event") return 4;
  return 8;
}

function parsePrizeText(item) {
  if (Array.isArray(item.prizes) && item.prizes.length) {
    let cashTotal = 0;
    let cur = "";
    const extras = [];
    for (const p of item.prizes) {
      const cash = Number(p && p.cash) || 0;
      if (cash > 0) {
        cashTotal += cash;
        if (!cur) {
          const rawC = String((p && p.currency) || "").toLowerCase();
          cur = rawC.includes("dollar") || rawC.includes("usd") ? "$" : rawC.includes("eur") ? "€" : "₹";
        }
      }
      if (p && p.others && extras.length < 2) extras.push(stripHtml(p.others).slice(0, 60));
    }
    if (cashTotal > 0) return `${cur}${cashTotal.toLocaleString("en-IN")}${extras.length ? " + perks" : ""}`;
    if (extras.length) return extras.join(" · ");
  }
  if (item.jobDetail && (item.jobDetail.min_salary || item.jobDetail.max_salary)) {
    const rawC = String(item.jobDetail.currency || "").toLowerCase();
    const cur = rawC.includes("dollar") || rawC.includes("usd") ? "$" : rawC.includes("eur") ? "€" : "₹";
    const mn = Number(item.jobDetail.min_salary) || 0;
    const mx = Number(item.jobDetail.max_salary) || 0;
    if (mn && mx && mn !== mx) return `${cur}${mn.toLocaleString("en-IN")}–${mx.toLocaleString("en-IN")}/mo`;
    return `${cur}${(mx || mn).toLocaleString("en-IN")}/mo`;
  }
  return "";
}

function parseTeamSize(req) {
  if (!req) return "";
  const mn = parseInt(req.min_team_size, 10) || 0;
  const mx = parseInt(req.max_team_size, 10) || 0;
  if (mx === 1 && (mn === 0 || mn === 1)) return "Solo (1)";
  if (mn > 0 && mx > 0) return mn === mx ? `${mn} member${mn === 1 ? "" : "s"}` : `${mn}–${mx} members`;
  if (mx > 1) return `Up to ${mx} members`;
  if (mn > 1) return `Min ${mn} members`;
  return "";
}

function parseEligibility(item) {
  const names = [];
  for (const f of (Array.isArray(item.filters) ? item.filters : [])) {
    if (f && f.name && f.type === "eligible" && !names.includes(f.name)) names.push(f.name);
  }
  if (names.length) return names.slice(0, 4).join(", ");
  return "";
}

function parseUnstopFee(item, detailText = "") {
  const ps = Array.isArray(item.payment_services) ? item.payment_services : [];
  if (!item.isPaid && !ps.length) return { feeType: "free", feeLabel: "Free" };
  for (const p of ps) {
    const amt = Number(p && (p.amount || p.fee || p.price)) || 0;
    if (amt > 0) {
      const cur = String((p && p.currency) || "INR").toUpperCase() === "USD" ? "$" : "₹";
      return { feeType: "paid", feeLabel: `${cur}${amt}` };
    }
  }
  const m = String(detailText || "").match(/(?:registration|entry)\s*fee[:\s–-]*((?:₹|rs\.?|inr|\$)\s*[\d,]+)/i);
  if (m) return { feeType: "paid", feeLabel: m[1].trim() };
  return { feeType: "paid", feeLabel: "Paid (see link)" };
}

function extractDatesFromText(text, today) {
  const found = [];
  const seen = new Set();
  const baseYear = parseInt(String(today || new Date().toISOString().slice(0, 10)).slice(0, 4), 10) || new Date().getFullYear();
  const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
  const lines = String(text || "").split(/\r?\n/);
  const toIso = (y, mo, da) => {
    const d = new Date(y, mo, da);
    if (isNaN(d.getTime()) || d.getMonth() !== mo) return "";
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  const inferYear = (mo, da, yRaw) => {
    if (yRaw) return +yRaw < 100 ? 2000 + +yRaw : +yRaw;
    let s = toIso(baseYear, mo, da);
    if (s && today && s < today) {
      const diffDays = (new Date(today) - new Date(s)) / 864e5;
      if (diffDays > 25) s = toIso(baseYear + 1, mo, da);
    }
    return s ? +s.slice(0, 4) : baseYear;
  };
  for (const line of lines) {
    const ln = line.trim();
    if (!ln || ln.length > 220) continue;
    const m1 = ln.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?(?:,?\s+(20\d\d))?\b/i);
    const m2 = !m1 && ln.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(20\d\d))?\b/i);
    const m = m1 || m2;
    if (!m) continue;
    const mo = MONTHS[(m1 ? m1[2] : m2[1]).toLowerCase().slice(0, 3)];
    const da = parseInt(m1 ? m1[1] : m2[2], 10);
    const y = inferYear(mo, da, m1 ? m1[3] : m2[3]);
    const dtStr = toIso(y, mo, da);
    if (!dtStr || (today && dtStr < today)) continue;
    const type = classifyMilestoneType(ln, "");
    if (!type) continue;
    const key = `${type}:${dtStr}`;
    if (seen.has(key)) continue;
    seen.add(key);
    found.push({ type, label: ln.slice(0, 70), date: dtStr, time: "" });
  }
  return found.slice(0, 8);
}

function dedupeMilestones(list) {
  const out = [];
  const seen = new Set();
  for (const m of (list || [])) {
    if (!m || !m.date) continue;
    const type = m.type || classifyMilestoneType(m.label, "Other");
    const k = `${type}:${m.date}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({
      type,
      label: String(m.label || type).slice(0, 80),
      date: m.date,
      endDate: m.endDate || "",
      time: m.time || ""
    });
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

function mapUnstopCategory(item, requestedCat) {
  const t = `${item.title || ""} ${item.type || ""} ${item.subtype || ""}`.toLowerCase();
  if (item.type === "jobs" || item.type === "internships" || requestedCat === "internship" || /\binternship\b|\bintern\b/.test(t)) return "internship";
  if (item.type === "hackathons" || requestedCat === "hackathon" || /\bhackathon|hack\b|codeathon|datathon/.test(t)) return "hackathon";
  if (item.type === "quizzes" || requestedCat === "quiz" || /\bquiz\b|trivia|tech\s*assessment/.test(t)) return "quiz";
  if (item.type === "workshops" || item.type === "conferences" || requestedCat === "event" || /\b(meetup|conclave|conference|summit|workshop|webinar|tech\s*talk|devfest|fireside|bootcamp|showcase|symposium|colloquium|tech\s*sprint)\b/.test(t)) return "event";
  return "competition";
}

function mapUnstopItem(item, requestedCat) {
  const cat = mapUnstopCategory(item, requestedCat);
  const reg = item.regnRequirements || {};
  const addr = item.address_with_country_logo || {};
  const country = (addr.country && addr.country.name) || (Array.isArray(item.locations) && item.locations[0] && item.locations[0].country) || (item.source === "unstop" ? "India" : "");
  const city = addr.city || (Array.isArray(item.locations) && item.locations[0] && (item.locations[0].city || item.locations[0].name)) || "";
  const rawMode = String(item.region || "online").toLowerCase();
  const mode = rawMode.includes("hybrid") ? "hybrid" : rawMode.includes("offline") ? "offline" : "online";
  const locParts = [city, addr.state, country].filter(Boolean);
  const location = mode === "online" && !city ? (country || "Online") : (locParts.join(", ") || (mode === "online" ? "Online" : "TBA"));
  const isIndia = /india/i.test(country || location) || (!country && rawMode !== "international");
  const fee = parseUnstopFee(item, item.details || "");
  const endReg = isoDate(reg.end_regn_dt || item.end_date);
  const milestones = [];
  if (endReg) {
    milestones.push({
      type: "Registration",
      label: cat === "internship" ? "Application deadline" : "Last day to register",
      date: endReg,
      time: timeFromIso(reg.end_regn_dt || item.end_date)
    });
  }
  const url = item.seo_url || (item.public_url ? `https://unstop.com/${String(item.public_url).replace(/^\/+/, "")}` : "");
  return {
    id: `unstop:${item.id}`,
    rawId: String(item.id),
    source: "unstop",
    category: cat,
    kind: cat === "hackathon" || cat === "competition" || cat === "quiz" ? "competition" : "event",
    name: String(item.title || "Untitled").trim(),
    organizer: String((item.organisation && item.organisation.name) || "").trim(),
    mode,
    location,
    country: country || (isIndia ? "India" : ""),
    isIndia,
    feeType: fee.feeType,
    feeLabel: fee.feeLabel,
    prize: parsePrizeText(item),
    teamSize: parseTeamSize(reg),
    eligibility: parseEligibility(item),
    tracks: (Array.isArray(item.required_skills) ? item.required_skills : []).map(s => s && s.skill_name).filter(Boolean).slice(0, 6),
    summary: stripHtml(item.details || "").slice(0, 260),
    registrations: Number(item.registerCount) || 0,
    link: url,
    eff: estimateEffort(cat, mode),
    milestones: dedupeMilestones(milestones),
    detailLoaded: false
  };
}

function parseDevpostDates(periodStr) {
  const s = String(periodStr || "").trim();
  const parts = s.split(/\s*[-–—]\s*/);
  const parseOne = (txt, fallbackYear) => {
    const t = String(txt || "").trim();
    if (!t) return "";
    const withYr = /\b20\d\d\b/.test(t) ? t : (fallbackYear ? `${t}, ${fallbackYear}` : t);
    const d = new Date(withYr);
    if (isNaN(d.getTime())) return "";
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  const endD = parseOne(parts[parts.length - 1]);
  const endYr = endD ? endD.slice(0, 4) : "";
  const startD = parts.length > 1 ? parseOne(parts[0], endYr) : "";
  return { startD, endD };
}

function mapDevpostItem(h) {
  const loc = String((h.displayed_location && h.displayed_location.location) || "Online").trim();
  const isOnline = /^online$/i.test(loc);
  const mode = isOnline ? "online" : /hybrid/i.test(loc) ? "hybrid" : "offline";
  const isIndia = /india|bengaluru|bangalore|mumbai|delhi|hyderabad|chennai|pune|kolkata|noida|gurgaon|jaipur/i.test(loc);
  const { startD, endD } = parseDevpostDates(h.submission_period_dates);
  const prize = stripHtml(h.prize_amount || "").replace(/\s+/g, "");
  const milestones = [];
  if (endD) {
    milestones.push({
      type: "Submission",
      label: "Submission deadline",
      date: endD,
      time: ""
    });
    if (startD && startD >= new Date().toISOString().slice(0, 10) && startD !== endD) {
      milestones.push({
        type: "Event",
        label: "Hackathon opens",
        date: startD,
        endDate: endD,
        time: ""
      });
    }
  }
  return {
    id: `devpost:${h.id}`,
    rawId: String(h.id),
    source: "devpost",
    category: "hackathon",
    kind: "competition",
    name: String(h.title || "Untitled hackathon").trim(),
    organizer: String(h.organization_name || "").trim(),
    mode,
    location: loc,
    country: isIndia ? "India" : (isOnline ? "Global" : loc),
    isIndia,
    feeType: "free",
    feeLabel: "Free",
    prize: prize || "",
    teamSize: "Check rules (usually 1–4)",
    eligibility: h.invite_only ? "Invite only" : "Open worldwide",
    tracks: (Array.isArray(h.themes) ? h.themes : []).map(t => t && t.name).filter(Boolean).slice(0, 6),
    summary: [h.submission_period_dates ? `Period: ${h.submission_period_dates}` : "", h.time_left_to_submission || ""].filter(Boolean).join(" · "),
    registrations: Number(h.registrations_count) || 0,
    link: String(h.url || ""),
    eff: estimateEffort("hackathon", mode),
    milestones: dedupeMilestones(milestones),
    detailLoaded: false
  };
}

function mapRemotiveItem(j) {
  const loc = String(j.candidate_required_location || "Worldwide").trim();
  const isIndia = /india|worldwide|anywhere|global|apac|asia/i.test(loc);
  const sal = String(j.salary || "").trim();
  const pubDate = isoDate(j.publication_date);
  const deadline = new Date();
  deadline.setDate(deadline.getDate() + 14);
  const dStr = `${deadline.getFullYear()}-${String(deadline.getMonth() + 1).padStart(2, "0")}-${String(deadline.getDate()).padStart(2, "0")}`;
  return {
    id: `remotive:${j.id}`,
    rawId: String(j.id),
    source: "remotive",
    category: "internship",
    kind: "event",
    name: String(j.title || "Remote internship").trim(),
    organizer: String(j.company_name || "").trim(),
    mode: "online",
    location: loc,
    country: isIndia ? "Global / India eligible" : loc,
    isIndia,
    feeType: "free",
    feeLabel: "Free",
    prize: sal || "See listing",
    teamSize: "Solo (1)",
    eligibility: loc || "Worldwide",
    tracks: (Array.isArray(j.tags) ? j.tags : []).slice(0, 5),
    summary: stripHtml(j.description || "").slice(0, 260) + (pubDate ? ` (Posted ${pubDate})` : ""),
    registrations: 0,
    link: String(j.url || ""),
    eff: 4,
    milestones: [{ type: "Registration", label: "Target apply date", date: dStr, time: "" }],
    detailLoaded: true
  };
}

function formatIstParts(ms) {
  const d = new Date(ms);
  if (isNaN(d.getTime())) return { date: "", time: "" };
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hour12: false
    }).formatToParts(d);
    const get = t => (parts.find(p => p.type === t) || {}).value || "";
    const hh = get("hour") === "24" ? "00" : get("hour");
    return { date: `${get("year")}-${get("month")}-${get("day")}`, time: `${hh}:${get("minute")}` };
  } catch {
    return { date: isoDate(d.toISOString()), time: timeFromIso(d.toISOString()) };
  }
}

function mapCodeforcesItem(c) {
  const startMs = (Number(c.startTimeSeconds) || 0) * 1000;
  const durMin = Math.round((Number(c.durationSeconds) || 7200) / 60);
  const ist = formatIstParts(startMs);
  return {
    id: `codeforces:${c.id}`,
    rawId: String(c.id),
    source: "codeforces",
    category: "competition",
    kind: "competition",
    name: String(c.name || "Codeforces Round").trim(),
    organizer: "Codeforces",
    mode: "online",
    location: "Online (Global)",
    country: "Global / India eligible",
    isIndia: true,
    feeType: "free",
    feeLabel: "Free",
    prize: "Rating & global leaderboard",
    teamSize: "Solo (1)",
    eligibility: "Open worldwide",
    tracks: ["DSA", "Algorithms", "Competitive Programming", c.type || "CF"].filter(Boolean),
    summary: `Rated online competitive programming contest · Duration ${durMin} min · Starts ${ist.date}${ist.time ? ` ${ist.time} IST` : ""}.`,
    registrations: 0,
    link: `https://codeforces.com/contests/${c.id}`,
    eff: 3,
    milestones: ist.date ? [{ type: "Round", label: "Contest start", date: ist.date, time: ist.time }] : [],
    detailLoaded: true
  };
}

function mapCommunityEventItem(ev, source) {
  const ch = ev.chapter || {};
  const city = String(ch.city || "").trim();
  const country = String(ch.country_name || ch.country || "").trim();
  const typeTitle = String(ev.event_type_title || "").trim();
  const title = String(ev.title || "Tech Meetup").trim();
  const isVirtual = /online|virtual/i.test(`${typeTitle} ${city} ${title}`);
  const mode = isVirtual ? "online" : (/hybrid/i.test(`${typeTitle} ${title}`) ? "hybrid" : "offline");
  const isIndia = /india/i.test(`${country} ${city}`);
  const loc = isVirtual && (!city || /^online$/i.test(city)) ? "Online (Global)" : ([city, country].filter(Boolean).join(", ") || (mode === "online" ? "Online" : "TBA"));
  const startRaw = ev.start_date || "";
  const startMs = new Date(startRaw).getTime();
  const ist = !isNaN(startMs) ? formatIstParts(startMs) : { date: isoDate(startRaw), time: timeFromIso(startRaw) };
  const tracks = source === "cncf"
    ? ["Cloud Native", "Kubernetes", "DevOps", "Open Source"]
    : [typeTitle].filter(Boolean);
  return {
    id: `${source}:${ev.id || title.slice(0, 24).replace(/\W+/g, "")}`,
    rawId: String(ev.id || ""),
    source,
    category: "event",
    kind: "event",
    name: title,
    organizer: ch.title || (source === "cncf" ? "CNCF Community" : "Google Developer Groups"),
    mode,
    location: loc,
    country: country || (isVirtual ? "Global" : ""),
    isIndia,
    feeType: "free",
    feeLabel: "Free",
    prize: "Networking & learning",
    teamSize: "Solo / Open",
    eligibility: "Open to developers & students",
    tracks,
    summary: stripHtml(ev.description_short || typeTitle || `${source.toUpperCase()} technical community event`).slice(0, 260),
    registrations: 0,
    link: String(ev.url || ev.event_url || "").trim(),
    eff: 3,
    milestones: ist.date ? [{ type: "Event", label: typeTitle || "Tech event", date: ist.date, time: ist.time }] : [],
    detailLoaded: true
  };
}

async function fetchJson(url, fetchImpl) {
  const f = fetchImpl || fetch;
  const r = await f(url, { headers: { "User-Agent": UA, Accept: "application/json" }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

export async function discoverOpportunities(params = {}, fetchImpl) {
  const rawCat = String(params.category || "all").toLowerCase();
  const category = rawCat === "ambassador" ? "all" : rawCat;
  const mode = String(params.mode || "all").toLowerCase();
  const scope = String(params.scope || "all").toLowerCase();
  const fee = String(params.fee || "all").toLowerCase();
  const location = String(params.location || "").trim().toLowerCase();
  const q = String(params.q || "").trim();
  const perSource = Math.max(6, Math.min(20, parseInt(params.limit, 10) || 14));
  const today = new Date().toISOString().slice(0, 10);

  const tasks = [];
  const sources = [];
  const errors = [];
  const markSource = s => { if (!sources.includes(s)) sources.push(s); };

  const qEnc = q ? `&searchTerm=${encodeURIComponent(q)}` : "";
  const want = cat => category === "all" || category === cat;

  if (want("hackathon")) {
    tasks.push(
      fetchJson(`https://unstop.com/api/public/opportunity/search-result?opportunity=hackathons&per_page=${perSource}&oppstatus=open${qEnc}`, fetchImpl)
        .then(j => { markSource("unstop:hackathons"); return ((j.data && j.data.data) || []).map(x => mapUnstopItem(x, "hackathon")); })
        .catch(e => { errors.push(`unstop-hackathons: ${e.message}`); return []; })
    );
    const dq = q ? `&search=${encodeURIComponent(q)}` : "";
    tasks.push(
      fetchJson(`https://devpost.com/api/hackathons?page=1&per_page=${perSource}&open_state[]=open${dq}`, fetchImpl)
        .then(j => { markSource("devpost"); return ((j.hackathons) || []).map(mapDevpostItem); })
        .catch(e => { errors.push(`devpost: ${e.message}`); return []; })
    );
  }

  if (want("competition")) {
    const compQueries = q ? [q] : ["coding", "engineering"];
    for (const term of compQueries) {
      tasks.push(
        fetchJson(`https://unstop.com/api/public/opportunity/search-result?opportunity=competitions&per_page=${perSource}&oppstatus=open&searchTerm=${encodeURIComponent(term)}`, fetchImpl)
          .then(j => { markSource("unstop:competitions"); return ((j.data && j.data.data) || []).map(x => mapUnstopItem(x, "competition")); })
          .catch(e => { errors.push(`unstop-competitions: ${e.message}`); return []; })
      );
    }
    tasks.push(
      fetchJson("https://codeforces.com/api/contest.list?gym=false", fetchImpl)
        .then(j => {
          markSource("codeforces");
          const nowSec = Date.now() / 1000;
          return (j.result || [])
            .filter(c => c && c.phase === "BEFORE" && Number(c.startTimeSeconds) > nowSec)
            .sort((a, b) => a.startTimeSeconds - b.startTimeSeconds)
            .slice(0, 6)
            .map(mapCodeforcesItem);
        })
        .catch(e => { errors.push(`codeforces: ${e.message}`); return []; })
    );
  }

  if (want("quiz")) {
    const quizQueries = q ? [q] : ["tech", "coding"];
    for (const term of quizQueries) {
      tasks.push(
        fetchJson(`https://unstop.com/api/public/opportunity/search-result?opportunity=quizzes&per_page=${perSource}&oppstatus=open&searchTerm=${encodeURIComponent(term)}`, fetchImpl)
          .then(j => { markSource("unstop:quizzes"); return ((j.data && j.data.data) || []).map(x => mapUnstopItem(x, "quiz")); })
          .catch(e => { errors.push(`unstop-quizzes: ${e.message}`); return []; })
      );
    }
  }

  if (want("internship")) {
    const internQueries = q ? [q] : ["software", "engineering"];
    for (const term of internQueries) {
      tasks.push(
        fetchJson(`https://unstop.com/api/public/opportunity/search-result?opportunity=internships&per_page=${perSource}&oppstatus=open&searchTerm=${encodeURIComponent(term)}`, fetchImpl)
          .then(j => { markSource("unstop:internships"); return ((j.data && j.data.data) || []).map(x => mapUnstopItem(x, "internship")); })
          .catch(e => { errors.push(`unstop-internships: ${e.message}`); return []; })
      );
    }
    const remCats = ["software-dev", "data"];
    const rq = q ? `&search=${encodeURIComponent(q + " intern")}` : "&search=intern";
    for (const rc of remCats) {
      tasks.push(
        fetchJson(`https://remotive.com/api/remote-jobs?category=${rc}&limit=16${rq}`, fetchImpl)
          .then(j => {
            markSource("remotive");
            return ((j.jobs) || [])
              .filter(x => /intern|trainee|graduate|apprentice|fellow/i.test(`${x.title || ""} ${(x.tags || []).join(" ")}`))
              .slice(0, 8)
              .map(mapRemotiveItem);
          })
          .catch(e => { errors.push(`remotive: ${e.message}`); return []; })
      );
    }
  }

  if (want("event")) {
    const evSearch = q ? q : "tech";
    tasks.push(
      fetchJson(`https://unstop.com/api/public/opportunity/search-result?opportunity=workshops&per_page=${perSource}&oppstatus=open&searchTerm=${encodeURIComponent(evSearch)}`, fetchImpl)
        .then(j => { markSource("unstop:workshops"); return ((j.data && j.data.data) || []).map(x => mapUnstopItem(x, "event")); })
        .catch(e => { errors.push(`unstop-workshops: ${e.message}`); return []; })
    );
    tasks.push(
      fetchJson(`https://unstop.com/api/public/opportunity/search-result?opportunity=conferences&per_page=${perSource}&oppstatus=open&searchTerm=${encodeURIComponent(evSearch)}`, fetchImpl)
        .then(j => { markSource("unstop:conferences"); return ((j.data && j.data.data) || []).map(x => mapUnstopItem(x, "event")); })
        .catch(e => { errors.push(`unstop-conferences: ${e.message}`); return []; })
    );
    tasks.push(
      fetchJson(`https://unstop.com/api/public/opportunity/search-result?opportunity=all&per_page=10&oppstatus=open&searchTerm=${encodeURIComponent(q ? `${q} conclave` : "tech conclave")}`, fetchImpl)
        .then(j => { markSource("unstop:conclaves"); return ((j.data && j.data.data) || []).map(x => mapUnstopItem(x, "event")); })
        .catch(e => { errors.push(`unstop-conclaves: ${e.message}`); return []; })
    );
    tasks.push(
      fetchJson("https://community.cncf.io/api/search/?result_types=upcoming_event&page_size=20", fetchImpl)
        .then(j => {
          markSource("cncf");
          return (j.results || [])
            .filter(x => x && isoDate(x.start_date) >= today)
            .map(x => mapCommunityEventItem(x, "cncf"));
        })
        .catch(e => { errors.push(`cncf: ${e.message}`); return []; })
    );
    tasks.push(
      fetchJson("https://gdg.community.dev/api/search/?result_types=upcoming_event&page_size=24", fetchImpl)
        .then(j => {
          markSource("gdg");
          return (j.results || [])
            .filter(x => x && isoDate(x.start_date) >= today)
            .map(x => mapCommunityEventItem(x, "gdg"));
        })
        .catch(e => { errors.push(`gdg: ${e.message}`); return []; })
    );
  }

  const buckets = await Promise.all(tasks);
  const seenUrls = new Set();
  const rawItems = [];
  for (const list of buckets) {
    for (const it of list) {
      if (!it || !it.name) continue;
      if (!isTechnicalOpportunity(it)) continue; // B.Tech technical-only & zero campus ambassadors
      const key = (it.link || it.id).toLowerCase().replace(/\/+$/, "");
      if (seenUrls.has(key)) continue;
      seenUrls.add(key);
      rawItems.push(it);
    }
  }

  // Filter strictly on B.Tech technical rules + user criteria, ordered chronologically with silent default regional tie-break
  const items = applyDiscoverFiltersAndSort(rawItems, {
    category, mode, scope, fee, location, q,
    dateWin: params.dateWin || "all",
    fromDate: params.fromDate || "",
    sort: params.sort || "date_asc"
  }, today);

  // When browsing "all", keep the soonest items across all 5 categories up to 60, then preserve strict chronological order
  let out = items;
  if (category === "all" && items.length > 60) {
    const groups = ["hackathon", "internship", "quiz", "competition", "event"].map(c => items.filter(x => x.category === c));
    const picked = [];
    for (let round = 0; picked.length < 60; round++) {
      let added = false;
      for (const g of groups) {
        if (round < g.length && picked.length < 60) {
          picked.push(g[round]);
          added = true;
        }
      }
      if (!added) break;
    }
    out = applyDiscoverFiltersAndSort(picked, {
      category: "all", mode, scope, fee, location, q,
      dateWin: params.dateWin || "all",
      fromDate: params.fromDate || "",
      sort: params.sort || "date_asc"
    }, today);
  } else {
    out = items.slice(0, 60);
  }

  return {
    items: out,
    sources,
    errors,
    fetchedAt: Date.now()
  };
}

export async function fetchOpportunityDetail(params = {}, fetchImpl) {
  const source = String(params.source || "").toLowerCase();
  const rawId = String(params.rawId || params.id || "").replace(/^(unstop|devpost|remotive|codeforces|cncf|gdg):/, "");
  const link = String(params.link || "").trim();
  const today = String(params.today || new Date().toISOString().slice(0, 10));

  if (source === "unstop" && /^\d+$/.test(rawId)) {
    const j = await fetchJson(`https://unstop.com/api/public/competition/${rawId}`, fetchImpl);
    const c = (j.data && j.data.competition) || {};
    const text = stripHtml(c.details || "");
    const mapped = mapUnstopItem(Object.assign({}, c, { id: rawId }), params.category || "all");
    const fee = parseUnstopFee(c, text);
    const milestones = [...mapped.milestones];
    for (const rd of (Array.isArray(c.rounds) ? c.rounds : [])) {
      if (!rd || (!rd.name && !rd.end_date && !rd.start_date)) continue;
      const d = isoDate(rd.end_date || rd.start_date);
      if (d && d >= today) {
        milestones.push({
          type: classifyMilestoneType(rd.name || (rd.is_submission ? "Submission" : "Round"), rd.is_submission ? "Submission" : "Round"),
          label: String(rd.name || "Round").slice(0, 70),
          date: d,
          endDate: isoDate(rd.end_date) !== isoDate(rd.start_date) ? isoDate(rd.end_date) : "",
          time: timeFromIso(rd.end_date || rd.start_date)
        });
      }
    }
    for (const extra of extractDatesFromText(text, today)) {
      milestones.push(extra);
    }
    const prizeFromText = !mapped.prize ? (text.match(/(?:prize\s*pool|prizes?\s*worth|total\s*prizes?|stipend)[:\s–-]*((?:₹|rs\.?|inr|\$)\s*[\d,]+(?:\s*(?:k|lakh|lakhs|cr|crore|\+))?)/i) || [])[1] || "" : mapped.prize;
    const teamFromText = !mapped.teamSize ? (text.match(/team\s*size[:\s–-]*([1-9]\s*(?:-|to|–)\s*\d{1,2}\s*members?|\d{1,2}\s*members?|solo|individual)/i) || [])[1] || "" : mapped.teamSize;
    return Object.assign(mapped, {
      feeType: fee.feeType,
      feeLabel: fee.feeLabel,
      prize: prizeFromText,
      teamSize: teamFromText,
      summary: text.slice(0, 1400),
      milestones: dedupeMilestones(milestones),
      detailLoaded: true
    });
  }

  if (link && /^https?:\/\//i.test(link)) {
    const meta = await scrapeCompetitionUrl(link, { today });
    const milestones = (Array.isArray(meta.dates) ? meta.dates : []).map(x => ({
      type: classifyMilestoneType(x.label || x.type, "Other"),
      label: x.label || "Deadline",
      date: x.date,
      time: meta.time || ""
    }));
    return {
      id: params.id || link,
      source: source || "web",
      name: meta.name || "",
      organizer: meta.organizer || "",
      location: meta.location || "",
      feeLabel: meta.fee || "",
      feeType: meta.fee ? (/free|0\b/i.test(meta.fee) ? "free" : "paid") : undefined,
      prize: meta.prize || "",
      summary: meta.description || "",
      milestones: dedupeMilestones(milestones),
      detailLoaded: true
    };
  }

  return { ok: false, error: "No detail URL or Unstop ID provided." };
}

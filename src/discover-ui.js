// Discover UI controller: live search, full details, clash comparison, and multi-competition smart scheduler.
import { discoverWithGemini } from "./ai.js";
import {
  analyzeOpportunityClashes,
  analyzeTrackedClashes,
  applyDiscoverFiltersAndSort,
  buildMultiEventPlan,
  DISCOVER_CATEGORIES,
  existingMilestones,
  isTechnicalOpportunity,
  MILESTONE_TYPES,
  recommendBetween
} from "./discover.js";

const FLT_KEY = "sk_disc_flt";
const DEFAULT_FLT = { category: "all", scope: "all", mode: "all", fee: "all", dateWin: "all", fromDate: "", sort: "date_asc", location: "", q: "", useAi: true };

function loadFlt() {
  try {
    const f = Object.assign({}, DEFAULT_FLT, JSON.parse(localStorage.getItem(FLT_KEY) || "{}"));
    if (f.category === "ambassador") f.category = "all";
    return f;
  } catch { return Object.assign({}, DEFAULT_FLT); }
}
function saveFlt(f) {
  try { localStorage.setItem(FLT_KEY, JSON.stringify(f)); } catch {}
}

function apiBase(getPublicWebUrl, isNative) {
  if (isNative) return getPublicWebUrl();
  return "";
}

function remMs(dateStr, timeStr, leadMin = 0) {
  const parts = String(timeStr || "09:00").split(":");
  const d = new Date(dateStr + "T00:00:00");
  if (isNaN(d.getTime())) return 0;
  d.setHours(Math.max(0, Math.min(23, +parts[0] || 9)), Math.max(0, Math.min(59, +parts[1] || 0)), 0, 0);
  return d.getTime() - Math.max(0, Number(leadMin) || 0) * 60000;
}

export function createDiscoverUi(deps) {
  const { W, $, aiCfg, nat, getPublicWebUrl, gcalConnected, runGcalSync } = deps;
  const A = W.A;

  let flt = loadFlt();
  let rawItems = [];
  let items = [];
  let sources = [];
  let apiWarn = "";
  let loading = false;
  let fetchedOnce = false;
  let selIds = new Set();
  let detailBusyId = "";
  let planState = null;

  function findOpp(id) {
    return items.find(x => x.id === id) || null;
  }

  function isAlreadyTracked(opp) {
    if (!W.S || !Array.isArray(W.S.comps) || !opp) return false;
    const lk = String(opp.link || "").trim().toLowerCase().replace(/\/+$/, "");
    const nm = String(opp.name || "").trim().toLowerCase();
    return W.S.comps.some(c => {
      const cl = String(c.link || "").trim().toLowerCase().replace(/\/+$/, "");
      return (lk && cl && cl === lk) || String(c.name || "").trim().toLowerCase() === nm;
    });
  }

  function clashBadge(status, counts) {
    if (status === "hard") return '<span class="chip w">Clash (' + counts.hard + ')</span>';
    if (status === "soft") return '<span class="chip p1">Busy day (' + counts.soft + ')</span>';
    if (status === "ok") return '<span class="chip g">Compatible (' + counts.compatible + ')</span>';
    return '<span class="chip">No clash</span>';
  }

  function catLabel(cat) {
    return ({ hackathon: "Hackathon", internship: "Tech Internship", quiz: "Tech Quiz", competition: "Tech Competition", event: "Tech Event" })[cat] || "Tech Event";
  }

  function renderHtml() {
    const hasAi = !!(aiCfg && aiCfg().key);
    const existing = existingMilestones(W.S);
    const selectedOpps = items.filter(x => selIds.has(x.id));
    const selBar = selectedOpps.length
      ? '<div class="ds-bar"><span><b>' + selectedOpps.length + '</b> selected for multi-event plan</span><div class="row" style="gap:6px"><button type="button" class="btn s" style="padding:6px 10px;font-size:12px" data-a="dsclr">Clear</button><button type="button" class="btn" style="padding:6px 12px;font-size:12px;background:var(--md);color:#1F2A22;box-shadow:none" data-a="dsplan">Build smart plan</button></div></div>'
      : "";

    const fltHtml =
      '<div class="ds-flt">' +
        '<div class="lb" style="margin-bottom:6px">Discover B.Tech technical opportunities (India &amp; worldwide)</div>' +
        '<div class="chips" style="padding:2px 0 6px">' +
          DISCOVER_CATEGORIES.map(x =>
            '<button type="button" class="fl' + (flt.category === x[0] ? " on" : "") + '" data-a="dsfcat" data-i="' + x[0] + '">' + x[1] + '</button>'
          ).join("") +
        '</div>' +
        '<div class="grid3" style="gap:6px;margin-top:4px">' +
          '<select id="ds_scope" aria-label="Region" style="padding:8px;font-size:12.5px">' +
            [["all", "India + Global"], ["india", "India only"], ["worldwide", "Worldwide"]].map(x => '<option value="' + x[0] + '"' + (flt.scope === x[0] ? " selected" : "") + '>' + x[1] + '</option>').join("") +
          '</select>' +
          '<select id="ds_mode" aria-label="Mode" style="padding:8px;font-size:12.5px">' +
            [["all", "Any mode"], ["online", "Online"], ["offline", "Offline"], ["hybrid", "Hybrid"]].map(x => '<option value="' + x[0] + '"' + (flt.mode === x[0] ? " selected" : "") + '>' + x[1] + '</option>').join("") +
          '</select>' +
          '<select id="ds_fee" aria-label="Entry fee" style="padding:8px;font-size:12.5px">' +
            [["all", "Free / Paid"], ["free", "Free only"], ["paid", "Paid only"]].map(x => '<option value="' + x[0] + '"' + (flt.fee === x[0] ? " selected" : "") + '>' + x[1] + '</option>').join("") +
          '</select>' +
        '</div>' +
        '<div class="grid3" style="gap:6px;margin-top:6px">' +
          '<select id="ds_win" aria-label="Date range" style="padding:8px;font-size:12.5px">' +
            [["all", "All dates"], ["7d", "Next 7 days"], ["30d", "Next 30 days"], ["90d", "Next 90 days"]].map(x => '<option value="' + x[0] + '"' + (flt.dateWin === x[0] ? " selected" : "") + '>' + x[1] + '</option>').join("") +
          '</select>' +
          '<input id="ds_from" type="date" aria-label="From date" value="' + W.esc(flt.fromDate || "") + '" style="padding:7px 8px;font-size:12px">' +
          '<select id="ds_sort" aria-label="Sort order" style="padding:8px;font-size:12.5px">' +
            [["date_asc", "Nearest first"], ["date_desc", "Latest first"], ["popular", "Most popular"]].map(x => '<option value="' + x[0] + '"' + (flt.sort === x[0] ? " selected" : "") + '>' + x[1] + '</option>').join("") +
          '</select>' +
        '</div>' +
        '<div class="grid2" style="gap:6px;margin-top:6px">' +
          '<input id="ds_loc" placeholder="City / country (optional)" value="' + W.esc(flt.location) + '" style="padding:9px 10px;font-size:13px">' +
          '<input id="ds_q" placeholder="Keyword (AI, Web3, Python…)" value="' + W.esc(flt.q) + '" style="padding:9px 10px;font-size:13px">' +
        '</div>' +
        (hasAi ? '<label class="sw" style="margin:6px 0 4px;font-size:12.5px"><input id="ds_ai" type="checkbox"' + (flt.useAi ? " checked" : "") + '> Also search live web via Gemini AI (best for meetups, conclaves &amp; tech fests)</label>' : '<div class="mu" style="margin-top:6px;font-size:12px">Add a Gemini API key in <b>You → AI</b> to unlock live AI web search for extra tech meetups, conclaves &amp; global events.</div>') +
        '<div class="mu" style="margin-top:6px;font-size:11.5px;line-height:1.4">Sources: Unstop (tech), Devpost, Codeforces, Remotive (software/data), CNCF &amp; GDG Community' + (hasAi ? ' + Gemini AI Search' : '') + '. Non-tech &amp; campus ambassador listings are filtered out.</div>' +
        '<div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap">' +
          '<button type="button" class="btn f1" data-a="dssearch"' + (loading ? " disabled" : "") + '>' + (loading ? "Searching live…" : "Search live") + '</button>' +
          '<button type="button" class="btn s" data-a="dsmanplan">Manual multi-plan</button>' +
        '</div>' +
      '</div>';

    let body = "";
    if (apiWarn) body += '<div class="sg" style="margin-top:4px">' + W.esc(apiWarn) + '</div>';
    if (loading && !items.length) {
      body += '<div class="empty"><div class="ty" style="justify-content:center"><i></i><i></i><i></i></div>Fetching technical hackathons, internships, quizzes, competitions &amp; events…</div>';
    } else if (!items.length) {
      body += '<div class="empty">' + (fetchedOnce ? "No matches for these filters. Try broadening Location, Mode, or Fee." : "Tap <b>Search live</b> to fetch open opportunities matching your filters.") + '</div>';
    } else {
      body += '<div class="mu" style="margin:4px 0">Showing <b>' + items.length + '</b> live opportunit' + (items.length === 1 ? "y" : "ies") + (sources.length ? " · " + W.esc(sources.join(", ")) : "") + '</div>';
      body += items.map(opp => {
        const tracked = isAlreadyTracked(opp);
        const sel = selIds.has(opp.id);
        const cl = analyzeOpportunityClashes(opp, existing, []);
        const nxt = opp.milestones && opp.milestones[0];
        const firstConflict = cl.hard[0] || cl.soft[0] || null;
        return '<div class="ds-card' + (sel ? " sel" : "") + '">' +
          '<div class="row sp" style="gap:6px;align-items:flex-start">' +
            '<div class="f1" style="min-width:0">' +
              '<div><span class="chip">' + catLabel(opp.category) + '</span> <span class="chip">' + W.esc(opp.mode) + '</span> <span class="chip ' + (opp.feeType === "free" ? "g" : "") + '">' + W.esc(opp.feeLabel || "See link") + '</span> ' + clashBadge(cl.status, { hard: cl.hard.length, soft: cl.soft.length, compatible: cl.compatible.length }) + '</div>' +
              '<h3>' + W.esc(opp.name) + '</h3>' +
              '<div class="mu">' + W.esc(opp.organizer || "Organizer listed on link") + (opp.location ? " · " + W.esc(opp.location) : "") + '</div>' +
            '</div>' +
            '<label style="display:flex;align-items:center;gap:4px;font:500 10.5px var(--mono);color:var(--mu);cursor:pointer;flex:none"><input type="checkbox" data-a="dstog" data-i="' + W.esc(opp.id) + '"' + (sel ? " checked" : "") + ' style="width:18px;height:18px;accent-color:var(--vm)">Plan</label>' +
          '</div>' +
          '<div class="chips" style="padding:6px 0 4px">' +
            (nxt ? '<span class="chip g">' + W.esc(nxt.type) + ': ' + W.fdate(nxt.date) + '</span>' : "") +
            (opp.prize ? '<span class="chip">Prize: ' + W.esc(opp.prize) + '</span>' : "") +
            (opp.teamSize ? '<span class="chip">Team: ' + W.esc(opp.teamSize) + '</span>' : "") +
            (opp.registrations ? '<span class="chip">' + opp.registrations.toLocaleString("en-IN") + ' reg</span>' : "") +
          '</div>' +
          (opp.summary ? '<div class="mu" style="font-size:12.5px;margin-bottom:6px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">' + W.esc(opp.summary) + '</div>' : "") +
          '<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px">' +
            '<button type="button" class="btn s" style="padding:7px 11px;font-size:12px" data-a="dsopen" data-i="' + W.esc(opp.id) + '">Full details</button>' +
            (firstConflict ? '<button type="button" class="btn s" style="padding:7px 11px;font-size:12px;border-color:var(--vm)" data-a="dscmp" data-i="' + W.esc(opp.id) + '">Compare</button>' : "") +
            (tracked
              ? '<span class="chip g" style="margin:0">Already tracked</span>'
              : '<button type="button" class="btn" style="padding:7px 12px;font-size:12px" data-a="dsapprove" data-i="' + W.esc(opp.id) + '">Approve &amp; schedule</button>') +
          '</div>' +
        '</div>';
      }).join("");
    }
    return fltHtml + selBar + body;
  }

  function readFilterInputs() {
    if ($("ds_scope")) flt.scope = $("ds_scope").value;
    if ($("ds_mode")) flt.mode = $("ds_mode").value;
    if ($("ds_fee")) flt.fee = $("ds_fee").value;
    if ($("ds_win")) flt.dateWin = $("ds_win").value;
    if ($("ds_from")) flt.fromDate = $("ds_from").value;
    if ($("ds_sort")) flt.sort = $("ds_sort").value;
    if ($("ds_loc")) flt.location = $("ds_loc").value.trim();
    if ($("ds_q")) flt.q = $("ds_q").value.trim();
    if ($("ds_ai")) flt.useAi = !!$("ds_ai").checked;
    saveFlt(flt);
  }

  async function runSearch() {
    readFilterInputs();
    loading = true;
    apiWarn = "";
    sources = [];
    W.render();
    let collected = [];
    const srvBase = apiBase(getPublicWebUrl, nat.isNative);
    try {
      const res = await fetch(srvBase + "/api/discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(flt)
      });
      const ct = (res.headers.get("content-type") || "").toLowerCase();
      if (!res.ok || !ct.includes("application/json")) throw new Error("Discovery API not deployed yet on " + (srvBase || "this host"));
      const data = await res.json();
      collected = Array.isArray(data.items) ? data.items : [];
      if (Array.isArray(data.sources)) sources.push(...data.sources);
    } catch (e) {
      apiWarn = "Public catalog API unavailable right now (" + ((e && e.message) || "offline") + ").";
    }

    const cfg = aiCfg && aiCfg();
    if (flt.useAi && cfg && cfg.key) {
      try {
        const aiItems = await discoverWithGemini({ key: cfg.key, model: cfg.model, filters: flt, today: W.td() });
        if (aiItems.length) {
          sources.push("gemini-search");
          aiItems.forEach((x, idx) => {
            if (!x || !x.name) return;
            const aiCat = ["hackathon", "internship", "quiz", "competition", "event"].includes(x.category) ? x.category : "competition";
            const cand = {
              id: "ai:" + idx + ":" + String(x.name).slice(0, 20).replace(/\W+/g, ""),
              source: "gemini",
              category: aiCat,
              kind: aiCat === "internship" || aiCat === "event" ? "event" : "competition",
              name: String(x.name).trim(),
              organizer: String(x.organizer || "").trim(),
              mode: ["online", "offline", "hybrid"].includes(x.mode) ? x.mode : "online",
              location: String(x.location || "").trim(),
              country: String(x.country || "").trim(),
              isIndia: /india/i.test(`${x.country || ""} ${x.location || ""}`),
              feeType: x.feeType || "unknown",
              feeLabel: x.feeLabel || "Check link",
              prize: String(x.prize || "").trim(),
              teamSize: String(x.teamSize || "").trim(),
              eligibility: String(x.eligibility || "").trim(),
              tracks: Array.isArray(x.tracks) ? x.tracks.slice(0, 6) : [],
              summary: String(x.summary || "").trim(),
              registrations: 0,
              link: String(x.link || "").trim(),
              eff: Number(x.eff) || (aiCat === "quiz" ? 3 : aiCat === "event" ? 4 : 12),
              milestones: Array.isArray(x.milestones) ? x.milestones.filter(m => m && m.date && m.date >= W.td()) : [],
              detailLoaded: true
            };
            if (isTechnicalOpportunity(cand)) collected.push(cand);
          });
          if (apiWarn) apiWarn += " Showing live Gemini Search results instead.";
        }
      } catch (err) {
        if (!collected.length) apiWarn += " Gemini search: " + ((err && err.message) || "failed");
      }
    } else if (!collected.length && apiWarn) {
      apiWarn += " Add a Gemini key in You → AI or push/deploy to enable /api/discover.";
    }

    // Dedupe by normalized link or title, enforce technical filter, and apply default date/custom sort
    const seen = new Set();
    rawItems = collected.filter(it => {
      const k = (it.link || it.name || "").toLowerCase().replace(/\/+$/, "");
      if (!k || seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    items = applyDiscoverFiltersAndSort(rawItems, flt, W.td());
    fetchedOnce = true;
    loading = false;
    W.render();
  }

  function renderDetailSheet(opp) {
    const existing = existingMilestones(W.S);
    const cl = analyzeOpportunityClashes(opp, existing, []);
    const tracked = isAlreadyTracked(opp);
    const defAlarm = false;
    const msRows = (opp.milestones || []).map(m => {
      const mc = cl.hard.filter(x => x.mine === m).length ? '<span class="chip w">Clash</span>'
        : cl.soft.filter(x => x.mine === m).length ? '<span class="chip p1">Busy</span>'
        : cl.compatible.filter(x => x.mine === m).length ? '<span class="chip g">Compatible</span>' : "";
      return '<div class="ds-ms"><div class="tm">' + W.fdate(m.date) + '</div><div class="f1"><b>' + W.esc(m.type) + '</b>' + (m.label && m.label !== m.type ? ' · ' + W.esc(m.label) : "") + (m.time ? ' · ' + m.time : "") + '</div>' + mc + '</div>';
    }).join("") || '<div class="mu">No specific future dates listed yet — open the link or add milestones manually in the plan.</div>';

    const noteHtml = [
      ...cl.hard.map(x => '<div class="tlw" style="margin:6px 0"><b>Hard clash (' + W.fdate(x.date) + '):</b> ' + W.esc(x.reason) + ' vs <b>' + W.esc(x.other.name) + '</b> (' + W.esc(x.other.type) + ')</div>'),
      ...cl.soft.map(x => '<div class="sg" style="margin:6px 0"><b>Busy day (' + W.fdate(x.date) + '):</b> ' + W.esc(x.reason) + ' vs <b>' + W.esc(x.other.name) + '</b> (' + W.esc(x.other.type) + ')</div>'),
      ...cl.compatible.map(x => '<div class="mu" style="margin:4px 0;font-size:12px">✓ ' + W.fdate(x.date) + ' — ' + W.esc(x.reason) + ' (with ' + W.esc(x.other.name) + ')</div>')
    ].join("");

    const lk = W.safeUrl ? W.safeUrl(opp.link) : opp.link;
    const html =
      '<div id="ds_det">' +
        '<div class="lb">' + catLabel(opp.category) + ' · ' + W.esc(opp.source) + (detailBusyId === opp.id ? " · loading full dates…" : "") + '</div>' +
        '<h2 style="margin:4px 0">' + W.esc(opp.name) + '</h2>' +
        '<div class="mu" style="margin-bottom:8px">' + W.esc(opp.organizer || "Organizer") + ' · ' + W.esc(opp.mode) + (opp.location ? " · " + W.esc(opp.location) : "") + '</div>' +
        '<table class="ds-cmp">' +
          '<tr><th>Entry fee</th><td>' + W.esc(opp.feeLabel || "See link") + '</td></tr>' +
          '<tr><th>Prize / Stipend</th><td>' + W.esc(opp.prize || "See official page") + '</td></tr>' +
          '<tr><th>Team size</th><td>' + W.esc(opp.teamSize || "See rules") + '</td></tr>' +
          '<tr><th>Eligibility</th><td>' + W.esc(opp.eligibility || "Open (see link)") + '</td></tr>' +
          (opp.tracks && opp.tracks.length ? '<tr><th>Tracks / Skills</th><td>' + W.esc(opp.tracks.join(", ")) + '</td></tr>' : "") +
          (lk ? '<tr><th>Register</th><td><a href="' + W.esc(lk) + '" target="_blank" rel="noopener noreferrer">Open registration page ↗</a></td></tr>' : "") +
        '</table>' +
        (opp.summary ? '<div class="mu" style="margin:8px 0;line-height:1.5;max-height:150px;overflow-y:auto">' + W.esc(opp.summary) + '</div>' : "") +
        '<div class="lb" style="margin:10px 0 4px">Full milestone timeline</div>' + msRows +
        noteHtml +
        '<label class="sw" style="margin:10px 0 4px;font-size:13px"><input id="ds_det_al" type="checkbox"' + (defAlarm ? " checked" : "") + '> Ring like alarm for milestone reminders (off = silent)</label>' +
        '<div class="row" style="margin-top:12px;gap:6px;flex-wrap:wrap">' +
          (cl.hard.length || cl.soft.length ? '<button type="button" class="btn s" data-a="dscmp" data-i="' + W.esc(opp.id) + '">Compare clash</button>' : "") +
          '<button type="button" class="btn s" data-a="dsplanone" data-i="' + W.esc(opp.id) + '">Review plan</button>' +
          (tracked ? '<button type="button" class="btn f1" data-a="close">Already tracked</button>' : '<button type="button" class="btn f1" data-a="dsapprove" data-i="' + W.esc(opp.id) + '">Approve &amp; schedule all</button>') +
        '</div>' +
      '</div>';
    if ($("ds_det") && W.sheetOpen && W.sheetOpen()) W.fill(html); else W.sheet(html);
  }

  async function ensureDetail(opp) {
    if (!opp || opp.detailLoaded || opp.source !== "unstop") return opp;
    detailBusyId = opp.id;
    renderDetailSheet(opp);
    try {
      const srvBase = apiBase(getPublicWebUrl, nat.isNative);
      const res = await fetch(srvBase + "/api/discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "detail", source: opp.source, rawId: opp.rawId, id: opp.id, category: opp.category, link: opp.link, today: W.td() })
      });
      if (res.ok) {
        const d = await res.json();
        if (d && d.detailLoaded) {
          Object.assign(opp, d, { id: opp.id, detailLoaded: true });
        }
      }
    } catch {}
    detailBusyId = "";
    if ($("ds_det")) renderDetailSheet(opp);
    return opp;
  }

  function renderCompareSheet(a, b, clashLines, onScheduleBothId = "") {
    const rec = recommendBetween(a, b);
    const rows = [
      ["Organizer", a.organizer || "—", b.organizer || "—"],
      ["Category", catLabel(a.category), catLabel(b.category)],
      ["Mode", a.mode || "—", b.mode || "—"],
      ["Location", a.location || "—", b.location || "—"],
      ["Entry fee", a.feeLabel || "—", b.feeLabel || "—"],
      ["Prize / Stipend", a.prize || "—", b.prize || "—"],
      ["Team size", a.teamSize || "—", b.teamSize || "—"],
      ["Est. effort", (a.eff ? a.eff + "h" : "—"), (b.eff ? b.eff + "h" : "—")],
    ];
    W.sheet(
      '<div class="lb">Side-by-side comparison</div>' +
      '<h2 style="margin:4px 0 8px">Compare <em>events</em></h2>' +
      (clashLines.length ? clashLines.map(ln => '<div class="' + (ln.level === "hard" ? "tlw" : "sg") + '" style="margin:4px 0"><b>' + W.fdate(ln.date) + ':</b> ' + W.esc(ln.reason) + '</div>').join("") : "") +
      '<table class="ds-cmp"><tr><th>Criteria</th><td><b>' + W.esc(a.name) + '</b></td><td><b>' + W.esc(b.name) + '</b></td></tr>' +
      rows.map(r => '<tr><th>' + r[0] + '</th><td>' + W.esc(r[1]) + '</td><td>' + W.esc(r[2]) + '</td></tr>').join("") +
      '</table>' +
      '<div class="sg" style="margin:10px 0"><b>Suggestion:</b> ' + W.esc(rec) + '</div>' +
      '<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:10px">' +
        '<button type="button" class="btn s f1" data-a="close">Keep existing</button>' +
        (onScheduleBothId ? '<button type="button" class="btn f1" data-a="dsplanone" data-i="' + W.esc(onScheduleBothId) + '">Schedule both (smart plan)</button>' : "") +
      '</div>'
    );
  }

  function commitSchedule(oppsToAdd, planRows, alarmDefault) {
    if (!W.S) return { comps: 0, tasks: 0, calNote: "" };
    W.snap();
    const defTime = (W.S.set && W.S.set.rem) || "09:00";
    const now = Date.now();
    const oppToComp = new Map();
    let compCount = 0, taskCount = 0;

    for (const opp of (oppsToAdd || [])) {
      if (!opp || !opp.name) continue;
      let existing = W.S.comps.find(c => {
        const lk = String(opp.link || "").trim().toLowerCase().replace(/\/+$/, "");
        const cl = String(c.link || "").trim().toLowerCase().replace(/\/+$/, "");
        return (lk && cl && cl === lk) || String(c.name || "").trim().toLowerCase() === opp.name.trim().toLowerCase();
      });
      if (!existing) {
        existing = W.newComp({
          name: opp.name,
          kind: opp.kind || (opp.category === "internship" || opp.category === "event" ? "event" : "competition"),
          org: opp.organizer || "",
          loc: opp.location || opp.mode || "",
          desc: [opp.eligibility ? "Eligibility: " + opp.eligibility : "", opp.teamSize ? "Team: " + opp.teamSize : "", opp.summary || ""].filter(Boolean).join("\n"),
          link: opp.link || "",
          fee: opp.feeType === "free" ? "0" : (opp.feeLabel || ""),
          prize: opp.prize || "",
          eff: Number(opp.eff) || 0,
          status: "Interested",
          teamSize: opp.teamSize || "",
          eligibility: opp.eligibility || "",
          mode: opp.mode || "",
          category: opp.category || ""
        });
        compCount++;
      }
      oppToComp.set(opp.id, existing);
    }

    for (const row of (planRows || [])) {
      if (!row || !row.sel || !String(row.title || "").trim() || !row.date) continue;
      const isAl = row.alarm !== undefined ? !!row.alarm : !!alarmDefault;
      const trg = remMs(row.date, row.time || defTime, 10);
      if (row.kind === "milestone" && row.oppId && oppToComp.has(row.oppId)) {
        const c = oppToComp.get(row.oppId);
        const type = MILESTONE_TYPES.includes(row.type) ? row.type : "Other";
        let m = (c.ms || []).find(x => x.type === type && x.date === row.date);
        if (!m) m = W.addMs(c, type, row.date);
        const mt = W.S.tasks.find(t => t.mid === m.id);
        if (mt) {
          mt.time = row.time || defTime;
          mt.prio = Math.max(0, Math.min(2, parseInt(row.prio, 10) || 0));
          mt.rem = 1;
          mt.remAt = trg;
          mt.alarm = isAl ? 1 : 0;
          mt.nf = trg > now - 30000 ? 0 : 1;
          taskCount++;
        }
      } else {
        W.newTask({
          t: String(row.title).trim(),
          date: row.date,
          time: row.time || defTime,
          prio: Math.max(0, Math.min(2, parseInt(row.prio, 10) || 0)),
          rem: 1,
          remAt: trg,
          alarm: isAl ? 1 : 0,
          nf: trg > now - 30000 ? 0 : 1
        });
        taskCount++;
      }
    }

    W.save();
    let calNote = "";
    if (nat.isNative) {
      nat.scheduleSoon();
      calNote = nat.calEnabled && nat.calEnabled() ? " + phone Calendar" : " (turn on Calendar sync in You → Reminders)";
    } else if (gcalConnected && gcalConnected()) {
      runGcalSync({ pull: false }).catch(() => {});
      calNote = " + Google Calendar";
    } else {
      calNote = " (connect Google Calendar in You)";
    }
    return { comps: compCount, tasks: taskCount, calNote };
  }

  function renderPlanSheet(initial = false) {
    if (!planState) return;
    const st = planState;
    const selN = st.rows.filter(r => r.sel && String(r.title || "").trim()).length;
    const notes = [
      ...st.clashNotes.map(n => '<div class="' + (n.level === "hard" ? "tlw" : "sg") + '" style="margin:4px 0"><b>' + (n.level === "hard" ? "Clash" : "Busy") + ' (' + W.fdate(n.date) + '):</b> ' + W.esc(n.oppName) + ' vs ' + W.esc(n.other.name) + ' — ' + W.esc(n.reason) + '</div>'),
      ...st.compatibleNotes.slice(0, 4).map(n => '<div class="mu" style="margin:3px 0;font-size:12px">✓ ' + W.fdate(n.date) + ': ' + W.esc(n.reason) + '</div>')
    ].join("");
    const rowsHtml = st.rows.map((r, idx) =>
      '<div class="ds-plan' + (r.sel ? "" : " off") + '">' +
        '<div class="row" style="gap:6px;align-items:center">' +
          '<input type="checkbox" data-a="dsptog" data-i="' + idx + '"' + (r.sel ? " checked" : "") + ' style="width:18px;height:18px;accent-color:var(--vm);flex:none">' +
          '<input class="f1" data-dspf="title" data-dspidx="' + idx + '" value="' + W.esc(r.title) + '" placeholder="Task / milestone title" style="padding:7px 9px;font-size:13px">' +
          '<button type="button" class="ib" data-a="dspdel" data-i="' + idx + '" aria-label="Remove">✕</button>' +
        '</div>' +
        '<div class="grid3" style="gap:6px;margin-top:6px">' +
          '<input type="date" data-dspf="date" data-dspidx="' + idx + '" value="' + W.esc(r.date) + '" style="padding:6px 8px;font-size:12px">' +
          '<input type="time" data-dspf="time" data-dspidx="' + idx + '" value="' + W.esc(r.time) + '" style="padding:6px 8px;font-size:12px">' +
          '<select data-dspf="prio" data-dspidx="' + idx + '" style="padding:6px 8px;font-size:12px"><option value="0"' + (r.prio === 0 ? " selected" : "") + '>Normal</option><option value="1"' + (r.prio === 1 ? " selected" : "") + '>Med</option><option value="2"' + (r.prio === 2 ? " selected" : "") + '>★ High</option></select>' +
        '</div>' +
        '<div class="row sp" style="margin-top:6px;gap:6px;flex-wrap:wrap">' +
          '<span class="chip ' + (r.kind === "milestone" ? "g" : "") + '" style="margin:0">' + W.esc(r.type) + '</span>' +
          '<label class="sw" style="margin:0;font-size:12px"><input type="checkbox" data-a="dspalm" data-i="' + idx + '"' + (r.alarm ? " checked" : "") + ' style="width:16px;height:16px"> Ring alarm</label>' +
        '</div>' +
      '</div>'
    ).join("") || '<div class="mu">No steps yet — tap <b>+ Add manual step</b> below.</div>';

    const gcalHint = (!nat.isNative && (!gcalConnected || !gcalConnected()))
      ? '<div class="mu" style="font-size:12px;margin:4px 0">Connect Google Calendar in <b>You → Google Calendar</b> to push all approved dates automatically.</div>'
      : "";
    const html =
      '<div id="ds_plan_sh">' +
        '<h2>Smart <em>schedule plan</em></h2>' +
        '<div class="mu" style="margin-bottom:6px">' + selN + ' step' + (selN === 1 ? "" : "s") + ' ready across ' + st.opps.length + ' selected event' + (st.opps.length === 1 ? "" : "s") + '. Edit anything or add manual steps before approving.</div>' +
        gcalHint + notes +
        '<div style="margin:8px 0"><button type="button" class="chip g" data-a="dspadd" style="margin:0">+ Add manual step</button></div>' +
        rowsHtml +
        '<div class="row" style="margin-top:12px;gap:8px;position:sticky;bottom:0;background:var(--pp);padding-top:8px">' +
          '<button type="button" class="btn s" data-a="close">Cancel</button>' +
          '<button type="button" class="btn f1" data-a="dspsave"' + (selN ? "" : " disabled") + '>Approve &amp; schedule ' + selN + '</button>' +
        '</div>' +
      '</div>';
    if (initial || !$("ds_plan_sh")) W.sheet(html); else W.fill(html);
  }

  /* ---- Actions ---- */
  A.dsfcat = i => { flt.category = i || "all"; saveFlt(flt); W.render(); if (fetchedOnce) runSearch(); };
  A.dssearch = () => { runSearch().catch(() => {}); };
  A.dstog = (i, b) => { if (b && b.checked) selIds.add(i); else selIds.delete(i); W.render(); };
  A.dsclr = () => { selIds.clear(); W.render(); };
  A.dsopen = i => {
    const opp = findOpp(i);
    if (!opp) return;
    renderDetailSheet(opp);
    ensureDetail(opp).catch(() => {});
  };
  A.dsapprove = async i => {
    const opp = findOpp(i);
    if (!opp) return;
    if (opp.source === "unstop" && !opp.detailLoaded) await ensureDetail(opp);
    const al = !!($("ds_det_al") && $("ds_det_al").checked);
    const plan = buildMultiEventPlan([opp], W.S, { today: W.td(), defTime: (W.S && W.S.set && W.S.set.rem) || "09:00", alarm: al });
    if (plan.clashNotes.some(n => n.level === "hard")) {
      planState = plan;
      renderPlanSheet(true);
      W.toast("Hard clash detected — review or compare before approving");
      return;
    }
    const r = commitSchedule([opp], plan.rows, al);
    selIds.delete(opp.id);
    if (W.sheetOpen && W.sheetOpen()) W.close();
    W.render();
    W.toast("Scheduled " + opp.name + " (" + r.tasks + " alerts)" + r.calNote, 1);
  };
  A.dscmp = i => {
    const opp = findOpp(i);
    if (!opp) return;
    const cl = analyzeOpportunityClashes(opp, existingMilestones(W.S), []);
    const conflict = cl.hard[0] || cl.soft[0] || cl.compatible[0];
    if (!conflict) { W.toast("No overlapping dates with your schedule"); return; }
    renderCompareSheet(conflict.other, opp, cl.hard.concat(cl.soft, cl.compatible), opp.id);
  };
  A.dscmpday = d => {
    const tr = analyzeTrackedClashes(W.S, W.td());
    const rec = tr.hardDays.concat(tr.softDays, tr.compatibleDays).find(x => x.d === d);
    if (!rec || !rec.pairs.length) { W.toast("No clash on that day"); return; }
    const p = rec.pairs[0];
    renderCompareSheet(p.a, p.b, rec.pairs.map(x => ({ date: d, level: x.level, reason: x.reason })), "");
  };
  A.dsplanone = i => {
    const opp = findOpp(i);
    if (!opp) return;
    planState = buildMultiEventPlan([opp], W.S, { today: W.td(), defTime: (W.S && W.S.set && W.S.set.rem) || "09:00", alarm: false });
    renderPlanSheet(true);
  };
  A.dsplan = () => {
    const opps = items.filter(x => selIds.has(x.id));
    if (!opps.length) { W.toast("Select 1 or more opportunities first"); return; }
    planState = buildMultiEventPlan(opps, W.S, { today: W.td(), defTime: (W.S && W.S.set && W.S.set.rem) || "09:00", alarm: false });
    renderPlanSheet(true);
  };
  A.dsmanplan = () => {
    planState = { opps: [], rows: [{ id: "man_" + Date.now(), oppId: "", oppName: "", kind: "prep", type: "Registration", title: "", date: W.td(), time: (W.S && W.S.set && W.S.set.rem) || "09:00", prio: 1, alarm: false, sel: true, source: "manual" }], clashNotes: [], compatibleNotes: [] };
    renderPlanSheet(true);
  };
  A.dsptog = (i, b) => { if (!planState || !planState.rows[+i]) return; planState.rows[+i].sel = !!(b && b.checked); renderPlanSheet(false); };
  A.dspalm = (i, b) => { if (!planState || !planState.rows[+i]) return; planState.rows[+i].alarm = !!(b && b.checked); };
  A.dspdel = i => { if (!planState) return; planState.rows.splice(+i, 1); renderPlanSheet(false); };
  A.dspadd = () => {
    if (!planState) return;
    planState.rows.push({ id: "man_" + Date.now(), oppId: "", oppName: "", kind: "prep", type: "Prep", title: "", date: W.td(), time: "09:00", prio: 0, alarm: false, sel: true, source: "manual" });
    renderPlanSheet(false);
  };
  A.dspsave = () => {
    if (!planState) return;
    const r = commitSchedule(planState.opps, planState.rows, false);
    planState.opps.forEach(o => selIds.delete(o.id));
    planState = null;
    W.close();
    W.render();
    W.toast("Scheduled " + r.comps + " event" + (r.comps === 1 ? "" : "s") + " & " + r.tasks + " alert" + (r.tasks === 1 ? "" : "s") + r.calNote, 1);
  };

  document.addEventListener("input", e => {
    const t = e.target;
    if (t.dataset && t.dataset.dspf && planState) {
      const r = planState.rows[+t.dataset.dspidx];
      if (r) r[t.dataset.dspf] = t.dataset.dspf === "prio" ? (parseInt(t.value, 10) || 0) : t.value;
    }
    if (t.id === "ds_loc") { flt.location = t.value; saveFlt(flt); }
    if (t.id === "ds_q") { flt.q = t.value; saveFlt(flt); }
  });
  document.addEventListener("change", e => {
    const t = e.target;
    if (t.id === "ds_scope") { flt.scope = t.value; saveFlt(flt); }
    else if (t.id === "ds_mode") { flt.mode = t.value; saveFlt(flt); if (rawItems.length) { items = applyDiscoverFiltersAndSort(rawItems, flt, W.td()); W.render(); } }
    else if (t.id === "ds_fee") { flt.fee = t.value; saveFlt(flt); if (rawItems.length) { items = applyDiscoverFiltersAndSort(rawItems, flt, W.td()); W.render(); } }
    else if (t.id === "ds_win") { flt.dateWin = t.value; saveFlt(flt); if (rawItems.length) { items = applyDiscoverFiltersAndSort(rawItems, flt, W.td()); W.render(); } }
    else if (t.id === "ds_from") { flt.fromDate = t.value; saveFlt(flt); if (rawItems.length) { items = applyDiscoverFiltersAndSort(rawItems, flt, W.td()); W.render(); } }
    else if (t.id === "ds_sort") { flt.sort = t.value; saveFlt(flt); if (rawItems.length) { items = applyDiscoverFiltersAndSort(rawItems, flt, W.td()); W.render(); } }
    else if (t.id === "ds_ai") { flt.useAi = !!t.checked; saveFlt(flt); }
    if (t.dataset && t.dataset.dspf && planState) {
      const r = planState.rows[+t.dataset.dspidx];
      if (r) r[t.dataset.dspf] = t.dataset.dspf === "prio" ? (parseInt(t.value, 10) || 0) : t.value;
    }
  });

  return {
    renderHtml,
    onOpen() { if (!fetchedOnce && !loading) runSearch().catch(() => {}); },
    openWith(overrides = {}) {
      if (overrides && typeof overrides === "object") {
        if (overrides.category && ["all", "hackathon", "internship", "quiz", "competition", "event"].includes(overrides.category)) flt.category = overrides.category;
        if (overrides.mode && ["all", "online", "offline", "hybrid"].includes(overrides.mode)) flt.mode = overrides.mode;
        if (overrides.fee && ["all", "free", "paid"].includes(overrides.fee)) flt.fee = overrides.fee;
        if (typeof overrides.q === "string") flt.q = overrides.q.trim();
        if (typeof overrides.location === "string") flt.location = overrides.location.trim();
        saveFlt(flt);
      }
      runSearch().catch(() => {});
    },
    trackedClashes: () => analyzeTrackedClashes(W.S, W.td())
  };
}

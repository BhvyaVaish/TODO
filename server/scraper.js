import dns from "node:dns/promises";
import net from "node:net";

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

export function isPrivateIp(ip) {
  if (!ip) return true;
  if (net.isIPv4(ip)) {
    const p = ip.split(".").map(Number);
    if (p[0] === 0 || p[0] === 10 || p[0] === 127) return true;
    if (p[0] === 169 && p[1] === 254) return true;
    if (p[0] === 172 && p[1] >= 16 && p[1] <= 31) return true;
    if (p[0] === 192 && p[1] === 168) return true;
    if (p[0] === 100 && p[1] >= 64 && p[1] <= 127) return true;
    if (p[0] >= 224) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const n = ip.toLowerCase();
    if (n === "::" || n === "::1") return true;
    if (n.startsWith("fe80:") || n.startsWith("fc") || n.startsWith("fd")) return true;
    const mapped = n.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPrivateIp(mapped[1]);
    return false;
  }
  return true;
}

export async function assertSafePublicUrl(rawUrl, options = {}) {
  let u;
  try { u = new URL(rawUrl); } catch { throw new Error("Invalid URL."); }
  if (u.protocol !== "http:" && u.protocol !== "https:") {
    throw new Error("Only http and https URLs are supported.");
  }
  if (options.allowLocalhostForTest) return u;
  const host = u.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) {
    throw new Error("Local or private network URLs are not allowed.");
  }
  if (net.isIP(host)) {
    if (isPrivateIp(host)) throw new Error("Private IP addresses are not allowed.");
    return u;
  }
  const addrs = await dns.lookup(host, { all: true });
  if (!addrs.length || addrs.some(a => isPrivateIp(a.address))) {
    throw new Error("URL resolves to a private network address.");
  }
  return u;
}

function decodeEntities(s) {
  return String(s || "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)));
}

function mkDate(y, m, d) {
  if (m < 0 || m > 11 || d < 1 || d > 31) return "";
  const dt = new Date(Date.UTC(y, m, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m || dt.getUTCDate() !== d) return "";
  return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function extractDatesFromLines(lines, todayStr) {
  const events = [];
  const seen = new Set();
  const yrNow = Number(todayStr.slice(0, 4));
  for (const line of lines) {
    const found = [];
    let m;
    const reIso = /\b(20\d\d)-(\d{1,2})-(\d{1,2})\b/g;
    while ((m = reIso.exec(line))) found.push(mkDate(+m[1], +m[2] - 1, +m[3]));
    const reSlash = /\b(\d{1,2})[\/.\-](\d{1,2})[\/.\-](20\d\d|\d\d)\b/g;
    while ((m = reSlash.exec(line))) {
      const y = m[3].length === 2 ? 2000 + +m[3] : +m[3];
      found.push(mkDate(y, +m[2] - 1, +m[1]));
    }
    const reDmy = /\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?(?:,?\s+(20\d\d))?/gi;
    while ((m = reDmy.exec(line))) {
      const y = m[3] ? +m[3] : yrNow;
      found.push(mkDate(y, MONTHS.indexOf(m[2].toLowerCase()), +m[1]));
    }
    const reMdy = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b(?:,?\s+(20\d\d))?/gi;
    while ((m = reMdy.exec(line))) {
      const y = m[3] ? +m[3] : yrNow;
      found.push(mkDate(y, MONTHS.indexOf(m[1].toLowerCase()), +m[2]));
    }
    const label = /regist|enrol|apply/i.test(line) ? "Registration"
      : /submi|deadline|due|last date/i.test(line) ? "Submission"
      : /result|announc|winner/i.test(line) ? "Result"
      : /final|round|shortlist|interview|demo|present/i.test(line) ? "Round"
      : "Other";
    for (const d of found) {
      if (!d || d < todayStr) continue;
      const key = d + ":" + label;
      if (seen.has(key)) continue;
      seen.add(key);
      events.push({ label, date: d });
    }
  }
  return events.slice(0, 10);
}

export function extractMetadataFromHtml(html, sourceUrl, todayStr) {
  const metas = {};
  const metaRe = /<meta\s+[^>]*>/gi;
  let mm;
  while ((mm = metaRe.exec(html))) {
    const tag = mm[0];
    const nameMatch = tag.match(/(?:property|name)\s*=\s*["']([^"']+)["']/i);
    const contentMatch = tag.match(/content\s*=\s*["']([^"']*)["']/i);
    if (nameMatch && contentMatch) {
      metas[nameMatch[1].toLowerCase()] = decodeEntities(contentMatch[1]).trim();
    }
  }

  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const titleTag = titleMatch ? decodeEntities(titleMatch[1]).replace(/\s+/g, " ").trim() : "";

  const jsonLdEvents = [];
  const ldRe = /<script[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  while ((mm = ldRe.exec(html))) {
    try {
      const parsed = JSON.parse(mm[1]);
      const items = Array.isArray(parsed) ? parsed : [parsed];
      for (const it of items) {
        if (it && (it["@type"] === "Event" || (Array.isArray(it["@type"]) && it["@type"].includes("Event")))) {
          jsonLdEvents.push(it);
        }
      }
    } catch { /* ignore malformed JSON-LD */ }
  }

  const stripped = decodeEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, "\n")
      .replace(/<style[\s\S]*?<\/style>/gi, "\n")
      .replace(/<\/(p|div|li|h[1-6]|tr|br|section|article)>/gi, "\n")
      .replace(/<[^>]+>/g, " ")
  );
  const lines = stripped.split(/\r?\n/).map(s => s.replace(/\s+/g, " ").trim()).filter(Boolean);
  const fullText = lines.join("\n").slice(0, 8000);

  const dates = [];
  const seen = new Set();
  for (const ev of jsonLdEvents) {
    if (ev.startDate && /^\d{4}-\d{2}-\d{2}/.test(ev.startDate)) {
      const d = ev.startDate.slice(0, 10);
      if (d >= todayStr && !seen.has(d + ":Registration")) {
        seen.add(d + ":Registration");
        dates.push({ label: "Registration", date: d });
      }
    }
    if (ev.endDate && /^\d{4}-\d{2}-\d{2}/.test(ev.endDate)) {
      const d = ev.endDate.slice(0, 10);
      if (d >= todayStr && !seen.has(d + ":Submission")) {
        seen.add(d + ":Submission");
        dates.push({ label: "Submission", date: d });
      }
    }
  }
  for (const d of extractDatesFromLines(lines, todayStr)) {
    const key = d.date + ":" + d.label;
    if (!seen.has(key)) { seen.add(key); dates.push(d); }
  }

  const host = new URL(sourceUrl).hostname.replace(/^www\./, "");
  const ldName = jsonLdEvents[0] && jsonLdEvents[0].name;
  const ldOrg = jsonLdEvents[0] && jsonLdEvents[0].organizer && (jsonLdEvents[0].organizer.name || jsonLdEvents[0].organizer);
  const name = (ldName || metas["og:title"] || metas["twitter:title"] || titleTag || host).slice(0, 120);
  const organizer = (typeof ldOrg === "string" ? ldOrg : metas["og:site_name"] || host).slice(0, 80);
  const description = (metas["og:description"] || metas.description || "").slice(0, 400);
  let image = null;
  const rawImg = metas["og:image"] || metas["twitter:image"] || metas["twitter:image:src"] || "";
  if (rawImg) {
    try {
      const iu = new URL(rawImg, sourceUrl);
      if (iu.protocol === "http:" || iu.protocol === "https:") image = iu.toString();
    } catch {}
  }

  const feeMatch = fullText.match(/(?:entry\s*fee|registration\s*fee|fee)\s*[:\-]?\s*([^\n,;]{1,30})/i);
  const prizeMatch = fullText.match(/(?:prize\s*pool|prizes?|worth|cash\s*prize)\s*[:\-]?\s*([^\n,;]{1,40})/i);

  return {
    name,
    organizer,
    link: sourceUrl,
    domain: host,
    image,
    description,
    status_hint: "Interested",
    fee: feeMatch ? feeMatch[1].trim() : null,
    prize: prizeMatch ? prizeMatch[1].trim() : null,
    eligibility: null,
    dates: dates.slice(0, 10),
    textExcerpt: fullText.slice(0, 2000)
  };
}

export async function scrapeCompetitionUrl(rawUrl, options = {}) {
  const fetchImpl = options.fetchImpl || fetch;
  let current = await assertSafePublicUrl(rawUrl, options);
  let res = null;
  for (let hops = 0; hops <= 3; hops++) {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), 8000);
    try {
      res = await fetchImpl(current.toString(), {
        method: "GET",
        redirect: "manual",
        signal: ac.signal,
        headers: {
          "User-Agent": "TodoPlanner/1.0 (+https://todo.local)",
          "Accept": "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5"
        }
      });
    } finally {
      clearTimeout(timer);
    }
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      if (!loc) break;
      current = await assertSafePublicUrl(new URL(loc, current).toString(), options);
      continue;
    }
    break;
  }
  if (!res || !res.ok) {
    throw new Error(`Could not fetch page (${res ? res.status : "network error"})`);
  }
  const ct = (res.headers.get("content-type") || "").toLowerCase();
  if (ct && !ct.includes("text/") && !ct.includes("html") && !ct.includes("xml") && !ct.includes("json")) {
    throw new Error("The link does not point to a readable web page.");
  }
  const text = (await res.text()).slice(0, 1024 * 1024);
  const todayStr = options.today || new Date().toISOString().slice(0, 10);
  return extractMetadataFromHtml(text, current.toString(), todayStr);
}

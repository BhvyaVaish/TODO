// Share-to-TODO helpers: Web Share Target IndexedDB handoff, .ics/text/PDF/QR/Gemini poster extraction.

const SHARE_DB = "todo-share-db";
const SHARE_STORE = "pending";

export function bytesToBase64(buf) {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  const chunk = 0x8000;
  let bin = "";
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

export function decodeUtf8(buf) {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  if (typeof TextDecoder === "function") {
    return new TextDecoder("utf-8").decode(bytes);
  }
  let raw = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    raw += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  try { return decodeURIComponent(escape(raw)); } catch { return raw; }
}

export function isTextLikeFile(name, mime) {
  const m = String(mime || "").toLowerCase();
  const n = String(name || "").toLowerCase();
  return m.startsWith("text/") || m === "application/json" || /\.(txt|md|csv|tsv|ics|html?|json)$/i.test(n);
}

export function isXlsxFile(name, mime) {
  const m = String(mime || "").toLowerCase();
  const n = String(name || "").toLowerCase();
  return m.includes("spreadsheetml.sheet") || /\.xlsx$/i.test(n);
}

export function isSpreadsheetFile(name, mime) {
  const m = String(mime || "").toLowerCase();
  const n = String(name || "").toLowerCase();
  return isXlsxFile(name, mime) || m.includes("text/csv") || m.includes("tab-separated") || /\.(xlsx|csv|tsv)$/i.test(n);
}

function pad2(n) { return String(n).padStart(2, "0"); }
function validYmd(s) {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return "";
  const [y, mo, d] = s.split("-").map(Number);
  const dt = new Date(y, mo - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d ? s : "";
}
function localTodayStr() {
  const n = new Date();
  return `${n.getFullYear()}-${pad2(n.getMonth() + 1)}-${pad2(n.getDate())}`;
}
function addDaysStr(base, n) {
  const dt = new Date(base + "T00:00:00");
  dt.setDate(dt.getDate() + n);
  return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
}

export function excelSerialToDate(serial) {
  const n = Number(serial);
  if (!Number.isFinite(n) || n < 1 || n > 120000) return "";
  const days = Math.floor(n);
  // Excel 1900 epoch quirk (day 60 is the non-existent 1900-02-29)
  const utcMs = Date.UTC(1899, 11, 30) + days * 86400000;
  const dt = new Date(utcMs);
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

export function excelFractionToTime(frac) {
  const n = Number(frac);
  if (!Number.isFinite(n) || n < 0) return "";
  const f = n >= 1 ? n - Math.floor(n) : n;
  const totalMin = Math.round(f * 1440) % 1440;
  return `${pad2(Math.floor(totalMin / 60))}:${pad2(totalMin % 60)}`;
}

function xmlDecode(s) {
  return String(s || "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCharCode(parseInt(d, 10)))
    .replace(/&amp;/g, "&");
}

function u16(v, off) { return v[off] | (v[off + 1] << 8); }
function u32(v, off) { return (v[off] | (v[off + 1] << 8) | (v[off + 2] << 16) | (v[off + 3] << 24)) >>> 0; }

async function inflateRaw(bytes) {
  if (typeof DecompressionStream !== "function") {
    throw new Error("Excel decompression isn’t supported in this browser. Export as CSV or upload a screenshot.");
  }
  const ds = new DecompressionStream("deflate-raw");
  const writer = ds.writable.getWriter();
  const writeP = writer.write(bytes).then(() => writer.close());
  const reader = ds.readable.getReader();
  const chunks = [];
  let len = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    if (value) { chunks.push(value); len += value.byteLength; }
  }
  await writeP;
  const out = new Uint8Array(len);
  let pos = 0;
  for (const c of chunks) { out.set(c, pos); pos += c.byteLength; }
  return out;
}

async function readZipEntries(buf) {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  const dec = new TextDecoder("utf-8");
  let eocd = -1;
  const minPos = Math.max(0, bytes.length - 65558);
  for (let i = bytes.length - 22; i >= minPos; i--) {
    if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 0x05 && bytes[i + 3] === 0x06) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("This doesn’t look like a valid .xlsx file.");
  const cdCount = u16(bytes, eocd + 10);
  const cdOffset = u32(bytes, eocd + 16);
  const entries = new Map();
  let ptr = cdOffset;
  for (let i = 0; i < cdCount && ptr + 46 <= bytes.length; i++) {
    if (u32(bytes, ptr) !== 0x02014b50) break;
    const method = u16(bytes, ptr + 10);
    const compSize = u32(bytes, ptr + 20);
    const nameLen = u16(bytes, ptr + 28);
    const extraLen = u16(bytes, ptr + 30);
    const commentLen = u16(bytes, ptr + 32);
    const localOff = u32(bytes, ptr + 42);
    const name = dec.decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen));
    ptr += 46 + nameLen + extraLen + commentLen;
    if (!/^xl\//i.test(name) || name.endsWith("/")) continue;
    if (localOff + 30 > bytes.length || u32(bytes, localOff) !== 0x04034b50) continue;
    const lNameLen = u16(bytes, localOff + 26);
    const lExtraLen = u16(bytes, localOff + 28);
    const dataStart = localOff + 30 + lNameLen + lExtraLen;
    const compData = bytes.subarray(dataStart, dataStart + compSize);
    if (method === 0) entries.set(name, dec.decode(compData));
    else if (method === 8) entries.set(name, dec.decode(await inflateRaw(compData)));
  }
  return entries;
}

function colRefToIndex(ref) {
  const m = String(ref || "").match(/^([A-Z]+)/i);
  if (!m) return -1;
  let idx = 0;
  const s = m[1].toUpperCase();
  for (let i = 0; i < s.length; i++) idx = idx * 26 + (s.charCodeAt(i) - 64);
  return idx - 1;
}

function parseStylesDateKinds(stylesXml) {
  const kinds = []; // style index -> "date" | "time" | "datetime" | ""
  if (!stylesXml) return kinds;
  const customFmt = new Map();
  let m;
  const nfRe = /<numFmt\b([^>]*)\/?>/g;
  while ((m = nfRe.exec(stylesXml))) {
    const idM = m[1].match(/\bnumFmtId="(\d+)"/);
    const codeM = m[1].match(/\bformatCode="([^"]*)"/);
    if (idM && codeM) customFmt.set(Number(idM[1]), xmlDecode(codeM[1]));
  }
  const xfsM = stylesXml.match(/<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/);
  if (!xfsM) return kinds;
  const xfRe = /<xf\b([^>]*)(?:\/>|>[\s\S]*?<\/xf>)/g;
  while ((m = xfRe.exec(xfsM[1]))) {
    const idM = m[1].match(/\bnumFmtId="(\d+)"/);
    const id = idM ? Number(idM[1]) : 0;
    let kind = "";
    if ((id >= 14 && id <= 17) || (id >= 27 && id <= 36) || (id >= 50 && id <= 58)) kind = "date";
    else if (id >= 18 && id <= 21 || id === 45 || id === 46 || id === 47) kind = "time";
    else if (id === 22) kind = "datetime";
    else if (customFmt.has(id)) {
      const cleaned = customFmt.get(id).replace(/"[^"]*"|\\.|\[[^\]]*\]/g, "").toLowerCase();
      const hasDate = /[dy]/.test(cleaned);
      const hasTime = /[hs]/.test(cleaned);
      if (hasDate && hasTime) kind = "datetime";
      else if (hasDate) kind = "date";
      else if (hasTime) kind = "time";
    }
    kinds.push(kind);
  }
  return kinds;
}

export async function parseXlsxRows(buf) {
  const entries = await readZipEntries(buf);
  const shared = [];
  const ssXml = entries.get("xl/sharedStrings.xml") || "";
  if (ssXml) {
    const siRe = /<si\b[^>]*>([\s\S]*?)<\/si>/g;
    let sm;
    while ((sm = siRe.exec(ssXml))) {
      const tParts = [];
      const tRe = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
      let tm;
      while ((tm = tRe.exec(sm[1]))) tParts.push(xmlDecode(tm[1]));
      shared.push(tParts.join(""));
    }
  }
  const styleKinds = parseStylesDateKinds(entries.get("xl/styles.xml") || "");
  let sheetPath = "xl/worksheets/sheet1.xml";
  if (!entries.has(sheetPath)) {
    for (const k of entries.keys()) {
      if (/^xl\/worksheets\/sheet\d+\.xml$/i.test(k)) { sheetPath = k; break; }
    }
  }
  const sheetXml = entries.get(sheetPath) || "";
  if (!sheetXml) return [];
  const rows = [];
  const rowRe = /<row\b[^>]*>([\s\S]*?)<\/row>/g;
  let rm;
  while ((rm = rowRe.exec(sheetXml))) {
    const row = [];
    const cellRe = /<c\b([^>]*)(?:\/>|>([\s\S]*?)<\/c>)/g;
    let cm;
    let nextIdx = 0;
    while ((cm = cellRe.exec(rm[1]))) {
      const attrs = cm[1] || "";
      const body = cm[2] || "";
      const rM = attrs.match(/\br="([^"]+)"/);
      const idx = rM ? colRefToIndex(rM[1]) : nextIdx;
      nextIdx = Math.max(nextIdx + 1, idx + 1);
      const tM = attrs.match(/\bt="([^"]+)"/);
      const sM = attrs.match(/\bs="(\d+)"/);
      const type = tM ? tM[1] : "";
      const styleKind = sM ? (styleKinds[Number(sM[1])] || "") : "";
      let val = "";
      if (type === "inlineStr") {
        const ts = [];
        const tr = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
        let tm;
        while ((tm = tr.exec(body))) ts.push(xmlDecode(tm[1]));
        val = ts.join("");
      } else {
        const vM = body.match(/<v\b[^>]*>([\s\S]*?)<\/v>/);
        const raw = vM ? xmlDecode(vM[1]).trim() : "";
        if (type === "s") val = shared[Number(raw)] || "";
        else if (type === "b") val = raw === "1" ? "true" : "false";
        else if (type === "str") val = raw;
        else if (raw !== "" && styleKind === "date" && /^-?\d+(?:\.\d+)?$/.test(raw)) val = excelSerialToDate(raw);
        else if (raw !== "" && styleKind === "time" && /^-?\d+(?:\.\d+)?$/.test(raw)) val = excelFractionToTime(raw);
        else if (raw !== "" && styleKind === "datetime" && /^-?\d+(?:\.\d+)?$/.test(raw)) {
          const dPart = excelSerialToDate(raw);
          const tPart = excelFractionToTime(raw);
          val = [dPart, tPart].filter(Boolean).join(" ");
        } else val = raw;
      }
      if (idx >= 0) row[idx] = String(val || "").trim();
    }
    const cleanRow = Array.from({ length: row.length }, (_, i) => row[i] || "");
    if (cleanRow.some(Boolean)) rows.push(cleanRow);
  }
  return rows;
}

export function parseDelimitedRows(text) {
  const src = String(text || "").replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const firstLine = src.split("\n").find(l => l.trim()) || "";
  const tabCount = (firstLine.match(/\t/g) || []).length;
  const commaCount = (firstLine.match(/,/g) || []).length;
  const semiCount = (firstLine.match(/;/g) || []).length;
  const delim = tabCount >= commaCount && tabCount >= semiCount && tabCount > 0 ? "\t" : (semiCount > commaCount ? ";" : ",");
  const rows = [];
  let row = [], cell = "", inQ = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQ) {
      if (ch === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') inQ = false;
      else cell += ch;
    } else if (ch === '"') {
      inQ = true;
    } else if (ch === delim) {
      row.push(cell.trim()); cell = "";
    } else if (ch === "\n") {
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = []; cell = "";
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

function parseCellDate(raw, today) {
  const tdy = validYmd(today) || localTodayStr();
  const s = String(raw || "").trim();
  if (!s) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return validYmd(s);
  if (/^4\d{4}(?:\.\d+)?$/.test(s)) return excelSerialToDate(s);
  const low = s.toLowerCase();
  if (/\btoday\b/.test(low)) return tdy;
  if (/\b(tomorrow|tmrw|tmr)\b/.test(low)) return addDaysStr(tdy, 1);
  const dmy = s.match(/\b(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2}|\d{4})\b/);
  if (dmy) {
    let a = Number(dmy[1]), b = Number(dmy[2]), y = Number(dmy[3]);
    if (y < 100) y += 2000;
    if (a <= 12 && b > 12) return validYmd(`${y}-${pad2(a)}-${pad2(b)}`);
    return validYmd(`${y}-${pad2(b)}-${pad2(a)}`);
  }
  const months = ["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"];
  const m1 = s.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?(?:,?\s+(20\d\d))?/i);
  const m2 = s.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(20\d\d))?/i);
  if (m1 || m2) {
    const day = Number(m1 ? m1[1] : m2[2]);
    const mo = months.indexOf((m1 ? m1[2] : m2[1]).toLowerCase()) + 1;
    let yr = Number((m1 ? m1[3] : m2[3]) || tdy.slice(0, 4));
    let res = validYmd(`${yr}-${pad2(mo)}-${pad2(day)}`);
    if (res && !(m1 ? m1[3] : m2[3]) && res < addDaysStr(tdy, -30)) {
      res = validYmd(`${yr + 1}-${pad2(mo)}-${pad2(day)}`);
    }
    return res;
  }
  const days = ["sun","mon","tue","wed","thu","fri","sat"];
  const dm = low.match(/\b(sun(?:day)?|mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?)\b/);
  if (dm) {
    const target = days.indexOf(dm[1].slice(0, 3));
    const curDow = new Date(tdy + "T00:00:00").getDay();
    const diff = (target - curDow + 7) % 7;
    return addDaysStr(tdy, diff);
  }
  return "";
}

function parseCellTimeAndDur(raw) {
  const s = String(raw || "").trim();
  if (!s) return { time: "", dur: 0 };
  if (/^0?\.\d+$/.test(s)) return { time: excelFractionToTime(s), dur: 0 };
  const toHM = (h, mm, ap) => {
    let H = Number(h), M = Number(mm || 0);
    if (ap) {
      if (H < 1 || H > 12) return null;
      H = (H % 12) + (/pm/i.test(ap) ? 12 : 0);
    } else if (H > 23 || M > 59) return null;
    return { mins: H * 60 + M, str: `${pad2(H)}:${pad2(M)}` };
  };
  const rangeM = s.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*[-–—to]+\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
  if (rangeM && (rangeM[2] || rangeM[3] || rangeM[5] || rangeM[6])) {
    const ap1 = rangeM[3] || (!rangeM[3] && rangeM[6] && Number(rangeM[1]) < 12 ? rangeM[6] : "");
    const a = toHM(rangeM[1], rangeM[2], ap1);
    const b = toHM(rangeM[4], rangeM[5], rangeM[6] || rangeM[3]);
    if (a && b && b.mins > a.mins) return { time: a.str, dur: b.mins - a.mins };
    if (a) return { time: a.str, dur: 0 };
  }
  const ampm = s.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i);
  if (ampm) {
    const a = toHM(ampm[1], ampm[2], ampm[3]);
    if (a) return { time: a.str, dur: 0 };
  }
  const hm24 = s.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  if (hm24) return { time: `${pad2(hm24[1])}:${hm24[2]}`, dur: 0 };
  return { time: "", dur: 0 };
}

function parseCellDur(raw) {
  const s = String(raw || "").trim().toLowerCase();
  if (!s) return 0;
  const h = s.match(/(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\b/);
  if (h) return Math.round(Number(h[1]) * 60);
  const m = s.match(/(\d+)\s*(?:minutes?|mins?|m)\b/);
  if (m) return Number(m[1]);
  if (/^\d+$/.test(s)) return Number(s);
  return 0;
}

export function parsePriorityVal(raw) {
  const s = String(raw == null ? "" : raw).trim().toLowerCase();
  if (!s) return 0;
  if (s === "2" || s === "high" || s === "p1" || s === "urgent" || s === "critical" || s === "top" || s === "important" || s === "asap" || s === "must" || /^!+/.test(s) || /★|⭐/.test(s)) return 2;
  if (s === "1" || s === "med" || s === "medium" || s === "p2" || s === "normal-high") return 1;
  return 0;
}

export function parseScheduleRows(rows, opts = {}) {
  const today = validYmd(opts.today) || localTodayStr();
  if (!Array.isArray(rows) || !rows.length) return { title: opts.title || "", tasks: [] };

  const headerMatchers = {
    date: /^(date|day|due|when|schedule\s*date|scheduled)$/i,
    time: /^(time|start|slot|at|hour|timing|start\s*time)$/i,
    dur: /^(dur|duration|min|mins|minutes|length|hrs?|hours?)$/i,
    title: /^(task|title|activity|todo|to-do|item|topic|work|agenda|description|plan|event|subject|assignment)$/i,
    prio: /^(prio|priority|importance|urgent|urgency|level|rank)$/i,
    notes: /^(notes?|remarks?|details?|comments?|location|venue|link|owner)$/i,
    done: /^(done|status|completed?|checked)$/i,
  };
  let hIdx = -1;
  let cols = {};
  for (let r = 0; r < Math.min(rows.length, 4); r++) {
    const found = {};
    rows[r].forEach((cell, c) => {
      const clean = String(cell || "").trim();
      for (const [k, re] of Object.entries(headerMatchers)) {
        if (found[k] == null && re.test(clean)) found[k] = c;
      }
    });
    if (found.title != null && (found.date != null || found.time != null || Object.keys(found).length >= 2)) {
      hIdx = r;
      cols = found;
      break;
    }
  }

  const tasks = [];
  let lastDate = today;
  const startRow = hIdx >= 0 ? hIdx + 1 : 0;
  for (let r = startRow; r < rows.length; r++) {
    const row = rows[r];
    if (!row || !row.some(c => String(c || "").trim())) continue;
    let title = "", date = "", time = "", dur = 0, prio = 0, notes = "", done = false;

    if (hIdx >= 0) {
      title = String(row[cols.title] || "").trim();
      const rawDate = cols.date != null ? row[cols.date] : "";
      if (rawDate) {
        const pd = parseCellDate(rawDate, today);
        if (pd) { date = pd; lastDate = pd; }
      }
      if (!date) date = lastDate;
      if (cols.time != null) {
        const td = parseCellTimeAndDur(row[cols.time]);
        time = td.time; dur = td.dur;
      }
      if (cols.dur != null) {
        const pdur = parseCellDur(row[cols.dur]);
        if (pdur > 0) dur = pdur;
      }
      if (cols.prio != null) prio = parsePriorityVal(row[cols.prio]);
      if (cols.notes != null) notes = String(row[cols.notes] || "").trim();
      if (cols.done != null) done = /^(done|yes|true|1|x|✓|completed?)$/i.test(String(row[cols.done] || "").trim());
    } else {
      // Headerless table or pasted lines: detect date & time cells automatically
      const rest = [];
      for (const cell of row) {
        const v = String(cell || "").trim();
        if (!v) continue;
        if (!date) {
          const pd = parseCellDate(v, today);
          if (pd && v.length <= 24) { date = pd; lastDate = pd; continue; }
        }
        if (!time) {
          const td = parseCellTimeAndDur(v);
          if (td.time && v.length <= 24) { time = td.time; dur = dur || td.dur; continue; }
        }
        if (!prio && /^(high|med|medium|urgent|p1|p2|!+)$/i.test(v)) {
          prio = parsePriorityVal(v);
          continue;
        }
        rest.push(v);
      }
      if (!date) date = lastDate;
      title = rest.shift() || "";
      if (rest.length) notes = rest.join(" · ");
    }

    if (!title) continue;
    // Detect inline priority markers in title if column didn't specify
    if (!prio) {
      if (/(?:^|\s)(?:!high|!urgent|\bp1\b|\(high\)|\(urgent\)|★|⭐)/i.test(title)) {
        prio = 2;
        title = title.replace(/(?:!high|!urgent|\bp1\b|\(high\)|\(urgent\)|★|⭐)/ig, "").trim();
      } else if (/(?:^|\s)(?:!med(?:ium)?|\bp2\b|\(med(?:ium)?\))/i.test(title)) {
        prio = 1;
        title = title.replace(/(?:!med(?:ium)?|\bp2\b|\(med(?:ium)?\))/ig, "").trim();
      }
    }
    if (!title) continue;
    tasks.push({ title: title.slice(0, 140), date, time, dur: Math.max(0, Math.min(1440, dur || 0)), prio, notes: notes.slice(0, 400), done });
  }
  return { title: opts.title || "", tasks };
}

export function normalizeScheduleResult(raw, today) {
  const tdy = validYmd(today) || localTodayStr();
  const list = raw && Array.isArray(raw.tasks) ? raw.tasks : [];
  const tasks = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const title = String(item.title || item.name || item.task || "").trim();
    if (!title) continue;
    const date = parseCellDate(item.date, tdy) || tdy;
    const td = item.time ? parseCellTimeAndDur(item.time) : { time: "", dur: 0 };
    const dur = Math.max(0, Math.min(1440, parseInt(item.dur, 10) || td.dur || 0));
    const prio = parsePriorityVal(item.priority != null ? item.priority : item.prio);
    tasks.push({
      title: title.slice(0, 140),
      date,
      time: td.time,
      dur,
      prio,
      notes: item.notes ? String(item.notes).trim().slice(0, 400) : "",
      done: !!item.done
    });
  }
  return {
    title: raw && raw.title ? String(raw.title).trim().slice(0, 100) : "",
    tasks: tasks.slice(0, 80)
  };
}

export function isIcsFile(name, mime, text) {
  const m = String(mime || "").toLowerCase();
  const n = String(name || "").toLowerCase();
  return m.includes("text/calendar") || /\.ics$/i.test(n) || /BEGIN:VCALENDAR/i.test(String(text || ""));
}

export function parseIcsDateVal(raw) {
  const val = String(raw || "").trim();
  const m = val.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/);
  if (!m) return null;
  const [, y, mo, d, hh, mm, ss, isZ] = m;
  if (hh && mm && isZ) {
    const dt = new Date(Date.UTC(+y, +mo - 1, +d, +hh, +mm, +(ss || 0)));
    const ld = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
    const lt = `${String(dt.getHours()).padStart(2, "0")}:${String(dt.getMinutes()).padStart(2, "0")}`;
    return { date: ld, time: lt };
  }
  return { date: `${y}-${mo}-${d}`, time: hh && mm ? `${hh}:${mm}` : "" };
}

function unescapeIcs(s) {
  return String(s || "")
    .replace(/\\n/gi, "\n")
    .replace(/\\,/g, ",")
    .replace(/\\;/g, ";")
    .replace(/\\\\/g, "\\")
    .trim();
}

export function parseIcsEvents(icsText) {
  const unfolded = String(icsText || "").replace(/\r?\n[ \t]/g, "");
  const blocks = unfolded.split(/BEGIN:VEVENT/i).slice(1);
  const events = [];
  for (const blk of blocks) {
    const body = blk.split(/END:VEVENT/i)[0] || "";
    const props = {};
    for (const line of body.split(/\r?\n/)) {
      const idx = line.indexOf(":");
      if (idx <= 0) continue;
      const keyPart = line.slice(0, idx).split(";")[0].trim().toUpperCase();
      const val = line.slice(idx + 1);
      if (!(keyPart in props)) props[keyPart] = val;
    }
    const start = parseIcsDateVal(props.DTSTART);
    if (!start) continue;
    const summary = unescapeIcs(props.SUMMARY || "Shared event");
    const loc = unescapeIcs(props.LOCATION || "");
    const desc = unescapeIcs(props.DESCRIPTION || "");
    const rawUrl = unescapeIcs(props.URL || "");
    const linkMatch = (rawUrl || desc).match(/https?:\/\/[^\s)>]+/);
    events.push({
      kind: "event",
      name: summary.slice(0, 120),
      organizer: "",
      time: start.time || "",
      location: loc.slice(0, 120),
      description: desc.slice(0, 400),
      link: linkMatch ? linkMatch[0] : "",
      dates: [{ label: "Event", date: start.date }]
    });
  }
  return events;
}

export function extractPdfFallbackText(buf) {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let raw = "";
  try {
    raw = new TextDecoder("latin1").decode(bytes);
  } catch {
    for (let i = 0; i < Math.min(bytes.length, 400000); i++) raw += String.fromCharCode(bytes[i]);
  }
  const urls = [];
  const seenUrl = new Set();
  const uriRe = /\/URI\s*\((https?:\/\/[^)\s]+)\)|https?:\/\/[^\s()<>[\]"']+/gi;
  let m;
  while ((m = uriRe.exec(raw))) {
    const u = (m[1] || m[0]).replace(/[.,;]+$/, "");
    if (!seenUrl.has(u)) { seenUrl.add(u); urls.push(u); }
  }
  const snippets = [];
  const tjRe = /\(([^()\\]{3,160}(?:\\.[^()\\]{0,80})*)\)\s*Tj/g;
  while ((m = tjRe.exec(raw))) {
    const clean = m[1].replace(/\\([()\\])/g, "$1").replace(/[^\x20-\x7E\n]/g, " ").replace(/\s+/g, " ").trim();
    if (clean.length >= 3 && /[a-zA-Z0-9]/.test(clean)) snippets.push(clean);
    if (snippets.length >= 80) break;
  }
  return { text: snippets.join("\n"), urls };
}

export function normalizeAiMeta(raw, fallbackUrl) {
  if (!raw || typeof raw !== "object") return null;
  const kind = raw.kind === "event" || raw.type === "event" ? "event" : "competition";
  const time = typeof raw.time === "string" && /^([01]?\d|2[0-3]):[0-5]\d$/.test(raw.time.trim())
    ? raw.time.trim().padStart(5, "0")
    : "";
  const dates = Array.isArray(raw.dates)
    ? raw.dates
        .filter(d => d && typeof d.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d.date.trim()))
        .map(d => ({ label: String(d.label || (kind === "event" ? "Event" : "Submission")), date: d.date.trim() }))
    : [];
  return {
    type: raw.type === "task" ? "task" : kind,
    kind,
    name: String(raw.name || "").trim() || "Shared item",
    organizer: raw.organizer ? String(raw.organizer).trim() : "",
    time,
    location: raw.location ? String(raw.location).trim() : "",
    link: raw.link ? String(raw.link).trim() : (fallbackUrl || ""),
    fee: raw.fee ? String(raw.fee).trim() : "",
    prize: raw.prize ? String(raw.prize).trim() : "",
    description: raw.description ? String(raw.description).trim() : "",
    dates
  };
}

export function readPendingShare() {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise(resolve => {
    try {
      const req = indexedDB.open(SHARE_DB, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(SHARE_STORE)) db.createObjectStore(SHARE_STORE);
      };
      req.onerror = () => resolve(null);
      req.onsuccess = () => {
        const db = req.result;
        try {
          const tx = db.transaction(SHARE_STORE, "readwrite");
          const store = tx.objectStore(SHARE_STORE);
          const getReq = store.get("latest");
          let val = null;
          getReq.onsuccess = () => {
            val = getReq.result || null;
            if (val) store.delete("latest");
          };
          tx.oncomplete = () => { db.close(); resolve(val); };
          tx.onerror = () => { db.close(); resolve(null); };
        } catch {
          db.close();
          resolve(null);
        }
      };
    } catch {
      resolve(null);
    }
  });
}

export async function prepareImageForUpload(buf, mime, maxDim = 1600) {
  const rawBytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  const blob = typeof Blob !== "undefined" ? new Blob([rawBytes], { type: mime || "image/png" }) : null;
  if (!blob || typeof createImageBitmap !== "function" || typeof document === "undefined") {
    return { mimeType: mime || "image/png", base64: bytesToBase64(rawBytes), previewUrl: "" };
  }
  let bmp = null;
  try {
    bmp = await createImageBitmap(blob);
    const scale = Math.min(1, maxDim / Math.max(bmp.width || 1, bmp.height || 1));
    const needResize = rawBytes.byteLength > 700_000 || scale < 1;
    let outMime = mime || "image/png";
    let outB64 = "";
    if (needResize) {
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(bmp.width * scale));
      c.height = Math.max(1, Math.round(bmp.height * scale));
      const ctx = c.getContext("2d");
      ctx.drawImage(bmp, 0, 0, c.width, c.height);
      const url = c.toDataURL("image/jpeg", 0.85);
      outMime = "image/jpeg";
      outB64 = url.split(",")[1] || "";
    } else {
      outB64 = bytesToBase64(rawBytes);
    }
    const prevScale = Math.min(1, 560 / Math.max(bmp.width || 1, bmp.height || 1));
    const pc = document.createElement("canvas");
    pc.width = Math.max(1, Math.round(bmp.width * prevScale));
    pc.height = Math.max(1, Math.round(bmp.height * prevScale));
    pc.getContext("2d").drawImage(bmp, 0, 0, pc.width, pc.height);
    const previewUrl = pc.toDataURL("image/jpeg", 0.72);
    return { mimeType: outMime, base64: outB64, previewUrl };
  } catch {
    return { mimeType: mime || "image/png", base64: bytesToBase64(rawBytes), previewUrl: "" };
  } finally {
    if (bmp && bmp.close) try { bmp.close(); } catch {}
  }
}

export async function detectQrUrlFromImage(buf, mime) {
  if (typeof BarcodeDetector !== "function" || typeof createImageBitmap !== "function" || typeof Blob === "undefined") {
    return "";
  }
  let bmp = null;
  try {
    const detector = new BarcodeDetector({ formats: ["qr_code"] });
    bmp = await createImageBitmap(new Blob([buf], { type: mime || "image/png" }));
    const codes = await detector.detect(bmp);
    for (const c of codes || []) {
      const m = String(c.rawValue || "").match(/https?:\/\/[^\s)]+/);
      if (m) return m[0];
    }
    return "";
  } catch {
    return "";
  } finally {
    if (bmp && bmp.close) try { bmp.close(); } catch {}
  }
}

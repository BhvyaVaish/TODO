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
  return m.startsWith("text/") || m === "application/json" || /\.(txt|md|csv|ics|html?|json)$/i.test(n);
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

export async function prepareImageForUpload(buf, mime) {
  const rawBytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  const blob = typeof Blob !== "undefined" ? new Blob([rawBytes], { type: mime || "image/png" }) : null;
  if (!blob || typeof createImageBitmap !== "function" || typeof document === "undefined") {
    return { mimeType: mime || "image/png", base64: bytesToBase64(rawBytes), previewUrl: "" };
  }
  let bmp = null;
  try {
    bmp = await createImageBitmap(blob);
    const maxDim = 1600;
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

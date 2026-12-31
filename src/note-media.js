// Note attachments storage (IndexedDB + in-memory cache) with safe Firestore/SQLite sync packing.
import { bytesToBase64 } from "./share.js";

const DB_NAME = "todo-note-media";
const STORE = "blobs";

export const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB per uploaded file
export const MAX_SYNC_ITEM_BYTES = 350 * 1024; // raw bytes threshold per synced attachment
export const MAX_SYNC_NOTE_BYTES = 650 * 1024; // total base64/dataUrl budget per note document (< 1 MiB Firestore limit)

const memCache = new Map(); // id -> dataUrl
let dbPromise = null;

function openMediaDb() {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise(resolve => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

export async function putBlob(id, dataUrl) {
  if (!id || !dataUrl) return;
  memCache.set(id, dataUrl);
  const db = await openMediaDb();
  if (!db) return;
  await new Promise(resolve => {
    try {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(dataUrl, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function getBlob(id) {
  if (!id) return "";
  if (memCache.has(id)) return memCache.get(id) || "";
  const db = await openMediaDb();
  if (!db) return "";
  const val = await new Promise(resolve => {
    try {
      const tx = db.transaction(STORE, "readonly");
      const req = tx.objectStore(STORE).get(id);
      req.onsuccess = () => resolve(typeof req.result === "string" ? req.result : "");
      req.onerror = () => resolve("");
    } catch {
      resolve("");
    }
  });
  if (val) memCache.set(id, val);
  return val;
}

export async function delBlob(id) {
  if (!id) return;
  memCache.delete(id);
  const db = await openMediaDb();
  if (!db) return;
  await new Promise(resolve => {
    try {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export function getCachedUrl(id) {
  return memCache.get(id) || "";
}

export function formatBytes(n) {
  const b = Number(n) || 0;
  if (b < 1024) return b + " B";
  if (b < 1024 * 1024) return Math.round(b / 1024) + " KB";
  return (b / (1024 * 1024)).toFixed(1).replace(/\.0$/, "") + " MB";
}

export function dataUrlByteSize(dataUrl) {
  const s = String(dataUrl || "");
  const comma = s.indexOf(",");
  const b64 = comma >= 0 ? s.slice(comma + 1) : s;
  const pad = b64.endsWith("==") ? 2 : (b64.endsWith("=") ? 1 : 0);
  return Math.max(0, Math.floor((b64.length * 3) / 4) - pad);
}

export function dataUrlToBase64(dataUrl) {
  const s = String(dataUrl || "");
  const comma = s.indexOf(",");
  return comma >= 0 ? s.slice(comma + 1) : s;
}

export function formatDuration(ms) {
  const sec = Math.max(0, Math.round((Number(ms) || 0) / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m + ":" + (s < 10 ? "0" : "") + s;
}

export function classifyAttachment(name, mime) {
  const m = String(mime || "").toLowerCase();
  const n = String(name || "").toLowerCase();
  if (m.startsWith("image/") || /\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(n)) return "img";
  if (m.startsWith("audio/") || /\.(mp3|m4a|wav|ogg|webm|aac|flac|opus|amr)$/i.test(n)) return "audio";
  return "doc";
}

export function docExtBadge(name, mime) {
  const n = String(name || "");
  const m = n.match(/\.([a-z0-9]{1,6})$/i);
  if (m) return m[1].toUpperCase();
  const mt = String(mime || "").toLowerCase();
  if (mt.includes("pdf")) return "PDF";
  if (mt.includes("word")) return "DOC";
  if (mt.includes("sheet") || mt.includes("excel")) return "XLS";
  if (mt.includes("presentation") || mt.includes("powerpoint")) return "PPT";
  if (mt.includes("csv")) return "CSV";
  if (mt.startsWith("audio/mp4") || mt.includes("m4a")) return "M4A";
  if (mt.includes("mpeg") || mt.includes("mp3")) return "MP3";
  if (mt.includes("wav")) return "WAV";
  if (mt.includes("ogg") || mt.includes("opus")) return "OGG";
  if (mt.includes("webm")) return "WEBM";
  if (mt.startsWith("audio/")) return "AUD";
  if (mt.startsWith("text/")) return "TXT";
  return "FILE";
}

export function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (typeof FileReader === "function") {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result || ""));
      fr.onerror = () => reject(new Error("Couldn’t read that file."));
      fr.readAsDataURL(file);
      return;
    }
    Promise.resolve(file.arrayBuffer()).then(buf => {
      const mime = (file && file.type) || "application/octet-stream";
      resolve(`data:${mime};base64,${bytesToBase64(buf)}`);
    }, reject);
  });
}

export async function compressImageToDataUrl(file, maxDim = 1280, quality = 0.78) {
  const mimeIn = (file && file.type) || "image/jpeg";
  if (typeof createImageBitmap !== "function" || typeof document === "undefined") {
    const dataUrl = await readFileAsDataUrl(file);
    return { dataUrl, mime: mimeIn, size: dataUrlByteSize(dataUrl) };
  }
  let bmp = null;
  try {
    bmp = await createImageBitmap(file);
    const tryEncode = (dim, q) => {
      const scale = Math.min(1, dim / Math.max(bmp.width || 1, bmp.height || 1));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round((bmp.width || 1) * scale));
      c.height = Math.max(1, Math.round((bmp.height || 1) * scale));
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#FBF9F0";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(bmp, 0, 0, c.width, c.height);
      return c.toDataURL("image/jpeg", q);
    };
    let out = tryEncode(maxDim, quality);
    let sz = dataUrlByteSize(out);
    if (sz > MAX_SYNC_ITEM_BYTES) {
      out = tryEncode(1024, 0.72);
      sz = dataUrlByteSize(out);
    }
    if (sz > MAX_SYNC_ITEM_BYTES) {
      out = tryEncode(800, 0.64);
      sz = dataUrlByteSize(out);
    }
    return { dataUrl: out, mime: "image/jpeg", size: sz };
  } catch {
    const dataUrl = await readFileAsDataUrl(file);
    return { dataUrl, mime: mimeIn, size: dataUrlByteSize(dataUrl) };
  } finally {
    if (bmp && bmp.close) try { bmp.close(); } catch {}
  }
}

export function syncedBytesUsed(existingAtts) {
  let total = 0;
  for (const a of (Array.isArray(existingAtts) ? existingAtts : [])) {
    if (a && a.sync) total += Math.ceil(((Number(a.size) || 0) * 4) / 3) + 64;
  }
  return total;
}

function genAttId() {
  return "a" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

export async function prepareAttachment(file, existingAtts = [], opts = {}) {
  if (!file) throw new Error("No file selected.");
  const rawName = String(file.name || "attachment").trim() || "attachment";
  const rawSize = Number(file.size) || 0;
  if (rawSize > MAX_FILE_BYTES) {
    throw new Error(`“${rawName}” is over 10 MB. Please attach a smaller file.`);
  }
  const kind = classifyAttachment(rawName, file.type);
  let dataUrl, mime, size;
  if (kind === "img") {
    const res = await compressImageToDataUrl(file, opts.maxDim || 1280, opts.quality || 0.78);
    dataUrl = res.dataUrl;
    mime = res.mime;
    size = res.size;
  } else {
    dataUrl = await readFileAsDataUrl(file);
    mime = String(file.type || "application/octet-stream");
    size = rawSize || dataUrlByteSize(dataUrl);
  }
  const id = genAttId();
  const used = syncedBytesUsed(existingAtts);
  const canSync = size <= MAX_SYNC_ITEM_BYTES && (used + dataUrl.length) <= MAX_SYNC_NOTE_BYTES;
  await putBlob(id, dataUrl);
  const safeName = kind === "img" && !/\.jpe?g$/i.test(rawName) && mime === "image/jpeg"
    ? rawName.replace(/\.[a-z0-9]{1,5}$/i, "") + ".jpg"
    : rawName;
  return {
    id,
    name: safeName.slice(0, 100),
    mime,
    size,
    kind,
    at: Date.now(),
    sync: canSync ? 1 : 0
  };
}

export async function saveDoodleDataUrl(dataUrl, existingAtts = [], opts = {}) {
  if (!dataUrl || !String(dataUrl).startsWith("data:image/")) {
    throw new Error("Couldn’t save doodle image.");
  }
  const id = genAttId();
  const size = dataUrlByteSize(dataUrl);
  const mime = dataUrl.startsWith("data:image/jpeg") ? "image/jpeg" : "image/png";
  const ext = mime === "image/jpeg" ? ".jpg" : ".png";
  const used = syncedBytesUsed(existingAtts);
  const canSync = size <= MAX_SYNC_ITEM_BYTES && (used + dataUrl.length) <= MAX_SYNC_NOTE_BYTES;
  await putBlob(id, dataUrl);
  const stamp = new Date().toISOString().slice(0, 10);
  return {
    id,
    name: String(opts.name || ("doodle-" + stamp + ext)).slice(0, 100),
    mime,
    size,
    kind: "doodle",
    at: Date.now(),
    sync: canSync ? 1 : 0
  };
}

export async function saveAudioDataUrl(dataUrl, mime, name, durationMs = 0, existingAtts = []) {
  if (!dataUrl || !String(dataUrl).startsWith("data:")) {
    throw new Error("Couldn’t save voice recording.");
  }
  const id = genAttId();
  const size = dataUrlByteSize(dataUrl);
  if (size > MAX_FILE_BYTES) {
    throw new Error("Recording is over 10 MB.");
  }
  const cleanMime = String(mime || "audio/mp4").split(";")[0].trim() || "audio/mp4";
  const ext = cleanMime.includes("webm") ? ".webm" : cleanMime.includes("ogg") ? ".ogg" : cleanMime.includes("wav") ? ".wav" : ".m4a";
  const stamp = new Date().toISOString().replace(/[:T]/g, "-").slice(0, 16);
  const safeName = String(name || ("voice-note-" + stamp + ext)).slice(0, 100);
  const used = syncedBytesUsed(existingAtts);
  const canSync = size <= MAX_SYNC_ITEM_BYTES && (used + dataUrl.length) <= MAX_SYNC_NOTE_BYTES;
  await putBlob(id, dataUrl);
  return {
    id,
    name: safeName,
    mime: cleanMime,
    size,
    dur: Math.max(0, Math.round(Number(durationMs) || 0)),
    kind: "audio",
    at: Date.now(),
    sync: canSync ? 1 : 0
  };
}

export async function packNoteAttData(noteData) {
  if (!noteData || !Array.isArray(noteData.atts) || !noteData.atts.length) return noteData;
  const attData = {};
  let total = 0;
  for (const a of noteData.atts) {
    if (!a || !a.id || !a.sync) continue;
    const url = await getBlob(a.id);
    if (!url) continue;
    if (total + url.length > MAX_SYNC_NOTE_BYTES) break;
    attData[a.id] = url;
    total += url.length;
  }
  if (!Object.keys(attData).length) return noteData;
  return Object.assign({}, noteData, { attData });
}

export async function unpackNoteAttData(rawData) {
  if (!rawData || typeof rawData !== "object") return rawData;
  const attData = rawData.attData;
  if (!attData || typeof attData !== "object") return rawData;
  const saves = [];
  for (const [id, url] of Object.entries(attData)) {
    if (id && typeof url === "string" && url.startsWith("data:")) {
      saves.push(putBlob(id, url));
    }
  }
  if (saves.length) await Promise.all(saves);
  const copy = Object.assign({}, rawData);
  delete copy.attData;
  return copy;
}

export function hydrateDom(rootEl) {
  if (!rootEl || typeof rootEl.querySelectorAll !== "function") return;
  const imgs = rootEl.querySelectorAll("[data-att-img]");
  imgs.forEach(img => {
    const id = img.dataset.attImg;
    if (!id) return;
    const cached = memCache.get(id);
    if (cached) {
      if (img.getAttribute("src") !== cached) img.setAttribute("src", cached);
      return;
    }
    getBlob(id).then(url => {
      if (url && img.dataset.attImg === id) img.setAttribute("src", url);
    }).catch(() => {});
  });
  const auds = rootEl.querySelectorAll("[data-att-audio]");
  auds.forEach(aud => {
    const id = aud.dataset.attAudio;
    if (!id) return;
    const cached = memCache.get(id);
    if (cached) {
      if (aud.getAttribute("src") !== cached) aud.setAttribute("src", cached);
      return;
    }
    getBlob(id).then(url => {
      if (url && aud.dataset.attAudio === id) aud.setAttribute("src", url);
    }).catch(() => {});
  });
}

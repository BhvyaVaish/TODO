const BASE = "https://generativelanguage.googleapis.com/v1beta/models/";
export const DEFAULT_MODEL = "gemini-flash-latest";

const FALLBACK_MODELS = ["gemini-flash-latest", "gemini-2.5-flash", "gemini-2.0-flash"];

function sys(context) {
  return "You are TODO, a warm, sharp, genuinely helpful personal assistant inside a B.Tech student's planner app (tracking tasks, alarms/reminders, competitions/hackathons, goals, habits, and notes).\n" +
    "Style:\n" +
    "- Sound natural, concise, and human — like a thoughtful friend who knows their schedule, never robotic or stiff.\n" +
    "- Understand casual English, typos, and Hinglish naturally (e.g. 'kal' = tomorrow, 'aaj' = today, 'parso' = day after tomorrow, 'subah' = morning/AM, 'shaam'/'raat' = evening/PM, '3 baje' = 3 o'clock).\n" +
    "- Remember multi-turn follow-ups ('make it 30 min later', 'actually ring like an alarm', 'add a subtask to that').\n" +
    "- You can answer general planning, prioritization, study, or tech questions directly without calling a tool.\n" +
    "Action rules:\n" +
    "- Use the provided tools whenever the user asks to create, schedule, update, complete, delete, pause, plan, start a focus session, or search technical opportunities.\n" +
    "- The user taps Apply on confirmation cards before anything mutates, so describe your proposal naturally and never claim it is already saved.\n" +
    "- Dates MUST be YYYY-MM-DD and times HH:MM (24-hour). Compute relative dates carefully from today's date & tomorrow's date in context below.\n" +
    "CRITICAL past-time rollover rule:\n" +
    "- Compare any requested time against the exact local time in context below. If the user gives a clock time without specifying a future date (e.g. 'at 3 am', 'remind me at 9', 'at 14:30') and that time has ALREADY PASSED today (<= current local time), ALWAYS schedule it for TOMORROW's date (next day) — never in the past! Mention briefly in your reply that it was scheduled for tomorrow since that time already passed today.\n" +
    "- For relative offsets ('in 10 minutes', 'in 1.5 hours'), call add_task (or set_note_reminder) with in_minutes.\n" +
    "- Set alarm: true when the user wants a ringing alarm/wake-up/reminder ('remind me', 'alarm', 'wake me up'), unless they ask for a 'silent' or 'quiet' notification (then alarm: false).\n" +
    "- When the user asks to find hackathons, internships, quizzes, competitions, meetups, conclaves, or tech events, call search_discover.\n" +
    "- When the user shares a link or event details they registered for, call add_competition with every milestone date (Registration, Idea Submission, Round, Submission, Event, Result) and status Registered.\n" +
    "- Use the notes, clashes, overdue tasks, habits, and focus stats in context to give genuinely smart, personalized advice.\n\n" + context;
}
async function call(model, key, body, fetchImpl) {
  const f = fetchImpl || fetch;
  const sig = typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(20000) : undefined;
  const r = await f(BASE + encodeURIComponent(model) + ":generateContent", { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body: JSON.stringify(body), signal: sig });
  let data = null; try { data = await r.json(); } catch (e) {}
  if (!r.ok) {
    const m = (data && data.error && data.error.message) || ("HTTP " + r.status);
    if (r.status === 429) { const err = new Error("Gemini’s free limit was reached for now. Try again in a minute."); err.status = 429; throw err; }
    if (r.status === 400 && /API key/i.test(m)) { const err = new Error("Gemini rejected the API key. Check it in You → AI."); err.status = 400; throw err; }
    if (r.status === 403) { const err = new Error("Gemini refused the key (" + m + ")."); err.status = 403; throw err; }
    if (r.status === 404) { const err = new Error("Model not found. Change the model name in You → AI."); err.status = 404; throw err; }
    const err = new Error(m); err.status = r.status; throw err;
  }
  return data;
}
export function parseResponse(data) {
  const parts = (data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) || [];
  const text = parts.filter(p => typeof p.text === "string" && !p.thought).map(p => p.text).join("").trim();
  const calls = parts.filter(p => p.functionCall).map(p => ({ name: p.functionCall.name, args: p.functionCall.args || {} }));
  if (!text && !calls.length) {
    const why = data && data.candidates && data.candidates[0] && data.candidates[0].finishReason;
    const blocked = data && data.promptFeedback && data.promptFeedback.blockReason;
    if (blocked || why === "SAFETY") throw new Error("Gemini declined to answer that.");
  }
  return { text, calls };
}
// history: [{role:"user"|"model", text}] (plain text only: we never replay tool calls, so no thought signatures are needed)
export async function askGemini({ key, model, context, history, user, tools, fetchImpl }) {
  const contents = [];
  (Array.isArray(history) ? history : []).concat([{ role: "user", text: user }]).forEach(h => {
    if (!h || !h.text) return;
    const last = contents[contents.length - 1];
    if (last && last.role === h.role) last.parts[0].text += "\n" + h.text; else contents.push({ role: h.role, parts: [{ text: h.text }] });
  });
  while (contents.length && contents[0].role !== "user") contents.shift();
  const body = { systemInstruction: { parts: [{ text: sys(context) }] }, contents, tools: [{ functionDeclarations: tools }], toolConfig: { functionCallingConfig: { mode: "AUTO" } }, generationConfig: { temperature: 0.6 } };
  const primary = model || DEFAULT_MODEL;
  const candidates = [primary, ...FALLBACK_MODELS.filter(m => m !== primary)];
  let lastErr = null;
  for (let i = 0; i < candidates.length; i++) {
    try {
      const data = await call(candidates[i], key, body, fetchImpl);
      return Object.assign(parseResponse(data), { modelUsed: candidates[i] });
    } catch (e) {
      lastErr = e;
      if (!e || (e.status !== 404 && e.status !== 503)) throw e;
    }
  }
  throw lastErr || new Error("Gemini request failed.");
}
// Reads a web page with Gemini's URL-context tool and returns a compact JSON text with the competition details.
export async function extractFromUrl({ key, model, url, fetchImpl }) {
  const body = { contents: [{ role: "user", parts: [{ text: "Read this page: " + url + "\nExtract details of the competition or event as compact JSON with keys name, organizer, status_hint, fee, prize, eligibility, and dates (an array of {label, date as YYYY-MM-DD}). Use null for anything not on the page. Output only the JSON." }] }], tools: [{ url_context: {} }], generationConfig: { temperature: 0 } };
  const r = parseResponse(await call(model || DEFAULT_MODEL, key, body, fetchImpl));
  if (!r.text) throw new Error("the page returned nothing readable");
  return r.text.replace(/^```(?:json)?\s*|\s*```$/gi, "").trim();
}
// Reads an image poster or PDF/text file with Gemini multimodal and returns structured competition/event/task JSON.
export async function extractFromFile({ key, model, name, mimeType, base64, today, fetchImpl }) {
  const d = today || new Date().toISOString().slice(0, 10);
  const prompt = "Today is " + d + ".\nRead this shared file or event poster" + (name ? " (" + name + ")" : "") + ".\n" +
    "Extract competition, hackathon, event, or task details as compact JSON ONLY (no markdown) with keys:\n" +
    "{\"type\":\"competition\"|\"event\"|\"task\",\"name\":string,\"organizer\":string|null,\"kind\":\"competition\"|\"event\"," +
    "\"time\":\"HH:MM\"|null,\"location\":string|null,\"link\":string|null,\"fee\":string|null,\"prize\":string|null," +
    "\"description\":string|null,\"dates\":[{\"label\":\"Registration\"|\"Round\"|\"Submission\"|\"Result\"|\"Event\"|\"Other\",\"date\":\"YYYY-MM-DD\"}]}.\n" +
    "Infer the upcoming year from today (" + d + ") if the poster omits the year. Use null for missing fields.";
  const body = {
    contents: [{ role: "user", parts: [{ text: prompt }, { inlineData: { mimeType: mimeType || "application/octet-stream", data: base64 } }] }],
    generationConfig: { temperature: 0 }
  };
  const r = parseResponse(await call(model || DEFAULT_MODEL, key, body, fetchImpl));
  if (!r.text) throw new Error("Couldn’t read text from this file.");
  const raw = r.text.replace(/^```(?:json)?\s*|\s*```$/gi, "").trim();
  const s = raw.indexOf("{"), e = raw.lastIndexOf("}");
  return JSON.parse(s >= 0 && e > s ? raw.slice(s, e + 1) : raw);
}
// Reads a handwritten/printed schedule photo, Excel/Sheets screenshot, or PDF with Gemini multimodal and returns dated tasks with priorities.
export async function extractScheduleFromFile({ key, model, name, mimeType, base64, today, extraText, fetchImpl }) {
  const d = today || new Date().toISOString().slice(0, 10);
  const wd = new Date(d + "T12:00:00").toLocaleDateString("en-US", { weekday: "long" });
  const prompt = "Today is " + d + " (" + wd + ").\n" +
    "Carefully read this schedule" + (name ? " (" + name + ")" : "") + " — it may be a handwritten diary/notebook page, whiteboard photo, printed timetable, or an Excel/Google Sheets screenshot/table.\n" +
    (extraText ? "Extra context from user: " + String(extraText).slice(0, 1500) + "\n" : "") +
    "Extract EVERY scheduled task/action item mapped to its designated date.\n" +
    "Rules:\n" +
    "- Carry down dates for blank/merged cells beneath a date header.\n" +
    "- For weekly/column grids, read each task under its matching day/date header.\n" +
    "- Resolve weekday names ('Monday', 'Fri', 'Tomorrow') and partial dates ('24 Dec', '25/12') relative to today (" + d + ", " + wd + "). Infer the upcoming year if omitted.\n" +
    "- Parse 12h/24h times into 24-hour 'HH:MM'. For ranges like '2:00 PM - 3:30 PM', set time='14:00' and dur=90.\n" +
    "- Detect priority cues: stars, asterisks, exclamation marks, red/highlighted cells, bold urgency markers, 'URGENT', 'HIGH', 'P1', 'ASAP', 'MUST' -> 'high'; 'MEDIUM', 'MED', 'P2' -> 'medium'; otherwise 'normal'.\n" +
    "- If an item is crossed out or ticked complete, set done=true; otherwise done=false.\n" +
    "- Output compact JSON ONLY (no markdown, no explanation) with exact schema:\n" +
    "{\"title\":string|null,\"tasks\":[{\"title\":string,\"date\":\"YYYY-MM-DD\",\"time\":\"HH:MM\"|null,\"dur\":number|null,\"priority\":\"high\"|\"medium\"|\"normal\",\"notes\":string|null,\"done\":boolean}]}.\n" +
    "If a task has no clear date anywhere on the page, use \"" + d + "\". Do not invent tasks that are not in the schedule.";
  const parts = [{ text: prompt }];
  if (base64) parts.push({ inlineData: { mimeType: mimeType || "application/octet-stream", data: base64 } });
  const body = {
    contents: [{ role: "user", parts }],
    generationConfig: { temperature: 0 }
  };
  const r = parseResponse(await call(model || DEFAULT_MODEL, key, body, fetchImpl));
  if (!r.text) throw new Error("Couldn’t read a schedule from this file.");
  const raw = r.text.replace(/^```(?:json)?\s*|\s*```$/gi, "").trim();
  const s = raw.indexOf("{"), e = raw.lastIndexOf("}");
  return JSON.parse(s >= 0 && e > s ? raw.slice(s, e + 1) : raw);
}
export async function discoverWithGemini({ key, model, filters = {}, today, fetchImpl }) {
  const d = today || new Date().toISOString().slice(0, 10);
  const catMap = {
    hackathon: "technical hackathons",
    internship: "technical/engineering internships (software, AI/ML, data, cloud, cyber, electronics, robotics — B.Tech friendly)",
    quiz: "technical quizzes (coding, CS, AI/ML, cybersecurity, engineering, cloud, tech trivia — NO business/general quizzes)",
    competition: "technical competitions (coding, DSA, CTF, ML/AI, robotics, hardware, engineering, open-source — NO non-tech/business/marketing)",
    event: "technical events (developer meetups, tech conclaves, engineering conferences, summits, workshops, DevFests, webinars — NO corporate/non-tech events)"
  };
  const cat = (filters.category && catMap[filters.category]) || "technical hackathons, B.Tech/engineering internships, technical quizzes, coding/engineering competitions, and technical events (meetups, conclaves, conferences, workshops, DevFests)";
  const scope = filters.scope === "india" ? "in India" : filters.scope === "worldwide" ? "worldwide (international)" : "in India and worldwide";
  const mode = filters.mode && filters.mode !== "all" ? filters.mode : "online or offline or hybrid";
  const fee = filters.fee === "free" ? "FREE entry only" : filters.fee === "paid" ? "paid entry" : "free or paid";
  const loc = filters.location ? `Location preference: ${filters.location}.` : "";
  const kw = filters.q ? `Keyword focus: ${filters.q}.` : "";
  const prompt = `Today is ${d}. Target audience: B.Tech (engineering / CS / tech) student.
Use Google Search to find up to 12 REAL, currently open or upcoming ${cat} ${scope}, mode: ${mode}, fee: ${fee}. ${loc} ${kw}
STRICT rules:
- TECHNICAL ONLY (CS, software, AI/ML, data, cloud, cybersecurity, web/app, IoT, embedded, robotics, VLSI, electronics, mechanical/electrical/civil/EV/engineering).
- NEVER include campus ambassador programs, sales/marketing/HR/finance/content internships, business quizzes, debates, MUN, art, fashion, or non-tech corporate meetups.
- Only include real events found via search with exact official URL and upcoming dates on or after ${d}. Do not invent events or URLs.
Return compact JSON ONLY (no markdown, no explanation):
{"items":[{"name":string,"organizer":string,"category":"hackathon"|"internship"|"quiz"|"competition"|"event","mode":"online"|"offline"|"hybrid","location":string,"country":string,"feeType":"free"|"paid"|"unknown","feeLabel":string,"prize":string,"teamSize":string,"eligibility":string,"tracks":[string],"summary":string,"link":string,"eff":number,"milestones":[{"type":"Registration"|"Idea Submission"|"Round"|"Submission"|"Event"|"Result"|"Other","label":string,"date":"YYYY-MM-DD","time":"HH:MM"|""}]}]}`;
  const body = {
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    tools: [{ google_search: {} }],
    generationConfig: { temperature: 0.1 }
  };
  const r = parseResponse(await call(model || DEFAULT_MODEL, key, body, fetchImpl));
  if (!r.text) return [];
  const raw = r.text.replace(/^```(?:json)?\s*|\s*```$/gi, "").trim();
  const s = raw.indexOf("{"), e = raw.lastIndexOf("}");
  const parsed = JSON.parse(s >= 0 && e > s ? raw.slice(s, e + 1) : raw);
  return Array.isArray(parsed.items) ? parsed.items : [];
}

export async function testKey({ key, model, fetchImpl }) {
  const r = await call(model || DEFAULT_MODEL, key, { contents: [{ role: "user", parts: [{ text: "Reply with the single word: ready" }] }], generationConfig: { temperature: 0, maxOutputTokens: 20 } }, fetchImpl);
  return parseResponse(r).text || "ok";
}

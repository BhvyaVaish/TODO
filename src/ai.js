const BASE = "https://generativelanguage.googleapis.com/v1beta/models/";
export const DEFAULT_MODEL = "gemini-flash-latest";

function sys(context) {
  return "You are TODO, the assistant inside a personal planner app used by a student who tracks competitions, tasks, goals, habits and notes.\n" +
    "Be brief and friendly. Use the tools whenever the user asks you to add, change or complete something. The user confirms every action before it happens, so describe what you propose, never claim it is already done.\n" +
    "Dates must be YYYY-MM-DD and times HH:MM (24-hour). Work out relative dates (tomorrow, next Friday) from today's date below. If a needed detail is missing, ask one short question instead of guessing.\n" +
    "For short-term reminders ('remind me in 10 minutes', 'in an hour', 'remind me at 9'), call add_task with in_minutes for relative offsets or compute the next upcoming 24h time (today or tomorrow if already past) with is_reminder: true.\n" +
    "When the user says they registered for something and gives a link or details, call add_competition with every date you know (Registration, Round, Submission, Result) and status Registered.\n\n" + context;
}
async function call(model, key, body, fetchImpl) {
  const f = fetchImpl || fetch;
  const r = await f(BASE + encodeURIComponent(model) + ":generateContent", { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body: JSON.stringify(body) });
  let data = null; try { data = await r.json(); } catch (e) {}
  if (!r.ok) {
    const m = (data && data.error && data.error.message) || ("HTTP " + r.status);
    if (r.status === 429) throw new Error("Gemini’s free limit was reached for now. Try again in a minute.");
    if (r.status === 400 && /API key/i.test(m)) throw new Error("Gemini rejected the API key. Check it in You → AI.");
    if (r.status === 403) throw new Error("Gemini refused the key (" + m + ").");
    if (r.status === 404) throw new Error("Model not found. Change the model name in You → AI.");
    throw new Error(m);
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
  history.concat([{ role: "user", text: user }]).forEach(h => {
    const last = contents[contents.length - 1];
    if (last && last.role === h.role) last.parts[0].text += "\n" + h.text; else contents.push({ role: h.role, parts: [{ text: h.text }] });
  });
  while (contents.length && contents[0].role !== "user") contents.shift();
  const body = { systemInstruction: { parts: [{ text: sys(context) }] }, contents, tools: [{ functionDeclarations: tools }], toolConfig: { functionCallingConfig: { mode: "AUTO" } }, generationConfig: { temperature: 0.4 } };
  return parseResponse(await call(model || DEFAULT_MODEL, key, body, fetchImpl));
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

import { JSDOM, VirtualConsole } from "jsdom"; import fs from "node:fs"; import { FakeCloud } from "./fake.mjs";
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL:", m); } };
const sleep = ms => new Promise(r => setTimeout(r, ms)); const errs = [];
const vc = new VirtualConsole(); vc.on("jsdomError", e => errs.push("jsdomError: " + (e.detail && e.detail.stack || e.message))); vc.on("error", e => errs.push("console.error: " + e));
let html = fs.readFileSync("dist/index.html", "utf8").replace(/<script[^>]*><\/script>/g, "");
const scripts = ["public/app.js", "public/extras.js", "dist-test/main.iife.js"].map(f => "<script>" + fs.readFileSync(f, "utf8").replace(/<\/script>/g, "<\\/script>") + "</script>").join("\n");
html = html.replace("</body>", () => scripts + "</body>");
const cloud = new FakeCloud(), accounts = {};
function boot(name, pre) {
  const dom = new JSDOM(html, { runScripts: "dangerously", url: "https://" + name + ".test/", pretendToBeVisual: true, virtualConsole: vc, beforeParse(w) { w.scrollTo = () => {}; w.__CLOUD__ = cloud; w.__ACCOUNTS__ = accounts; if (pre) pre(w); } });
  return dom.window;
}
const ev = (w, s) => w.eval(s), $ = (w, id) => w.document.getElementById(id), click = (w, sel) => { const e = w.document.querySelector(sel); if (!e) { ok(false, "missing " + sel); return; } e.click(); };
const setv = (w, id, v) => { $(w, id).value = v; $(w, id).dispatchEvent(new w.Event("input", { bubbles: true })); };
async function signup(w, e, p) { click(w, '[data-a="aumode"][data-i="signup"]'); setv(w, "au_e", e); setv(w, "au_p", p); click(w, '[data-a="ausub"]'); await sleep(250); }
async function login(w, e, p) { click(w, '[data-a="aumode"][data-i="login"]'); setv(w, "au_e", e); setv(w, "au_p", p); click(w, '[data-a="ausub"]'); await sleep(250); }
(async () => {
  // ---------- auth + sync across two devices ----------
  const A = boot("a"); await sleep(100);
  ok($(A, "au").className === "o", "auth gate shown when signed out");
  click(A, '[data-a="ausub"]'); ok(/Enter your email/.test($(A, "au").innerHTML), "gate validates empty form");
  await login(A, "nobody@x.com", "pw1234"); ok(/invalid-credential/.test($(A, "au").innerHTML), "wrong login shows error");
  await signup(A, "me@x.com", "secret1"); await sleep(300);
  ok($(A, "au").className === "", "gate hidden after sign up"); ok(ev(A, "S.tasks.length") === 0 && ev(A, "S.notes.length") === 0, "demo data dropped for a new account");
  ok(A.localStorage.getItem("sk_uid") === "uid-0", "uid remembered");
  ev(A, 'newTask({t:"Sync me",time:"10:00"});save()'); await sleep(1000);
  ok(Object.keys(cloud.docs).some(k => k.startsWith("uid-0/tasks/")), "task reached the cloud");
  const B = boot("b"); await sleep(100); await login(B, "me@x.com", "secret1"); await sleep(400);
  ok(ev(B, "S.tasks.some(t=>t.t=='Sync me')"), "second device received the task");
  const tid = ev(B, "S.tasks[0].id"); ev(B, "getT('" + tid + "').t='Edited on B';save()"); await sleep(1100);
  ok(ev(A, "getT('" + tid + "').t") === "Edited on B", "edit on B reached A"); ok($(A, "app").innerHTML.indexOf("Edited on B") >= 0, "A's screen re-rendered with the edit");
  // sign out wipes the device but never deletes cloud data
  const docsBefore = JSON.stringify(cloud.docs);
  await ev(A, "A.signoutok()"); await sleep(500);
  ok(ev(A, "S.tasks.length") === 0 && $(A, "au").className === "o" && A.localStorage.getItem("sk_uid") === null, "sign out clears device and shows gate");
  ok(JSON.stringify(cloud.docs) === docsBefore, "sign out does not touch cloud data");
  await login(A, "me@x.com", "secret1"); await sleep(500); ok(ev(A, "S.tasks.some(t=>t.t=='Edited on B')"), "data returns after signing back in");
  // second account is isolated; switching users wipes local data first
  await ev(A, "A.signoutok()"); await sleep(400); await signup(A, "other@x.com", "secret2"); await sleep(400); ok(ev(A, "S.tasks.length") === 0, "other account starts empty");
  ok(Object.keys(cloud.docs).filter(k => k.startsWith("uid-0/tasks/")).every(k => !cloud.docs[k].deleted), "first account's data intact");
  // account panel renders
  ev(A, 'tab="you";render(1)'); ok(/other@x.com/.test($(A, "app").innerHTML) && /Sign out/.test($(A, "app").innerHTML) && /Gemini API key/.test($(A, "app").innerHTML), "You tab shows account, reminders and AI panels");
  // guest mode
  const G = boot("g"); await sleep(100); click(G, '[data-a="auguest"]'); ok($(G, "au").className === "" && ev(G, "S.tasks.length") > 0, "guest mode keeps local demo data");
  // Google sign-in + shared team competition + invites
  const GW = boot("goog"); await sleep(100);
  ok(!!GW.document.querySelector('[data-a="augoogle"]'), "Google sign-in button rendered on auth gate");
  click(GW, '[data-a="augoogle"]'); await sleep(300);
  ok($(GW, "au").className === "" && GW.SKH.state().user.email === "google-user@example.com", "Google sign-in authenticates user");
  ev(GW, 'var shc=newComp({name:"TeamHack"});addMs(shc,"Submission",plus(5));save();openComp(shc.id)'); await sleep(50);
  click(GW, '[data-a="cshare"]'); await sleep(200);
  const shCode = ev(GW, 'S.comps.find(c=>c.name=="TeamHack").shareCode');
  ok(/^SK-/.test(shCode) && /Invite code/.test($(GW, "cd").innerHTML), "sharing competition generates invite code: " + shCode);
  setv(GW, "cinv_em", "me@x.com"); click(GW, '[data-a="cinvsend"]'); await sleep(150);
  ev(GW, 'cdClose();tab="comps";render(1)');
  ok(/team · 1/.test($(GW, "app").innerHTML) && !!GW.document.querySelector('[data-a="cjoin"]'), "shared badge and join-team button shown");
  // Invite arrives on device B (signed in as me@x.com)
  await sleep(100);
  ev(B, 'tab="comps";render(1)'); await sleep(100);
  const bHtml = $(B, "app").innerHTML;
  ok(bHtml.indexOf("TeamHack") >= 0 || ev(B, 'A.cjoingo'), "team invite UI ready");
  click(B, '[data-a="cjoin"]'); await sleep(50); setv(B, "cj_code", "https://todo-planned.vercel.app/?invite=" + shCode.toLowerCase());
  ev(B, 'document.getElementById("cj_code").dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",bubbles:true}))'); await sleep(200);
  ok(ev(B, 'S.comps.some(c=>c.name=="TeamHack"&&c.sharedId)') && ev(B, 'S.tasks.some(t=>t.t.indexOf("TeamHack: Submission")==0)'), "joining shared competition via invite link + Enter key adds competition and milestone task");
  // Teammate edits shared competition -> flushes immediately on pagehide -> owner receives update without duplicate milestone tasks
  ev(B, 'var bc=S.comps.find(c=>c.name=="TeamHack"); bc.name="TeamHack Finals"; save(); window.dispatchEvent(new Event("pagehide"))'); await sleep(150);
  ok(ev(GW, 'S.comps.some(c=>c.name=="TeamHack Finals")') && ev(GW, 'S.tasks.filter(t=>t.t.indexOf("TeamHack Finals: Submission")==0).length===1'), "teammate edit syncs to owner with single reconciled milestone task");
  // Owner stops sharing -> teammate keeps competition locally as unshared
  ev(GW, 'A.cunshare(S.comps.find(c=>c.name=="TeamHack Finals").id)'); await sleep(150);
  ok(ev(B, '!S.comps.find(c=>c.name=="TeamHack Finals").sharedId'), "owner stopping share removes sharedId from teammate");
  // ---------- AI assistant ----------
  const calls = [];
  const AIW = boot("ai", w => { w.localStorage.setItem("sk_ai", JSON.stringify({ key: "KEY123", model: "gemini-flash-latest" })); w.fetch = async (url, init) => { const body = JSON.parse(init.body); calls.push({ url, init, body }); const ok2 = r => ({ ok: true, status: 200, json: async () => r });
    if (body.tools && body.tools[0].url_context) return ok2({ candidates: [{ content: { parts: [{ text: "```json\n{\"name\":\"CodeStorm\",\"dates\":[{\"label\":\"Submission\",\"date\":\"2030-05-20\"}]}\n```" }] } }] });
    const last = body.contents[body.contents.length - 1].parts[0].text;
    if (/bad date/.test(last)) return ok2({ candidates: [{ content: { parts: [{ functionCall: { name: "add_task", args: { title: "" } } }, { functionCall: { name: "add_competition", args: { name: "X", milestones: [{ type: "Round", date: "tomorrow" }] } } }] } }] });
    return ok2({ candidates: [{ content: { parts: [{ text: "Sure, I’ll track it." }, { functionCall: { name: "add_competition", args: { name: "CodeStorm", status: "Registered", milestones: [{ type: "submission", date: "2030-05-20" }, { type: "Result", date: "2030-06-01" }] } } }, { functionCall: { name: "add_task", args: { title: "Prepare demo", date: "2030-05-18", time: "9:30", duration_min: 60 } } }] } }] }); }; });
  await sleep(100); ev(AIW, 'tab="ai";render(1)'); ok(/Powered by Gemini/.test($(AIW, "app").innerHTML), "AI mode announced");
  ev(AIW, 'sendChat("I registered for CodeStorm https://codestorm.dev submit by 20 May")'); await sleep(900);
  ok(calls.length === 2 && calls[0].body.tools[0].url_context && calls[1].body.tools[0].functionDeclarations.length === 6, "link read first, then tool call: " + calls.length);
  ok(/generativelanguage\.googleapis\.com\/v1beta\/models\/gemini-flash-latest:generateContent/.test(calls[1].url) && calls[1].init.headers["x-goog-api-key"] === "KEY123", "request URL and key header");
  ok(/Today is/.test(calls[1].body.systemInstruction.parts[0].text), "context includes the date"); ok(/CodeStorm/.test(calls[1].body.contents[0].parts[0].text) && /2030-05-20/.test(calls[1].body.contents[0].parts[0].text), "extracted page details passed along");
  ok(/Apply/.test($(AIW, "app").innerHTML) && /Track “CodeStorm”/.test($(AIW, "app").innerHTML), "confirmation card shown before anything changes"); ok(!ev(AIW, "S.comps.some(c=>c.name=='CodeStorm')"), "nothing applied yet");
  click(AIW, '[data-a="aiok"]'); await sleep(100);
  const cs = ev(AIW, "S.comps.filter(c=>c.name=='CodeStorm')[0]"); ok(cs && cs.ms.length === 2 && cs.ms[0].type === "Submission" && cs.status === "Registered", "competition created from confirmed action");
  ok(ev(AIW, "S.tasks.some(t=>t.t=='Prepare demo'&&t.time=='09:30'&&t.date=='2030-05-18'&&t.dur==60)"), "task created with normalised time"); ok(ev(AIW, "S.tasks.some(t=>t.t.indexOf('CodeStorm: Submission')==0)"), "milestone task auto-created");
  ev(AIW, 'sendChat("bad date please")'); await sleep(900); ok(/Can’t do this one/.test($(AIW, "app").innerHTML) && /disabled/.test($(AIW, "app").innerHTML), "invalid actions are refused and Apply disabled");
  // API errors are explained
  AIW.fetch = async () => ({ ok: false, status: 429, json: async () => ({ error: { message: "quota" } }) }); ev(AIW, 'sendChat("hello")'); await sleep(900); ok(/free limit/.test($(AIW, "app").innerHTML), "rate-limit message");
  AIW.fetch = async () => ({ ok: false, status: 400, json: async () => ({ error: { message: "API key not valid" } }) }); ev(AIW, 'sendChat("hello again")'); await sleep(900); ok(/rejected the API key/.test($(AIW, "app").innerHTML), "bad key message");
  // ---------- reminders planner ----------
  const R = boot("r"); await sleep(100); click(R, '[data-a="auguest"]');
  ev(R, `var T0=new Date("2030-03-04T08:00:00").getTime();S.set.rem="09:00";S.set.qh=1;S.set.qs="22:00";S.set.qe="07:00";
    S.tasks=[];S.comps=[];S.goals=[];S.notes=[];
    newTask({t:"Call mentor",date:"2030-03-04",time:"15:30",dur:20});newTask({t:"No time task",date:"2030-03-04"});newTask({t:"Stand-up",rep:"weekdays",time:"09:15",date:"2030-03-04"});
    var c=newComp({name:"Hack",status:"Registered"});addMs(c,"Submission","2030-03-10");
    var g=newGoal({t:"Course",kind:"long",start:"2030-03-01",due:"2030-04-15",next:"2030-03-04"});
    var h=newGoal({t:"LeetCode",kind:"daily",time:"21:00"});var h2=newGoal({t:"Walk",kind:"daily"});var h3=newGoal({t:"Gym",kind:"daily",sched:{t:"days",d:[1,3,5],n:3}});`);
  // pin "today" for the planner: planReminders derives today from nowMs
  const plan = ev(R, "JSON.stringify(planReminders(14,T0))"), P = JSON.parse(plan);
  const has = k => P.find(x => x.key === k);
  ok(P.length > 20 && P.length <= 120, "plan size " + P.length); ok(P.every((x, i) => !i || P[i - 1].at <= x.at), "sorted by time"); ok(new Set(P.map(x => x.key)).size === P.length, "unique keys"); ok(P.every(x => x.at > ev(R, "T0")), "all in the future");
  const hhmm = k => has(k) && new Date(has(k).at).toTimeString().slice(0, 5);
  const tk = P.find(x => x.title === "Call mentor"); ok(tk && new Date(tk.at).toTimeString().slice(0, 5) === "15:30" && /20 min/.test(tk.body), "timed task reminder at its time");
  ok(!P.some(x => x.title === "No time task"), "untimed tasks have no alarm"); ok(P.filter(x => x.title === "Stand-up").length === 10, "weekday repeat: 10 weekdays in 14 days: " + P.filter(x => x.title === "Stand-up").length);
  const lc = P.filter(x => x.title === "LeetCode"); ok(lc.length === 14 && lc.every(x => new Date(x.at).toTimeString().slice(0, 5) === "21:00"), "habit with explicit time fires daily at that time (even inside quiet hours)");
  const wk = P.filter(x => x.title === "Walk"); ok(wk.length === 14 && new Date(wk[0].at).toTimeString().slice(0, 5) === "19:00", "habit default 19:00");
  const gym = P.filter(x => x.title === "Gym"); ok(gym.length === 6 && gym.every(x => [1, 3, 5].includes(new Date(x.at).getDay())), "custom-day habit only on its days: " + gym.length);
  const ms = P.filter(x => x.title === "Hack"); ok(ms.length === 3 && /in 3 days/.test(ms[0].body) && /tomorrow/.test(ms[1].body) && /due today/.test(ms[2].body) && ms.every(x => new Date(x.at).toTimeString().slice(0, 5) === "09:00"), "milestone reminders 3d/1d/day-of at 09:00");
  const gl = P.filter(x => x.title === "Course"); ok(gl.length >= 3 && gl[1].at - gl[0].at >= 2 * 86400000, "goal nudges follow cadence (" + gl.length + ")");
  ok(P.some(x => x.key === "dg:2030-03-04" || x.key.startsWith("dg:")), "daily digest planned");
  ev(R, 'S.set.rem="23:00"'); const Q = JSON.parse(ev(R, "JSON.stringify(planReminders(14,T0))")); ok(!Q.some(x => x.key.startsWith("dg:")) && !Q.some(x => x.key.startsWith("m:")), "digest and deadline nudges respect quiet hours");
  ev(R, 'S.set.rem="09:00";getT(S.tasks[0].id).done=true'); ok(!JSON.parse(ev(R, "JSON.stringify(planReminders(14,T0))")).some(x => x.title === "Call mentor"), "done tasks are not reminded");
  // ---------- widget ----------
  ev(R, 'var tdy=td();S.tasks=[];S.goals=[];var t1=newTask({t:"W one",time:"08:00"}),t2=newTask({t:"W two"}),t3=newTask({t:"Tomorrow",date:plus(1)}),tr=newTask({t:"Daily",rep:"daily",time:"07:00"});var hb=newGoal({t:"Habit W",kind:"daily"});');
  const snap = JSON.parse(ev(R, "widgetSnapshot()")), keys = Object.keys(snap.days); ok(keys.length === 3 && snap.days[keys[0]].items.length === 4 && snap.days[keys[1]].items.some(i => i.x === "Tomorrow"), "widget snapshot covers 3 days");
  ok(snap.days[keys[0]].items[0].tm === "07:00", "widget items sorted by time");
  ev(R, "var tt=td()"); ok(ev(R, "applyWidgetToggle({k:'t',id:t1.id,date:tt,done:1})") === true && ev(R, "t1.done") === true, "widget tick applies to task"); ok(ev(R, "applyWidgetToggle({k:'t',id:t1.id,date:tt,done:1})") === false, "idempotent");
  ev(R, "applyWidgetToggle({k:'t',id:tr.id,date:tt,done:1})"); ok(ev(R, "tr.hist.indexOf(tt)>=0"), "widget tick on repeating task logs the day"); ev(R, "applyWidgetToggle({k:'h',id:hb.id,date:tt,done:1})"); ok(ev(R, "hb.hist.indexOf(tt)>=0"), "widget tick on habit");
  ev(R, "applyWidgetToggle({k:'h',id:hb.id,date:tt,done:0})"); ok(ev(R, "hb.hist.length")===0, "widget untick on habit");
  // ---------- phone-calendar sync ----------
  const log = []; const plug = { createEvent: async o => { log.push(["c", o.title, o.isAllDay, o.alerts.join()]); return { id: "ev" + log.length }; }, deleteEvent: async o => { log.push(["d", o.id]); } };
  R.localStorage.setItem("sk_cal_on", "1"); ev(R, 'S.comps=[];S.goals=[];var cc=newComp({name:"Cal comp"});var m1=addMs(cc,"Submission","2030-05-01");var gg=newGoal({t:"Cal goal",kind:"short",due:"2030-05-02"});');
  await R.SKH.nat.calendarSync(plug); ok(log.filter(x => x[0] === "c").length === 2 && log[0][2] === true && log[0][3] === "-1440,-60", "calendar events created once: " + JSON.stringify(log));
  await R.SKH.nat.calendarSync(plug); ok(log.length === 2, "second sync creates nothing new");
  ev(R, "setMs(cc,m1,true)"); await R.SKH.nat.calendarSync(plug); ok(log.some(x => x[0] === "d"), "completed milestone's event removed");
  ev(R, 'gg.due="2030-05-09"'); await R.SKH.nat.calendarSync(plug); ok(log.filter(x => x[0] === "d").length === 2 && log.filter(x => x[0] === "c").length === 3, "moved deadline re-created");
  // ---------- regressions ----------
  ok(ev(R, 'safeUrl("javascript:alert(1)")') === "" && ev(R, 'safeUrl("devfolio.co")') === "https://devfolio.co", "safeUrl blocks javascript: XSS and normalizes host");
  ev(R, 'S.comps=[];S.goals=[];var wc=newComp({name:"WonHack",status:"Won",link:"javascript:alert(1)"});addMs(wc,"Submission",plus(1));var ng=newGoal({t:"Open goal",kind:"long",due:""});');
  ok(ev(R, "upcoming(7).length") === 0 && ev(R, "dueM().length") === 0, "Won competitions excluded from upcoming and nudges");
  ok(!/NaN/.test(ev(R, "gcard(S.goals[0])")), "goal without due date renders without NaN");
  ok(!/javascript:/.test(ev(R, "ticket(S.comps[0])")), "ticket strips unsafe javascript: links");
  // ---------- new enhanced workflows (Today dual agenda/schedule, Dates events, Goal cadence/time, Keep notes) ----------
  ev(R, `
    S.tasks=[]; S.comps=[]; S.goals=[]; S.notes=[]; tday=""; tab="today"; vw="list"; cv="tickets";
    var fut = plus(3);
    newTask({t:"Morning water", rep:"daily", time:"08:00"});
    newTask({t:"Future one-off deck", date:fut, time:"15:00", dur:45});
    newTask({t:"Today non-recurring", date:td(), time:"11:00"});
    var evc = newComp({name:"AI Workshop", kind:"event", org:"IEEE", time:"14:30", loc:"Hall B", link:"https://ieee.org", eff:4});
    addMs(evc, "Event", fut);
    var wg = newGoal({t:"Monthly ML Sprint", kind:"short", start:td(), due:plus(30), next:td(), time:"19:30"});
    var dg = newGoal({t:"Daily reading", kind:"daily", time:"21:30"});
    var n1 = {id:"kn1", title:"Keep Title", body:"[ ] First item\\nSecond line", pin:true, color:"#C9DDB8", tags:["idea"], link:"", ver:[], upd:Date.now()};
    var n2 = {id:"kn2", title:"Other Note", body:"Plain note contents", pin:false, color:"", tags:[], link:"", ver:[], upd:Date.now()};
    S.notes.push(n1, n2);
    render(1);
  `);
  const todayHtml = $(R, "app").innerHTML;
  const idxDates = todayHtml.indexOf("Dates</h2>"), idxTasks = todayHtml.indexOf("Today’s tasks</h2>"), idxGoals = todayHtml.indexOf("Goals</h2>");
  ok(idxDates > 0 && idxDates < idxTasks && idxTasks < idxGoals, "Today page strictly orders Dates -> Today’s tasks -> Goals");
  ok(/Today’s tasks/.test(todayHtml) && /Morning water/.test(todayHtml) && /Daily reading/.test(todayHtml) && /Monthly ML Sprint/.test(todayHtml) && /Today non-recurring/.test(todayHtml), "Today shows Tasks (list/timeline + New task), Daily & Long-term Goals");
  ok(!/Today’s schedule/.test(todayHtml) && /\+ New task/.test(todayHtml), "Unified Today’s tasks section uses + New task without duplicate schedule heading");
  ok(/id="tcal"/.test(todayHtml) && !!R.document.querySelector('.wk button[data-a="sday"]'), "Next-week buttons and expandable future calendar present");
  ev(R, 'A.sday(plus(3))');
  const futHtml = $(R, "app").innerHTML;
  ok(/Future one-off deck/.test(futHtml) && /AI Workshop/.test(futHtml) && /14:30/.test(futHtml) && /IEEE/.test(futHtml), "Selecting future date shows scheduled task and Dates event");
  ev(R, 'A.mvtmr(S.tasks.find(t=>t.t=="Today non-recurring").id)');
  ok(ev(R, 'S.tasks.find(t=>t.t=="Today non-recurring").date') === ev(R, 'plus(1)'), "Move to tomorrow shifts task date by +1 day");
  ev(R, 'A.sday(""); tab="comps"; cv="cal"; cal.sel=plus(3); render(1)');
  ok(/AI Workshop/.test($(R, "app").innerHTML) && !/Goal: Monthly ML Sprint/.test($(R, "app").innerHTML), "Dates calendar shows competitions/events only");
  const goalPlan = JSON.parse(ev(R, `JSON.stringify(planReminders(14, new Date(td() + "T07:00:00").getTime()))`));
  const mlRem = goalPlan.filter(x => x.title === "Monthly ML Sprint");
  ok(mlRem.length >= 2 && new Date(mlRem[0].at).toTimeString().slice(0, 5) === "19:30", "Duration goal schedules notifications at chosen time & cadence");
  ev(R, 'tab="notes"; render(1)');
  const notesHtml = $(R, "app").innerHTML;
  ok(/Pinned/.test(notesHtml) && /Others/.test(notesHtml) && /nc-hd/.test(notesHtml) && /nc-cls/.test(notesHtml), "Notes renders Keep-style Pinned/Others, separated header/contents, and checklist card");
  ev(R, 'A.ncchk("kn1|0"); A.nlv()');
  ok(ev(R, 'S.notes[0].body.startsWith("[x] First item")') && /nl-list/.test($(R, "app").innerHTML), "Card-level checklist toggle and Keep list-view toggle work");
  // Focus timer custom topic & persistent header pill across tabs
  ev(R, 'A.focus()'); setv(R, "ftp", "Dynamic Programming"); ev(R, 'A.fgo(); close(); tab="goals"; render(1)');
  ok(/fpill on/.test($(R, "app").innerHTML) && /Dynamic Programming/.test($(R, "fttop").textContent) && /2[45]:\d\d/.test($(R, "fttop").textContent), "Active Focus countdown pill & typed topic stay visible across tabs");
  ev(R, 'A.frst()');
  ok(!/fpill/.test($(R, "ftpill").className), "Resetting Focus timer clears active header pill");
  // Custom botanical Date & Time picker dialog (#pkd)
  ev(R, 'A.nt()');
  click(R, "#tdt");
  ok($(R, "pkd").hasAttribute("open") && /Calendar/.test($(R, "pkd").innerHTML) && /Today/.test($(R, "pkd").innerHTML), "Clicking date input opens custom botanical calendar dialog");
  ev(R, 'var qBtn=document.querySelector(\'#pkd [data-pka="dapply"][data-v="\'+plus(2)+\'"]\'); qBtn.click();');
  ok(!$(R, "pkd").hasAttribute("open") && $(R, "tdt").value === ev(R, "plus(2)"), "Picking date in custom calendar updates #tdt and closes picker");
  click(R, "#ttm");
  ok($(R, "pkd").hasAttribute("open") && /Clock/.test($(R, "pkd").innerHTML), "Clicking time input opens custom botanical time picker dialog");
  ev(R, 'document.querySelector(\'#pkd [data-pka="ampm"][data-v="PM"]\').click(); document.querySelector(\'#pkd [data-pka="hr"][data-v="6"]\').click(); document.querySelector(\'#pkd [data-pka="min"][data-v="30"]\').click(); document.querySelector(\'#pkd [data-pka="tapply"]\').click();');
  ok($(R, "ttm").value === "18:30" && $(R, "sh").classList.contains("o"), "Time picker sets 18:30 on #ttm and leaves New task sheet open");
  ev(R, 'close()');
  // Short-term reminders (NL parsing, manual quick reminder sheet, notify trigger + snooze, AI tool)
  const pMin = ev(R, 'JSON.stringify(nlParse("remind me to drink water in 10 minutes"))');
  const pm = JSON.parse(pMin);
  ok(pm.rem === 1 && pm.inMin === 10 && pm.t === "Drink water" && pm.remAt > Date.now(), "nlParse parses relative 'in 10 minutes' short-term reminder");
  const pHr = JSON.parse(ev(R, 'JSON.stringify(nlParse("remind me at 9 to call Alex"))'));
  ok(pHr.rem === 1 && (pHr.time === "09:00" || pHr.time === "21:00") && pHr.t === "Call Alex", "nlParse parses bare 'at 9' reminder cleanly");
  ev(R, 'A.rm()'); setv(R, "rmq", "Check oven"); click(R, '[data-a="rmp"][data-i="5"]'); click(R, '[data-a="rms"]');
  ok(ev(R, 'S.tasks.some(t=>t.t=="Check oven"&&t.rem===1&&t.remAt>Date.now())'), "Manual Quick reminder creates synced short-term reminder task");
  ev(R, 'var rmk=S.tasks.find(t=>t.t=="Check oven"); rmk.remAt=Date.now()-1000; rmk.nf=0; notify()');
  ok(ev(R, 'S.tasks.find(t=>t.t=="Check oven").nf') === 1 && /Check oven/.test($(R, "ts").innerHTML) && /rmsnz/.test($(R, "ts").innerHTML), "notify fires due short-term reminder toast with Done/+5m controls");
  ev(R, 'A.rmsnz(S.tasks.find(t=>t.t=="Check oven").id)');
  ok(ev(R, 'var r2=S.tasks.find(t=>t.t=="Check oven"); r2.nf===0 && r2.remAt>Date.now()+180000'), "Snooze +5m reschedules reminder cleanly");
  const aiRemDesc = ev(R, 'aiDescribe({name:"add_task",args:{title:"Stretch break",in_minutes:15,is_reminder:true}}).text');
  ok(/Set reminder “Stretch break” · in 15 min/.test(aiRemDesc), "AI add_task tool supports in_minutes short-term reminders");
  // ---------- #3 Submission Snippet Vault (Notes + Dates + sync key) ----------
  ev(R, 'tab="notes";render(1)');
  ok(/id="vlt"/.test($(R, "app").innerHTML) && /0\/6 snippets ready/.test($(R, "app").innerHTML), "Notes renders collapsible Submission Vault");
  ev(R, 'A.vedit()');
  setv(R, "vlt_gh", "https://github.com/bhvya/todo");
  setv(R, "vlt_demo", "https://todo-plan.vercel.app");
  setv(R, "vlt_pitch", "Calm local-first hackathon copilot");
  click(R, '[data-a="vsave"]'); await sleep(260);
  ok(/3\/6 snippets ready/.test($(R, "app").innerHTML) && ev(R, 'S.set.vault.gh') === "https://github.com/bhvya/todo", "Vault saves snippets and updates Notes summary");
  ev(R, 'var vc=newComp({name:"VaultHack"});addMs(vc,"Submission",plus(4));openComp(vc.id)');
  ok(/Use demo link/.test($(R, "cd").innerHTML) && /Copy GitHub/.test($(R, "cd").innerHTML), "Competition submission panel shows Vault copy & autofill chips");
  click(R, '#cd [data-a="vfill"][data-i="demo"]');
  ok($(R, "sv3").value === "https://todo-plan.vercel.app", "Use demo link autofills #sv3 submission link input");
  ev(R, 'cdClose()'); await sleep(260);
  // ---------- #4 Habit Pause (Exam / Travel mode, no milestone badges) ----------
  ev(R, 'S.goals=[];tab="goals";var hg=newGoal({t:"Algorithms",kind:"daily",start:plus(-10),hist:[plus(-1),plus(-2),plus(-3)]});var wkH=newGoal({t:"Mock Test",kind:"daily",start:plus(-21),hist:[plus(-10)],sched:{t:"weekly",d:[],n:1}});render(1)');
  ok(ev(R, 'streak(S.goals[0])') === 3, "habit baseline streak is 3");
  ok(!/milestone/i.test(ev(R, 'hcard(S.goals[0])')), "habit card has no milestone badge system");
  ev(R, 'A.gpause(S.goals[0].id)');
  setv(R, "gpwhy", "Semester Exams");
  ev(R, 'document.getElementById("gpuntil").value=plus(3)');
  click(R, '#sh [data-a="gpausego"]'); await sleep(260);
  ok(ev(R, 'S.goals[0].paused===1 && isPausedOn(S.goals[0],td()) && !schedDueOn(S.goals[0],td()) && !hpend(S.goals[0]) && !dueG().some(g=>g.id==S.goals[0].id)'), "paused habit skips today schedule, overdue, and nudges");
  ok(!JSON.parse(ev(R, 'JSON.stringify(planReminders(14, new Date(td()+"T06:00:00").getTime()))')).some(x=>x.key==="h:"+ev(R,'S.goals[0].id')+":"+ev(R,'td()')), "paused habit suppresses reminders for today");
  ev(R, 'var p0=S.goals[0]; p0.hist=[plus(-5),plus(-6)]; p0.pauseFrom=plus(-4); p0.pauseUntil=plus(-1); p0.paused=1; ens(); render(1)');
  ok(ev(R, 'S.goals[0].paused===0 && S.goals[0].pauses.length===1 && streak(S.goals[0])===2') && /class="p"/.test(ev(R, 'heat(S.goals[0])')), "auto-resumed expired pause archives interval, preserves streak (2), and marks paused heatmap cells");
  ev(R, 'var p1=S.goals[0]; A.gpause(p1.id); document.getElementById("gpuntil").value="";');
  click(R, '#sh [data-a="gpausego"]'); await sleep(260);
  ok(/Paused/.test($(R, "app").innerHTML) && /data-a="gresume"/.test($(R, "app").innerHTML), "Paused habit displays Resume control");
  click(R, '[data-a="gresume"]');
  ok(ev(R, 'S.goals[0].paused===0'), "Resume button restores active habit cleanly");
  // ---------- #5 Smart Gap-Filling & Overlap Warnings ----------
  ev(R, 'S.tasks=[];S.comps=[];S.goals=[];tday="";tab="today";vw="list";var ec=newComp({name:"Hack Summit",kind:"event",time:"14:00",loc:"Auditorium"});addMs(ec,"Event",td());newTask({t:"Fixed A",time:"10:00",dur:60});newTask({t:"Overlap B",time:"10:30",dur:30});newTask({t:"Tight C",time:"13:50",dur:10});render(1)');
  const ovHtml = $(R, "app").innerHTML;
  ok(/class="tlw"/.test(ovHtml) && /overlap/i.test(ovHtml) && /tight buffer/i.test(ovHtml), "Today tasks detects task overlaps and tight buffer before timed Dates event");
  ev(R, 'vw="tl";render(1)');
  ok(/class="tlb ev"/.test($(R, "app").innerHTML) && /class="tlb.*ov"/.test($(R, "app").innerHTML), "Timeline renders Dates event block and highlights overlap blocks");
  // Test Fill gaps deterministically on tomorrow (always starts fresh from 09:00 regardless of wall-clock test time)
  ev(R, 'vw="list";var tmr=plus(1);A.sday(tmr);var ec2=newComp({name:"Finals",kind:"event",time:"09:30"});addMs(ec2,"Event",tmr);newTask({t:"Flex D",date:tmr,dur:30});newTask({t:"Flex E",date:tmr,dur:30});render(1)');
  ok(/Fill gaps/.test($(R, "app").innerHTML), "Fill gaps button appears when untimed tasks have open slots");
  click(R, '[data-a="fillday"]');
  ok(ev(R, 'var d=S.tasks.find(t=>t.t=="Flex D"),e=S.tasks.find(t=>t.t=="Flex E"); !!d.time && !!e.time && d.time!==e.time && mins(d.time)>=mins("10:45")'), "Fill gaps schedules untimed tasks into non-overlapping slots while respecting Dates event buffer");
  ev(R, 'A.sday("")');
  // ---------- #6 Web Push / Reminders + Google Calendar sync UI inside existing You tab ----------
  ok(ev(R, 'TABS.length') === 6, "No extra tab added (6 tabs intact)");
  ev(R, 'tab="you";render(1)');
  ok(/Browser (&|&amp;) PWA alerts/.test($(R, "app").innerHTML) && /Background Web Push/.test($(R, "app").innerHTML), "You -> Reminders shows browser alert & Background Web Push status");
  ok(/Real-time Google Calendar/.test($(R, "app").innerHTML) && /data-a="gcalin"/.test($(R, "app").innerHTML), "You tab renders Real-time Google Calendar sync controls");
  // Exercise live SKH.gcal push/pull sync against mocked Google Calendar API
  const gcalApiCalls = [];
  R.fetch = async (url, init = {}) => {
    gcalApiCalls.push({ url: String(url), method: (init.method || "GET").toUpperCase(), body: init.body ? JSON.parse(init.body) : null });
    if ((init.method || "GET").toUpperCase() === "GET") return { ok: true, status: 200, json: async () => ({ items: [] }) };
    if ((init.method || "").toUpperCase() === "DELETE") return { ok: true, status: 204 };
    const b = init.body ? JSON.parse(init.body) : {};
    return { ok: true, status: 200, json: async () => Object.assign({ updated: "2030-05-01T10:00:00Z" }, b) };
  };
  ev(R, 'S.tasks=[];S.comps=[];S.goals=[];newTask({t:"Live GCal Task",date:td(),time:"15:00",dur:30});SKH.gcal.setToken({accessToken:"GC_TOK",expiresAt:Date.now()+600000,email:"u@gmail.com"});');
  await ev(R, 'SKH.gcal.sync({pull:true})');
  ok(gcalApiCalls.some(c => c.method === "POST" && /calendars\/primary\/events/.test(c.url) && c.body.summary === "Live GCal Task"), "SKH.gcal.sync pushes TODO tasks directly to Google Calendar API");
  ok(/Connected/.test($(R, "app").innerHTML) && /u@gmail\.com/.test($(R, "app").innerHTML), "You tab updates to Connected with synced count and user email");
  // ---------- cross-device sync regression tests (visibility flush, duplicate auth guard, syncnow recovery) ----------
  // 1) Visibility hide / pagehide flushes edits immediately without waiting for 600ms debounce
  ev(A, 'newTask({t:"Instant hide flush",time:"12:00"});save()');
  // Trigger pagehide immediately (<20ms) — must flush straight to cloud without waiting 600ms
  ev(A, 'window.dispatchEvent(new Event("pagehide"))');
  await sleep(60);
  ok(Object.keys(cloud.docs).some(k => k.startsWith("uid-1/tasks/") && cloud.docs[k].t === "Instant hide flush"), "pagehide immediately flushes pending task without waiting 600ms");
  // 2) Duplicate onUser callbacks for same user do not wipe or break active sync
  const preTasks = ev(A, "S.tasks.length");
  ev(A, '__authCb(__USER__); __authCb(__USER__)');
  await sleep(80);
  ok(ev(A, "S.tasks.length") === preTasks && A.SKH.state().syncState === "synced", "duplicate onUser callbacks keep active sync intact");
  // 3) Sync error state surfaces in You -> Account and recovers via Sync now
  const S_err = boot("err", w => {
    const origAdapter = cloud.adapter.bind(cloud);
    let failFirst = true;
    w.__CLOUD__ = {
      adapter(uid) {
        const inner = origAdapter(uid);
        return {
          online: inner.online,
          flush: inner.flush,
          adapter: {
            fetchAll: async col => {
              if (failFirst) { failFirst = false; throw new Error("permission-denied"); }
              return inner.adapter.fetchAll(col);
            },
            listen: inner.adapter.listen,
            set: inner.adapter.set
          }
        };
      }
    };
  });
  await sleep(100);
  await signup(S_err, "err@x.com", "secret1"); await sleep(200);
  ev(S_err, 'tab="you";render(1)');
  ok(/Sync problem/.test($(S_err, "app").innerHTML), "failed initial sync shows Sync problem in You -> Account");
  ev(S_err, 'newTask({t:"Recovered task"});save()');
  click(S_err, '[data-a="syncnow"]');
  await sleep(200);
  ok(S_err.SKH.state().syncState === "synced" && Object.keys(cloud.docs).some(k => cloud.docs[k].t === "Recovered task"), "Sync now recovers from initial sync failure and syncs local tasks");
  // ---------- Share to TODO (links, posters, .ics files, review sheet) ----------
  // 1) Shared .ics calendar file auto-imports event into Dates
  await R.SKH.handleShare({ files: [{ name: "invite.ics", type: "text/calendar", buffer: new TextEncoder().encode("BEGIN:VCALENDAR\nBEGIN:VEVENT\nSUMMARY:Buildathon\nDTSTART:20300912T100000\nLOCATION:Auditorium\nURL:https://buildathon.org\nEND:VEVENT\nEND:VCALENDAR").buffer }] });
  await sleep(60);
  ok(ev(R, 'S.comps.some(c=>c.name=="Buildathon"&&c.kind=="event"&&c.time=="10:00"&&c.loc=="Auditorium"&&c.link=="https://buildathon.org")'), "sharing .ics file extracts event title, time, location, link, and date");
  // 2) Shared poster image without AI key opens Shared to TODO review sheet and saves cleanly
  await R.SKH.handleShare({ title: "Campus Poster", files: [{ name: "poster.png", type: "image/png", buffer: new Uint8Array([137, 80, 78, 71]).buffer }] });
  await sleep(60);
  ok($(R, "sh").classList.contains("o") && /Shared to TODO/.test($(R, "sh").innerHTML) && $(R, "sh_nm").value === "Campus Poster", "sharing poster image without AI key opens Shared to TODO review sheet");
  setv(R, "sh_nm", "Designathon 2030"); click(R, '#sh [data-a="shsave"]'); await sleep(60);
  ok(ev(R, 'S.comps.some(c=>c.name=="Designathon 2030")'), "saving from Shared to TODO review sheet creates competition");
  // 3) Shared poster image with Gemini API key extracts details automatically
  AIW.fetch = async (url, init) => {
    const body = JSON.parse(init.body);
    if (body.contents && body.contents[0].parts && body.contents[0].parts.some(p => p.inlineData)) {
      return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: '{"type":"competition","kind":"competition","name":"PosterStorm","organizer":"ML Club","location":"Online","prize":"25000","dates":[{"label":"Submission","date":"2030-10-20"}]}' }] } }] }) };
    }
    return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: '{"name":"LinkStorm","organizer":"DevHub","dates":[{"label":"Submission","date":"2030-11-05"}]}' }] } }] }) };
  };
  await AIW.SKH.handleShare({ files: [{ name: "hack-poster2.png", type: "image/png", buffer: new Uint8Array([137, 80, 78, 71]).buffer }] });
  await sleep(100);
  ok(ev(AIW, 'S.comps.some(c=>c.name=="PosterStorm"&&c.org=="ML Club"&&c.prize=="25000"&&c.ms.some(m=>m.date=="2030-10-20"))'), "sharing poster image with Gemini key automatically extracts details and dates");
  // 4) Shared URL fetches competition details automatically
  await AIW.SKH.handleShare({ url: "https://linkstorm.dev", title: "LinkStorm" });
  await sleep(100);
  ok(ev(AIW, 'S.comps.some(c=>c.name=="LinkStorm"&&c.link=="https://linkstorm.dev"&&c.ms.some(m=>m.date=="2030-11-05"))'), "sharing URL automatically fetches competition details and dates");
  // ---------- footer watermark ----------
  const wmLink = R.document.querySelector("footer.wm a");
  ok(!!wmLink && /Made by/.test(R.document.querySelector("footer.wm").textContent) && wmLink.textContent.trim() === "Bhvya Vaish" && wmLink.getAttribute("href") === "https://www.linkedin.com/in/bhvya-vaish", "footer renders Made by Bhvya Vaish watermark linking to LinkedIn");
  // ---------- cross-tab consistency & all-tab smoke ----------
  for (const tname of ["today", "comps", "goals", "notes", "ai", "you"]) {
    click(R, `[data-a="tab"][data-i="${tname}"]`);
    ok(ev(R, `tab === "${tname}"`) && $(R, "app").innerHTML.trim().length > 0, `tab "${tname}" renders without errors`);
  }
  // Competition link edit syncs linked milestone task.link on Today
  click(R, `[data-a="tab"][data-i="comps"]`);
  ev(R, `(() => {
    const c = S.comps[0] || newComp({ name: "TestCompLink" });
    addMs(c, "Submission", plus(0));
    c.ms[c.ms.length - 1].id = "ms_link_test";
    S.tasks.find(t => t.cid === c.id && t.date === plus(0) && /Submission/.test(t.t)).mid = "ms_link_test";
    save();
    openComp(c.id);
    return true;
  })()`);
  const linkInp = R.document.querySelector('[data-cf="link"]');
  if (linkInp) {
    linkInp.value = "https://updated-comp.example.com";
    linkInp.dispatchEvent(new R.Event("input", { bubbles: true }));
  }
  ok(ev(R, `S.tasks.some(t => t.mid === "ms_link_test" && t.link === "https://updated-comp.example.com")`), "competition link edit updates linked milestone task link on Today");
  ev(R, `cdClose()`);
  // Subtask add/delete updates Today subtask chip immediately
  click(R, `[data-a="tab"][data-i="today"]`);
  const subTid = ev(R, `(() => { const nt = newTask({ t: "Subtask parent", date: plus(0) }); save(); render(); return nt.id; })()`);
  ev(R, `A.te("${subTid}")`);
  const sbi = $(R, "sbi");
  if (sbi) sbi.value = "First step";
  click(R, `#sh [data-a="sadd"]`);
  ok($(R, "app").textContent.includes("0/1"), "A.sadd updates Today subtask chip count immediately");
  click(R, `#sh [data-a="sdel"]`);
  ok(!$(R, "app").textContent.includes("0/1"), "A.sdel removes Today subtask chip count immediately");
  ev(R, `close()`);
  // Note color change saves unsaved title/body before redraw
  click(R, `[data-a="tab"][data-i="notes"]`);
  ev(R, `A.nnew()`);
  const nti = $(R, "nti");
  const nbd = $(R, "nbd");
  if (nti && nbd) {
    nti.value = "Unsaved Note Title";
    nbd.value = "Unsaved note body text";
  }
  click(R, `[data-a="nclr"]`);
  ok(ev(R, `S.notes.some(n => n.title === "Unsaved Note Title" && n.body === "Unsaved note body text")`), "note color change preserves unsaved title and body");
  // A.rall on Today (without sheet open) moves today's undone tasks to tomorrow and re-renders Today
  click(R, `[data-a="tab"][data-i="today"]`);
  const rallTid = ev(R, `(() => { const nt = newTask({ t: "Move me tomorrow", date: plus(0) }); save(); render(); return nt.id; })()`);
  ok($(R, "app").textContent.includes("Move me tomorrow"), "task appears on Today before Move to tomorrow");
  ev(R, `A.rall()`);
  ok(ev(R, `getT("${rallTid}").date === plus(1)`) && !$(R, "app").textContent.includes("Move me tomorrow"), "Move to tomorrow on Today moves tasks and immediately re-renders Today");
  // Global search finds and opens note across tabs
  ev(R, `A.srch()`);
  const srInp = R.document.querySelector('#sh input');
  if (srInp) {
    srInp.value = "Unsaved Note Title";
    srInp.dispatchEvent(new R.Event("input", { bubbles: true }));
  }
  ok($(R, "sh").textContent.includes("Unsaved Note Title"), "global search finds note across tabs");
  click(R, `#sh [data-a="sr"]`);
  ok(ev(R, `!!cur && cur.title === "Unsaved Note Title" && $("nti") && $("nti").value === "Unsaved Note Title"`), "clicking global search result opens the target note");
  // ---------- misc ----------
  ok(ev(R, "typeof persistLocal")==="function" && ev(R, "typeof SKH.saved")==="function", "hooks exposed");
  console.log("app tests pass", pass, "fail", fail); console.log("errors:", errs.length ? errs.slice(0, 6).join("\n") : "none"); process.exit(fail || errs.length ? 1 : 0);
})();

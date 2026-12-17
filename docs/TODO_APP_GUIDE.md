# TODO â€” Application Guide & Ontology

> **Audience:** humans and AI agents who receive this file together with the TODO source (`public/app.js`, `public/extras.js`, `index.html`, `src/*`, `android/*`).
> **Purpose:** give a complete, accurate mental model of what TODO is, why it exists, every entity and how entities relate, every screen and control, the state space, the algorithms, and how to extend it safely. The backend is documented separately in `TODO_BACKEND.md`.
> **Source of truth:** where this file and the code disagree, the code wins; please fix this file.

---

## 1. Motive, goals and principles

### 1.1 What TODO is
TODO is a **personal assistant app (â€œPAâ€) for a student who competes**: hackathons, contests, olympiads, events. It combines, in one calm place:

1. a **competition tracker** with dates, milestones, submissions and results,
2. a **daily planner** (tasks, timeline, focus timer),
3. **goals and habits** with automatic, cadence-based reminders,
4. **notes** that link to everything else,
5. an **assistant** (rule-based, or Gemini-powered with the userâ€™s own key) that can create and change items after confirmation,
6. **accounts + cross-device sync, real phone reminders, and a home-screen widget** (Android).

### 1.2 The problem it solves
Competition information lives in scattered places (posters, WhatsApp, emails, websites), deadlines are missed, work starts too late, goals fade because nothing nudges the user, and habits (e.g. daily LeetCode) have no accountability. TODO turns scattered input into **dated, scheduled, reminded** items with minimal typing.

### 1.3 Goals (what â€œgoodâ€ looks like)
| # | Goal | How it is met |
|---|------|---------------|
| G1 | Never miss a date | Milestones become tasks + OS alarms at 3 days, 1 day and the day itself; clash warnings; start-by hints |
| G2 | Minimal typing | Natural-language quick add, paste-to-import, AI that reads links, templates |
| G3 | Keep long goals alive | Auto cadence nudges (1â€“6 days by duration), smart-nudge suggestions, weekly review |
| G4 | Build daily habits | Schedules, streaks, streak freeze, heatmaps, time-based reminders |
| G5 | One home screen glance | Android widget with tickable tasks/habits |
| G6 | Works anywhere, on every device | Local-first storage, offline-capable, Firestore sync per account |
| G7 | Costs nothing | Firebase Spark, local alarms, Gemini free tier with the userâ€™s own key, no server code |
| G8 | Feels personal, not generic | â€œField journalâ€ design: dotted paper, tickets, stamps, plants that grow with progress |

### 1.4 Non-goals (do not â€œimproveâ€ these away)
- No paid backend, no Cloud Functions, no proprietary lock-in, no ads, no analytics/tracking.
- The AI **never changes data without an explicit user confirmation**.
- The app must stay **usable offline and without an account** (guest mode).
- No automatic registration on third-party sites (captchas, payments, terms are the userâ€™s job). The assistant prepares and tracks; it does not submit forms.

### 1.5 Design principles
1. **Local-first**: every change is saved on the device immediately; sync and alarms are layered on top.
2. **Calm over clever**: few screens, big touch targets, gentle motion, honest empty states.
3. **Everything is dated or derived**: progress, dates, streaks, plant growth are computed from facts, not typed twice.
4. **Reversible**: single-level Undo toast after deletes/ticks/bulk actions.
5. **Explicit over magic**: AI proposes, user applies.

---

## 2. Platforms and shape

| Thing | Detail |
|---|---|
| Delivery | Single web app (classic scripts + one ES-module bundle) wrapped for Android with Capacitor 7; also runs in a browser/PWA-like page |
| Screens | 6 tabs: **Today Â· Dates Â· Goals Â· Notes Â· Ask Â· You**; overlays: bottom sheet, competition detail, note editor, toast, PIN lock, auth gate |
| Chrome | Top bar: brand + sync dot, Focus-timer button, Search button. Floating â€œ+â€ button on Today/Dates/Goals/Notes. Fixed bottom nav (6 buttons) |
| Storage | Local (`localStorage`) first, optional Firestore sync per account |
| Time | Local time zone, `YYYY-MM-DD` date strings and `HH:MM` 24-hour time strings everywhere (no timestamps for dates) |
| Language | English UI; Indian-English date formatting (`en-IN`) |

### 2.1 Visual language (keep consistent)
- **Palette:** paper `#E5E8CE` (page), muted forest sage `#789575` (leaf/green), ink `#1F2A22` (text/lines), cream card `#F5F2DD`, vermilion `#E0502F` (primary action/accent), mustard `#E9B93B` (highlights), coffee `#7A5236` / latte `#D9BC9A` (warm browns, shadows), mint `#C9DDB8`, leaf `#A9C48F`, moss `#3F5A3A`. Dark theme: paper `#141C17`, card `#1E2B23`, ink `#E5E8CE`.
- **Fonts:** Instrument Serif (headings, big numerals, italic accent words), Bricolage Grotesque (body), DM Mono (labels, times, chips).
- **Motifs:** dotted paper + grain, 1.5px ink outlines, hard offset â€œstickerâ€ shadows (coffee brown in light mode), competition **tickets** with punched notches and tear-off stubs, rubber-**stamp** status labels, taped **scrap notes** at slight angles, hand-drawn wobbly checkboxes that draw a vermilion tick, line-art plants (cactus, monstera, fern, branch) per tab, sun/moon that follows the hour.
- **Motion:** fade-up on tab change, bouncing ticks, strike-through draw, leaf-burst when everything is done or a streak hits a multiple of 7, bottom-sheet spring, typing dots. `prefers-reduced-motion` disables all animation.
- **Theme/size settings:** theme (auto/light/dark via `data-theme`), text size (0.92/1/1.12/1.25 via CSS `zoom` on `#app`), haptics toggle.

---

## 3. Ontology

### 3.1 Class diagram
```mermaid
classDiagram
  class Account { uid; email }
  class Settings { theme; fs; hap; rem; qh; qs; qe; pin; seen }
  class Task { id; t; date; time; dur; rep; link; notes; done; hist[]; sub[]; ord; mid?; cid? }
  class Subtask { id; t; done }
  class Competition { id; name; org; status; date(derived); link; fee; prize; eff; team[]; refl }
  class Milestone { id; type; date; done; snz? }
  class ChecklistItem { id; t; done }
  class Submission { id; ver; status; link; fb; score; at }
  class Goal { id; t; kind: long|short; start; due; prog; next; last; eff; sn[] }
  class GoalMilestone { id; t; done }
  class Habit { id; t; kind: daily; sched; time; hist[]; frz[]; sn[]; snz? }
  class Note { id; title; body; pin; tags[]; link; ver[]; upd }
  class ChatMessage { r: u|a; x; calls?; done? }
  class AiAction { name; args }
  Account "1" --> "*" Task
  Account "1" --> "*" Competition
  Account "1" --> "*" Goal
  Account "1" --> "*" Habit
  Account "1" --> "*" Note
  Task "1" o-- "*" Subtask
  Competition "1" o-- "*" Milestone
  Competition "1" o-- "*" ChecklistItem
  Competition "1" o-- "*" Submission
  Milestone "1" -- "0..1" Task : mid/cid
  Goal "1" o-- "*" GoalMilestone
  Note "*" --> "0..1" Competition : link c:id
  Note "*" --> "0..1" Goal : link g:id
  Note "*" --> "0..1" Task : link t:id
  ChatMessage "1" o-- "*" AiAction
  AiAction ..> Task : creates
  AiAction ..> Competition : creates
  AiAction ..> Goal : creates
  AiAction ..> Habit : creates
  AiAction ..> Note : creates
```
Note: **Habit is a Goal with `kind:"daily"`** (same array `S.goals`, same document collection). â€œLong termâ€ and â€œShort termâ€ are `kind:"long"` / `kind:"short"`.

### 3.2 Entity reference (field â†’ meaning)

**Task** (`S.tasks[]`)
| Field | Type | Meaning |
|---|---|---|
| `id` | string | unique id (`Date.now().toString(36)` + random) |
| `t` | string | title |
| `date` | `YYYY-MM-DD` | the day it belongs to (for repeating tasks: the start/anchor day) |
| `time` | `HH:MM` or `""` | optional start time; presence makes it a timed block and an alarm |
| `dur` | minutes | optional duration (0 = none; timeline/plan assume 30) |
| `rep` | `""`/`daily`/`weekdays`/`weekly` | repeat rule (`weekly` repeats on `dow(date)`) |
| `hist` | date[] | days completed (used only when `rep` is set) |
| `done` | bool | completed (used only for non-repeating tasks) |
| `sub` | Subtask[] | checklist inside the task |
| `ord` | number | manual order among untimed tasks (drag handle) |
| `link`, `notes` | string | optional |
| `mid`, `cid` | id | set when the task was **auto-created from a competition milestone** (milestone id, competition id) |
| `u` | ms timestamp | last-write time used by sync (bookkeeping) |

**Competition** (`S.comps[]`): `name, org, status âˆˆ ST, link, fee, prize` (free text; numbers are parsed for insights), `eff` (estimated hours), `team[]` (names), `ms[]`, `chk[]`, `subs[]`, `refl` (lessons learned). **`date` is derived**: the date of the earliest undone milestone (or the latest milestone date if all are done) â€” never edit it directly; use `syncC(c)` after changing milestones.
- **Milestone** `{id,typeâˆˆMT,date,done,snz?}`; `MT = Registration, Round, Submission, Result, Other`. Each milestone owns a linked **Task** (`task.mid === milestone.id`).
- **ChecklistItem** `{id,t,done}`; **Submission** `{id,ver,statusâˆˆDraft|Submitted|Accepted|Rejected,link,fb,score,at}`.

**Goal / Habit** (`S.goals[]`)
| Field | Applies to | Meaning |
|---|---|---|
| `kind` | all | `long`, `short` or `daily` (habit) |
| `start`, `due` | long/short | creation date and deadline; duration drives reminder cadence |
| `prog` | long/short | manual 0â€“100 progress; **ignored when `ms[]` is non-empty** (progress is then `done milestones / total`) |
| `next`, `last` | long/short | next nudge date; last â€œdid itâ€ date |
| `ms[]` | long/short | milestones `{id,t,done}` |
| `eff` | long/short | estimated hours (start-by hint) |
| `sn[]` | all | dates the user snoozed a nudge (3 in the last 7 days triggers a smart-nudge suggestion) |
| `sched` | habit | `{t:"daily"}` or `{t:"days", d:[0..6]}` or `{t:"weekly", n}` (n times per week); `d` uses JS weekday numbers, 0 = Sunday |
| `time` | habit | optional reminder time `HH:MM` |
| `hist[]` | habit | dates done |
| `frz[]` | habit | dates covered by a streak freeze |
| `snz` | habit | date the nudge was snoozed (hides it for that day) |

**Note** (`S.notes[]`): `title, body, pin, tags[], link, upd, ver[]`. `link` is `"c:<compId>"`, `"g:<goalId>"` or `"t:<taskId>"` or `""`. `ver[]` holds up to 15 snapshots `{at,t,b}` (device-local, not synced). Body supports checklist lines: `[ ] text` / `[x] text`.

**Settings** (`S.set`): `theme(auto|light|dark)`, `fs(0.92|1|1.12|1.25)`, `hap(0|1)`, `rem("HH:MM", default digest/nudge time, 09:00)`, `qh(0|1)` quiet hours on, `qs/qe` quiet start/end (22:00â€“07:00), `pin` (btoa of 4 digits, device-only), `seen` (onboarding done).

**Other root fields of `S`:** `stats{dateâ†’tasksDone}`, `focus{dateâ†’minutes}`, `chat[]` (local), `mu` (settings last-write ms, sync), `dg`/`nd` (dates the web digest / nudge notification last fired).

**ChatMessage** `{r:"u"|"a", x:text, act?:"plan", calls?:[{name,args}], done?:0|1|2}` â€” `done` 0 pending, 1 applied, 2 skipped.

### 3.3 Relations and invariants
1. **Competition â†’ Milestone â†’ Task**: adding a milestone creates a task titled `"<Competition>: <Type>"` dated on the milestone date; renaming the competition renames those tasks; changing a milestone date moves its task (and vice-versa); ticking either marks the other; deleting a milestone deletes its task; deleting a competition deletes all tasks with its `cid`.
2. `Competition.date` = `nextMs(c).date` (earliest undone milestone) â€” recomputed by `syncC`.
3. `Goal.progress = ms.length ? round(done/totalÂ·100) : prog`.
4. A goal is **complete** at progress 100: no nudges, plant blooms, shown â€œDoneâ€.
5. Habit **streak** = consecutive scheduled periods completed, ending today or yesterday; frozen days bridge but do not add (details Â§6.5).
6. **Notes link** is by prefix+id; a note shows on that competitionâ€™s detail page and on search by link name.
7. **Demo data** carries `demo:1` and is never synced; it is removed on first sign-in. User-created items never carry it.
8. Dates are strings; compare lexicographically. Never store `Date` objects.

### 3.4 Controlled vocabularies
- `ST` (competition status, pipeline order): Interested â†’ Registered â†’ In progress â†’ Submitted â†’ Result awaited â†’ Won / Lost. The ticket shows a 5-dot pipeline: dots filled up to the status index (Won/Lost fill all five).
- Status colors: Interested `#8A5E3C`, Registered `#4E6B4D`, In progress `#A87408`, Submitted `#2E7D77`, Result awaited `#D4461F`, Won `#3E7D3A`, Lost `#8F6A66`.
- `MT`: Registration, Round, Submission, Result, Other.
- Task repeat: none, daily, weekdays, weekly. Habit schedule keys: `daily`, `weekdays`, `custom`, `w2â€¦w5`.

### 3.5 Glossary
**Milestone** a dated step of a competition. **Nudge** a reminder asking the user to make progress on a goal/habit/milestone. **Cadence** how often a long/short goal nudges. **Streak freeze** forgiveness for one missed scheduled day. **Start-by** latest date to begin so effort fits before the deadline (assumes 2 h/day + 1 buffer day). **Clash** two or more undone deadlines on one future day. **Snapshot** the JSON copy of the data used for Undo or the widget. **Tombstone** a synced â€œthis item was deletedâ€ marker. **Demo data** sample items shown to new local users. **Guest mode** using the app without an account.

---

## 4. State space

### 4.1 Persistent state (what is saved)
`S` = `{tasks, comps, goals, notes, chat, stats, focus, set, mu, dg, nd}` saved as JSON under `localStorage["sk3"]` by `persistLocal()`. Every mutation path ends in `save()` which writes locally then notifies the sync/reminder hook (`SKH.saved`). Other device-local keys: `sk_uid`, `sk_mode`, `sk_known:<uid>`, `sk_ai`, `sk_cal_on`, `sk_cal_map` (see backend doc).

### 4.2 Session (UI) state â€” globals in `public/app.js`
| Variable | Meaning / values |
|---|---|
| `tab` | `today`, `comps`, `goals`, `notes`, `ai`, `you` |
| `flt` | competition status filter (`All` or a status) |
| `gf` | goal filter `All`, `Daily`, `Short`, `Long` |
| `vw` | Today view `list` / `tl` (timeline) |
| `cv` | Dates view `tickets` / `cal` |
| `cal` | `{m: month offset, sel: selected date}` |
| `dc` | id of the competition whose detail is open (or null) |
| `cur`, `nv` | note open in the editor, and `nv` = 0 edit / 1 view mode |
| `nf`, `ntag` | notes search text, active tag filter |
| `gopen` | map goalIdâ†’bool, which card `<details>` are open |
| `tcur` | task id open in the edit sheet |
| `lastTog` | id just toggled/added (drives one-shot â€œpopâ€ animation) |
| `UNDO` | JSON string snapshot for Undo |
| `PLAN` | proposed day plan from the assistant |
| `F` | focus timer `{len,left,end,run,tid,iv}` |
| `pk`, `unl` | PIN buffer, unlocked flag |
| `REC` | speech-recognition instance while dictating |

### 4.3 Overlay stack (z-order)
`#nav` (6) < `.fab` (5) < bottom sheet `#sh` (20) < competition detail `#cd .ed` (31) < note editor `#ed .ed` (32) < toast `#ts` (60) < auth gate `#au` (70) < PIN lock `#lk` (80).
- Bottom sheet states: **closed** â†’ `sheet()` â†’ **open (class `o`)** â†’ `close()` â†’ **closing (class `x`, 220 ms)** â†’ closed (then `render()`). Opening during closing cancels the close. `fill()` rewrites an open sheetâ€™s body without replaying the slide-in animation.
- Competition detail and note editor are separate full-screen overlays that can stack (a note can be opened from a competition).

### 4.4 State machines

**Competition status** â€” free transitions via the status select (any â†’ any); there is no enforced order. The pipeline dots and colors reflect the current value. Setting Won/Lost/Result awaited reveals â€œLessons learnedâ€.

**Task**
```
created â”€â”€tickâ”€â”€â–¶ done â”€â”€tickâ”€â”€â–¶ open        (non-repeating)
repeating: per-day membership of `hist` (done on that day) â€” toggling adds/removes today
overdue: date < today && !done  â‡’ shown on Today with â€œfrom <day>â€ chip (rolls over; date unchanged)
review: â€œTomorrowâ€ sets date = today+1
milestone task: tick/untick drives milestone.done and the competitionâ€™s next date
```
Visibility on a day D: non-repeating â†’ `date===D` (or `date<D && !done` when D is today); repeating â†’ `matches(task,D)`.

**Milestone**: open â‡„ done (via detail check, linked task tick, or nudge â€œMark doneâ€); open milestones with `days â‰¤ 2` and `snzâ‰ today` appear in the nudge popup.

**Goal (long/short)**
```
planted(next=nextDate) â”€â”€date reaches nextâ”€â”€â–¶ due-for-nudge â”€â”€â€œdid itâ€ / popup â€œDid itâ€â”€â”€â–¶ next=nextDate
                                               â””â”€â”€snoozeâ”€â”€â–¶ next=tomorrow, sn.push(today)
progress 100 â”€â”€â–¶ completed (no nudges) ;  due < today && <100 â”€â”€â–¶ overdue (nudged daily by OS plan for 3 days)
```
**Habit (daily kind)**
```
scheduled today â”€â”€(no time or nowâ‰¥time) & not done & not snoozedâ”€â”€â–¶ pending nudge
pending â”€â”€tickâ”€â”€â–¶ done today (hist+today; streak recomputed)     pending â”€â”€snoozeâ”€â”€â–¶ hidden for today
miss â†’ (if allowed) use streak freeze for yesterday â†’ frz+yesterday
```
**Notes editor**: closed â†’ open(edit) â‡„ open(view). Autosave 500 ms after the last input and on close; history snapshot only if content changed and the previous snapshot is older than 2 min (plus one initial snapshot when first opened).

**Auth/sync** (backend detail in the other file): `no-account(guest)` / `signed-out(gate)` â†’ `signed-in(syncing â†’ synced | offline | error)`.

**Focus timer**: idle â†’ running (end = now+left) â‡„ paused (left stored) â†’ finished (logs minutes to `S.focus[today]`, toast, vibrate, notification).

**Lock**: if `set.pin` is set, launch shows keypad; correct PIN â†’ unlocked (session only); wrong â†’ shake + reset.

### 4.5 Time-driven behaviour
| When | What happens |
|---|---|
| App launch | load data â†’ apply theme/zoom â†’ render â†’ PIN lock (if any) â†’ else onboarding (first run) or nudge popup (if anything due) |
| Every minute (web only) | browser-notification digest/nudge if permitted (disabled on native: OS alarms do it) |
| 18:00+ | Today shows â€œEvening reviewâ€ banner while non-repeating tasks remain |
| Digest time (`set.rem`) | digest notification once a day (quiet hours respected) |
| Midnight | views recompute from `td()`; the widget uses its 3-day snapshot until the app next opens |
| Save (native) | 1.5 s debounce â†’ reminders rescheduled + widget snapshot refreshed |

---

## 5. Screen-by-screen walkthrough

### 5.0 First launch (what a new user sees)
1. If accounts are configured: **auth gate** â€” *Sign in / Create account / Forgot password / Continue without account*. (Guests keep local demo data; new accounts start empty.)
2. **Onboarding sheet** (4 slides: welcome, plan your day, grow goals, never miss a date) â€” Skip or Next.
3. **Nudge popup** if anything is due (sample goals are due on first run).
4. Land on **Today**.

### 5.1 Today
Top-to-bottom:
1. **Masthead**: huge date numeral, month/weekday, sun/moon (night 20:00â€“06:00, vermilion sun from 17:00, mustard sun otherwise), a **plant branch that grows** with todayâ€™s completion (2 leaves â†’ +up to 4, plus a vermilion flower at 100%).
2. **Greeting** + subtext; counts â€œx of y doneâ€ (tasks **and** habits due today) and â€œn dates this weekâ€; progress bar.
3. **Next up** note: first undone task by time.
4. **Week strip**: 7 days from today; a dot marks days with undone milestones (status color).
5. Banners (only when relevant): **Nudge** (n items need attention â†’ opens popup), **Time to start** (start-by reached), **Evening review** (after 18:00).
6. **Coming up**: up to 4 milestones in the next 7 days with stamp, countdown chip, â€œclashâ€ chip. Tap opens the competition.
7. **Daily habits**: habits scheduled today (tick circle, streak chip, schedule chip).
8. **Todayâ€™s tasks** with a **List / Timeline** toggle.
   - *List row*: time Â· tick Â· title Â· chips (duration, â†» repeat, â€œfrom <day>â€ if overdue, subtasks n/m, link) Â· drag handle (â‹®â‹®, untimed non-repeating only) Â· âœ• delete. Tap the title to edit.
   - *Timeline*: hour grid 06:00â€“22:00 (expands), blocks sized by duration (min 30), overlapping blocks share columns, red â€œnowâ€ line, unscheduled tasks listed below.
9. **+** â†’ *New task* sheet.
- **New task sheet:** one input in natural language with live preview chips (see Â§6.1). Examples: `gym every weekday 6am for 45 min`, `report by friday 5pm`, `call mom tomorrow 7:30pm`, `submit form on 25 dec`.
- **Edit task sheet:** title, date, time, duration, repeat, link, notes, subtasks (add/tick/remove), â€œFocus on thisâ€.
- **Evening review sheet:** each open task â†’ *Tomorrow* or *Done*; *All to tomorrow*; lists habits not yet done.
- **Focus timer** (top-bar timer icon): 15/25/45 min ring, optional task, Start/Pause/Reset, minutes logged per day.

### 5.2 Dates (competitions)
- Header, optional **clash banner** (â€œn days with clashing deadlinesâ€), view toggle **Tickets | Calendar**, **+ import text**.
- **Tickets**: status filter chips; each ticket shows status stamp, name, organizer Â· next open milestone, 5-dot pipeline, chips (*start-by*, *clash*), status select, link, remove, and a **tear-off stub** with days left. Tap the title â†’ **Competition detail**.
- **Calendar**: month grid, dots per item (milestones colored by status, goal deadlines green), red ring = clash, tap a day to list its items.
- **New competition sheet**: name, organizer, key deadline (creates a *Submission* milestone), link, effort hours.
- **Import text sheet**: paste poster/post/email text; the app finds title, link, dates (see Â§6.8) and creates a competition with milestones, then opens it for review.
- **Competition detail** (full screen, autosaves):
  | Section | Controls |
  |---|---|
  | Header | back, â€œCalendar fileâ€ (.ics text), name |
  | Basics | organizer, status, link, fee, prize, team members (comma list) |
  | Milestones | per row: tick, type, date, âœ•; add row (type + date). Each becomes a task + reminders |
  | Plan | effort hours â†’ â€œstart byâ€ suggestion |
  | Checklist | items to prepare (ID proof, videoâ€¦), tick/remove |
  | Submissions | list (version Â· status Â· date Â· score Â· link Â· feedback); form to log a new one |
  | Notes | linked notes; â€œ+ New linked noteâ€ |
  | Lessons learned | appears for Won/Lost/Result awaited |
  | Delete competition | (with Undo) |

### 5.3 Goals
- Header counts, notification bar (web), **weekly review** chip, filter chips **All Â· Habits Â· Short term Â· Long term**.
- **Long/short goal card:** stamp, title, due date Â· days left Â· start-by, a **plant** that grows with progress, progress bar, either a **slider** (no milestones) or â€œx/y milestonesâ€, smart-nudge suggestion (after 3 snoozes in 7 days), cadence line (â€œEvery N days Â· next â€¦â€), **did it today** chip, and a **details** drawer: milestones (add/tick/remove), deadline, effort hours, remove.
- **Habit card:** stamp, schedule text (Every day / Weekdays / Mon Wed Fri / nÃ— a week), streak, big tick, **7-day dots**, smart-nudge suggestion, **details** drawer: 12-week heatmap, schedule select (+ custom weekday chips), reminder time, **streak freeze** button (when allowed), remove.
- **+ New goal sheet:** type (Long / Short / Daily habit). Long/short: name, deadline (quick chips 3 d, 1 w, 1 m, 3 m, 6 m), effort, live cadence preview. Habit: name, schedule, reminder time.
- **Nudge popup** (â€œTime to tend your gardenâ€): lists due goals, habits and milestones with *Did it / Snooze* or *Mark done / Snooze*, and smart suggestions. Opens automatically on launch if anything is due, or from the Today banner.
- **Weekly review sheet:** tasks done, focus minutes, dates ahead, habit completion bars, goal progress, one tailored suggestion.

### 5.4 Notes
- Header, search box (title, body, tags, linked item name), tag chips, **scrap cards** (tilted, tinted, â€œpinnedâ€ label, tag chips, link chip).
- **+** â†’ template picker: Blank, Brainstorm, Post-mortem, Meeting notes, Checklist.
- **Editor** (full screen): back (autosaves) Â· saved indicator Â· Pin Â· History Â· Delete; title; tags (comma list); link selector (competition / goal / habit / task); toolbar **+ Checklist**, **View/Edit**, **Voice** (dictation if the browser supports it); ruled textarea. In **View** mode checklist lines are tappable. Pressing Enter on a checklist line continues the list; Enter on an empty one ends it.
- **History sheet:** snapshots newest first with *restore* (restoring first snapshots the current text).

### 5.5 Ask (assistant)
- Chat with suggestion chips (*Plan my day, Whatâ€™s due this week?, When should I start?, Review my week, Check my streaks*).
- **Rule-based mode (no key):** understands plan, digest/summary, start dates, habits/streaks, weekly review, due/week lists, pasted links/dates (import), and otherwise tries natural-language task creation. *Plan my day* returns a schedule plus an **Apply to Today** button.
- **AI mode (Gemini key set):** free-text understanding, reads pasted links, proposes actions in a **confirmation card** (Apply / Skip); nothing changes until Apply. See backend doc Â§AI.

### 5.6 You (insights, settings, account)
Order: **Account** (sign in/out, sync status) â†’ **Reminders** (permission, exact alarms, test, phone-calendar toggle; web shows an explanation) â†’ **AI assistant** (key, model, test) â†’ **Insights** (tracked / submitted / win rate, fees spent / prizes won / net, 7-day tasks chart, focus minutes, habit heatmaps, weekly review) â†’ **Settings** (theme, text size, haptics, digest time, notifications, quiet hours, PIN) â†’ **Backup & calendar** (backup JSON text, restore, .ics text) â†’ replay tour / erase everything â†’ **Home-screen widget preview**.

### 5.7 Global features
- **Search** (top bar): tasks, competitions, goals/habits, notes; tap a result to open it.
- **Undo toast**: appears after tick, delete, remove, bulk move, restore, wipe; restores the previous full snapshot for 5 s (single level, replaces *all* changes since the snapshot).
- **Quiet hours**: nudges and digest are skipped inside the window; explicitly timed tasks and habits with a set time still fire.
- **PIN lock**, **onboarding replay**, **backup/restore**, **erase everything** (also erases cloud data if signed in).
- **Sync dot** next to the brand: green synced, mustard pulsing syncing, grey offline, red error.

### 5.8 â€œI want toâ€¦â€ navigation guide
| I want toâ€¦ | Go to | Do |
|---|---|---|
| Add a quick to-do with a time | Today â†’ **+** | Type naturally: `call mentor tomorrow 5pm` |
| Make something repeat | Today â†’ **+** | Add `every day` / `every weekday` / `every monday` |
| See my day as time blocks | Today | Tap **Timeline** |
| Break a task into steps | Today â†’ tap task | Add subtasks |
| Reorder untimed tasks | Today | Drag â‹®â‹® |
| Work without distractions | Top bar timer icon | Pick length â†’ Start |
| Track a new competition | Dates â†’ **+** (or **+ import text**) | Name + deadline, or paste the poster text |
| Add all its dates | Dates â†’ tap competition | Milestones â†’ add rows |
| Log what I submitted | Competition detail â†’ Submissions | Fill the form â†’ Log |
| See if dates clash | Dates | Banner / calendar red rings |
| Know when to start | Competition detail â†’ Plan | Enter effort hours |
| Keep a long goal alive | Goals â†’ **+** â†’ Long term | Set deadline; nudges are automatic |
| Build a daily habit (LeetCode) | Goals â†’ **+** â†’ Daily habit | Pick schedule + reminder time |
| Save a streak after a miss | Goals â†’ habit â†’ History & schedule | **use streak freeze** |
| Write a checklist note | Notes â†’ **+** â†’ Checklist | Tick in View mode |
| Link a note to a competition | Note editor | Choose in the link selector |
| Let AI do it for me | Ask (after adding a key in You) | Say it; review the card; **Apply** |
| Put tasks on my home screen | Phone home â†’ Widgets â†’ TODO | Tap circles to tick |
| Sync another device | You â†’ Account | Sign in with the same email |
| Back up my data | You â†’ Backup | Backup (copy) |
| Change theme/text size | You â†’ Settings | Select |
| Stop night notifications | You â†’ Settings | Quiet hours |

---

## 6. Algorithms and business rules

### 6.1 Natural-language quick add (`nlParse`)
Order of extraction (each match is removed from the text; the remainder becomes the title, capitalised):
1. **Link**: `http(s)://â€¦` or `domain.(com|in|org|io|app|dev|net|ai)â€¦`.
2. **Duration**: `for 45 min`, `for 2h`, `for 1.5 hours`.
3. **Time**: `6am`, `5:30 pm`, `at 14:30`.
4. **Repeat**: `every day|weekday(s)|week|<weekday>`, `daily`, `weekdays` (`every monday` â‡’ weekly repeat anchored to the next Monday, including today).
5. **Date** (first match wins): `tomorrow|tmrw`, `today|tonight`, `in N days`, `next week`, `[next|this|on|by] <weekday>` (strictly the next occurrence), explicit dates (`25 dec`, `Dec 25, 2026`, `12/12/2026`, `2026-12-25`); a date already past by more than 20 days rolls to next year when no year is given.
6. Leading `remind me to / add / task:` and trailing `by/on/at/forâ€¦` are trimmed. Default date = today.

### 6.2 Reminder cadence for long/short goals (`cadN`)
| Total span (startâ†’due) | Nudge every |
|---|---|
| â‰¤ 7 days | 1 day |
| â‰¤ 14 days | 2 days |
| â‰¤ 31 days | 3 days |
| â‰¤ 90 days | 5 days |
| longer | 6 days |

`nextDate(goal)`: overdue â†’ tomorrow; if the cadence is â‰¥ days remaining â†’ the due date; else today + cadence. â€œDid it todayâ€ and the popup *Did it* set `last=today`, `next=nextDate`. *Snooze* sets `next=tomorrow` and records the day in `sn`.

### 6.3 Nudge eligibility
Goal: progress < 100 and `next â‰¤ today`. Habit: scheduled today, not done, not snoozed today, and (no `time` or current time â‰¥ `time`). Milestone: undone, `days(date) â‰¤ 2`, not snoozed today. **Smart nudge**: â‰¥ 3 snoozes in the last 7 days â‡’ habit suggestion â€œMove reminder to 8 PMâ€, goal suggestion â€œAdd milestonesâ€.

### 6.4 Start-by
`need = ceil(effortHours / 2) + 1` days before the deadline; â€œStart todayâ€ when that date â‰¤ today. Shown on tickets, goal cards, Today â€œTime to startâ€, competition detail, assistant answers. Not shown once a competition is Submitted/Result awaited/Won/Lost.

### 6.5 Habit schedules, streaks, freeze, heatmap
- **Scheduled today**: `daily` always; `days` if todayâ€™s weekday âˆˆ `d`; `weekly n` while this weekâ€™s completions < n (or already done today).
- **Streak** (daily/days): walk backwards from today (from yesterday if today isnâ€™t done): a done day +1; a frozen day continues without +1; an unscheduled day is skipped; the first scheduled day that is neither done nor frozen stops the walk. **Weekly**: count consecutive weeks (Monday-based) with â‰¥ n completions, counting the current week only if already met.
- **Freeze**: only for **yesterday**, only for daily/days habits, only if yesterday was scheduled, not done/frozen, the habit has some history, and no freeze was used in the last 7 days.
- **Heatmap**: last 84 days, Monday-first columns; done (green), frozen (yellow), missed scheduled past day since `start` (red), otherwise outlined.

### 6.6 Clash detection
All undone milestone dates plus non-complete goal deadlines are grouped by date; any future date with â‰¥ 2 entries is a clash (banner, ticket chip, Today â€œComing upâ€ chip, calendar ring).

### 6.7 â€œPlan my dayâ€ (`planDay`)
Take todayâ€™s open tasks. Timed tasks are fixed busy intervals (`time` to `time+dur`, default 30 min). Untimed tasks (by manual order) get the earliest free slot starting from `max(09:00, next half-hour)`, advancing past conflicts, never ending after 22:00; tasks that donâ€™t fit stay unscheduled. *Apply to Today* writes `time` and `dur`.

### 6.8 Import from text (`importText`)
Title = first line with > 3 characters after removing URLs/markdown; link = first URL; organizer = its host. For each line, every date found (formats as in Â§6.1; only dates â‰¥ today) becomes a milestone, typed by keywords in that line: *regist/enrol/apply* â†’ Registration; *submi/deadline/due/last date* â†’ Submission; *result/announc/winner* â†’ Result; *final/round/shortlist/interview/demo/present* â†’ Round; else Other. Max 8. If no date is found a placeholder Submission is added 14 days out. Status = Interested.

### 6.9 Insights math
Win rate = Won / (Won + Lost). Fees = sum of numeric `fee` for competitions whose status â‰  Interested. Prizes = numeric `prize` for Won. Numbers are parsed by stripping non-digits. â€œTasks doneâ€ chart = `S.stats[date]`; focus total = sum of `S.focus` over 7 days.

### 6.10 Undo
`snap()` stores `JSON.stringify(S)` immediately before a destructive/bulk action; `A.undo` restores it, re-normalises (`ens`), saves and re-renders. Because restoration is whole-state, edits made in the 5-second window are also reverted.

### 6.11 Backup / ICS
Backup = JSON of `S` with the PIN blanked (copied as text; downloads are blocked in the hosted preview). `.ics` = all-day events for milestones and long/short deadlines with a 1-day-before alarm, produced as copyable text.

---

## 7. Code map and conventions

### 7.1 Files
| Path | Role |
|---|---|
| `index.html` | markup shell + all CSS (design tokens, components, animations) |
| `public/app.js` | **UI + data model + local logic** (classic script, globals). Rendering is string-concatenated HTML written into `#app`/sheets |
| `public/extras.js` | reminder planner, widget snapshot/toggle applier, AI tool layer (classic script, globals) |
| `src/main.js` | module entry: auth gate, sync lifecycle, AI glue, panels in *You*, wiring `window.SKH` |
| `src/sync.js` | sync engine (pure logic, tested with a fake cloud) |
| `src/firebase.js` / `firebase-config.js` | Firebase Auth + Firestore adapter / user config |
| `src/ai.js` | Gemini REST client |
| `src/native.js` | Capacitor bridge: notifications, widget bridge, optional calendar |
| `android/â€¦` | Capacitor project + native widget (Java) |
| `tests/*` | 79 automated checks (`npm test`) |
| `firestore.rules`, `firebase.json` | security rules, hosting config |

### 7.2 Conventions an agent must respect
- **Global state & functions**: `app.js`/`extras.js` are classic scripts sharing globals (`S`, `render`, `save`, â€¦). `src/main.js` reaches them through `window`.
- **Event delegation**: UI is plain HTML strings with `data-a` (action) and `data-i` (argument). Add behaviour by adding `A.<name>=function(i,btn,event){â€¦}` and a `data-a` in markup. Typing/selects use `data-tf` (task field), `data-cf` (competition field), `data-gfld` (goal field), `data-sf` (setting), `data-ai`, `data-ent` (Enter clicks the sibling button).
- **Mutation pattern**: mutate `S` â†’ `save()` â†’ `render()`. Destructive actions call `snap()` first and `toast(msg,1)`.
- **Dates/time**: use `td()`, `plus(n[,base])`, `days(date)`, `fdate/fday`; never `Date` arithmetic on stored values.
- **Escaping**: every user string goes through `esc()` before entering HTML.
- **New fields**: add a default in the constructor (`newTask/newGoal/newComp/mkNote`) **and** normalise in `ens()` so old data upgrades; sync picks the field up automatically (the whole object is synced) unless it is listed as device-only in `src/sync.js`.
- **Derived data stays derived** (competition `date`, goal progress, streaks, plant growth).
- **Hooks**: `save()` calls `SKH.saved()` (sync + reminders). `topBar()`, `vYou()`, `vChat()`, `sendChat()`, `notify()` consult `SKH` when present.
- **Tests**: run `npm test` before shipping; extend `tests/app.test.mjs` for UI-level behaviour and `tests/sync.test.mjs` for sync rules.

### 7.3 Recipes
- **Add a new entity type** (e.g. â€œContactsâ€): add array to `seed/ens/load`, constructor, view + actions, include its name in `COLS`/`SKIP` in `src/sync.js`, add Firestore rule collection name in `firestore.rules`, add tests.
- **Add an AI tool**: declare in `AI_TOOLS`, validate in `aiNorm`, describe in `aiDescribe`, execute in `aiExec` (extras.js); no other change needed.
- **Add a reminder type**: extend `planReminders` (return `{key,title,body,at}`), choose soft (quiet-hours-respecting) or hard timing, add a test with a fixed `nowMs`.
- **Add a setting**: default in `ens()`, UI in `vYou()` with `data-sf`; add to `SYNC_SET_KEYS` only if it should follow the account.

---

## 8. Implemented enhancements & remaining backlog
**Now implemented:** Firebase Google Sign-In (`GoogleAuthProvider`), Shared Team Competitions & Invites (both Firestore and SQLite/SSE), PWA (`manifest.webmanifest`, `sw.js`, PNG icons), Node.js + SQLite self-hosted backend (`server/`), Vercel deployment (`vercel.json`, `api/extract-url.js`), lazy-loaded Firebase bundle splitting, dark-mode banner contrast fixes, URL XSS sanitization (`safeUrl`), and GitHub Actions CI.
**Remaining limitations & ideas:** single-level Undo; last-writer-wins sync (no field-level merge); PIN is obfuscation, not encryption; notesâ€™ version history is device-only; widget shows a 3-day snapshot and applies ticks when the app next opens; Apple sign-in; recurring-task exceptions; real calendar two-way sync; localisation (Hindi); tablet two-column layout; native Android Gradle E2E verification.
**Guardrails when improving:** keep it free-tier friendly, local-first, confirm-before-AI, keep the visual language in Â§2.1, and keep every new string escaped.

---
## Appendix A: action registry (`A.<name>`, triggered by `data-a="<name>"`)

Every tap is delegated through one click listener that reads `data-a` (action) and `data-i` (argument) from the nearest ancestor. Handlers are properties of the global object `A`.

### Navigation / system

| Action | Effect |
|---|---|
| `tab` | Switch bottom-nav tab |
| `close` | Close the bottom sheet |
| `undo` | Restore the pre-action snapshot (toast Undo button) |
| `nop` | No-op (lets inner links navigate without opening the parent row) |
| `srch` | Open global search sheet |
| `sr` | Open a search result (task sheet / competition / goal / note) |
| `tour` | Replay onboarding |
| `obn` | Onboarding: next slide |
| `obs` | Onboarding: skip/finish (sets set.seen) |

### Tasks, review, focus

| Action | Effect |
|---|---|
| `nt` | Open New-task sheet (natural language) |
| `st` | Create task(s) from the natural-language text |
| `te` | Open task editor sheet |
| `tog` | Toggle a task done/undone (handles repeating, milestone-linked) |
| `dt` | Delete a task (with Undo) |
| `vw` | Switch Today between List and Timeline |
| `sadd` | Add subtask |
| `stog` | Toggle subtask |
| `sdel` | Delete subtask |
| `rev` | Open Evening review |
| `rmv` | Move one task to tomorrow |
| `rdn` | Mark task done from review |
| `rall` | Move all open tasks to tomorrow |
| `plan` | Apply the assistant's proposed day plan (sets time/duration) |
| `focus` | Open focus timer |
| `ffocus` | Open focus timer for a specific task |
| `fgo` | Start/pause focus timer |
| `flen` | Choose 15/25/45 min |
| `frst` | Reset focus timer |

### Goals, habits, nudges

| Action | Effect |
|---|---|
| `gf` | Filter goals (All/Daily=Habits/Short/Long) |
| `ng` | Open New-goal sheet |
| `hz` | Quick deadline chip (3d/1w/1m/3m/6m) |
| `sg2` | Save new goal or habit |
| `gdid` | 'Did it today' for a goal: reschedules next nudge |
| `gdel` | Remove goal/habit (with Undo) |
| `gma` | Add goal milestone |
| `gmt` | Toggle goal milestone (progress is derived) |
| `gmd` | Delete goal milestone |
| `gtick` | Toggle habit done today (updates streak) |
| `gday` | Toggle a weekday on a custom habit schedule |
| `gfrz` | Use streak freeze for yesterday |
| `pop` | Open nudge popup |
| `gpd` | Nudge popup: did it |
| `gsn` | Nudge popup: snooze (counts toward smart-nudge) |
| `gmove` | Smart nudge: move habit reminder to 20:00 |
| `gbreak` | Smart nudge: open goal to add milestones |
| `mdone` | Nudge popup: mark competition milestone done |
| `msn` | Nudge popup: snooze milestone for today |
| `gopen` | Go to Goals tab |
| `gnotif` | Request browser notification permission |
| `wr` | Open weekly review |

### Competitions

| Action | Effect |
|---|---|
| `flt` | Filter competitions by status |
| `cvv` | Dates view: Tickets/Calendar |
| `cprev` | Calendar previous month |
| `cnext` | Calendar next month |
| `cday` | Select a calendar day |
| `co` | Open competition detail overlay |
| `cclose` | Close competition detail |
| `dc` | Remove competition from ticket list (with Undo) |
| `cdel` | Delete competition from detail (with Undo) |
| `nc` | Open New-competition sheet |
| `sc` | Save new competition (creates a Submission milestone) |
| `cma` | Add milestone (creates linked task) |
| `cmt` | Toggle milestone done (syncs linked task and next date) |
| `cmd` | Delete milestone and its task |
| `cka` | Add checklist item |
| `ckt` | Toggle checklist item |
| `ckd` | Delete checklist item |
| `sbm` | Log a submission |
| `sbd` | Delete a submission |
| `cics` | Show .ics text for one competition |
| `imp` | Open Import-from-text sheet |
| `impgo` | Parse pasted text into a competition with milestones |

### Notes

| Action | Effect |
|---|---|
| `nn` | Open note template picker |
| `ntp` | Create note from template |
| `nnew` | Create a note linked to a competition |
| `nopen` | Open note (from competition detail) |
| `on` | Open note (from list) |
| `ntag` | Filter notes by tag |
| `nclose` | Close editor (flushes save) |
| `ndel` | Delete note (with Undo) |
| `npin` | Pin/unpin |
| `nview` | Toggle Edit/View mode |
| `ncl` | Insert checklist marker at line start |
| `nck` | Tick a checklist line in View mode |
| `nmic` | Start/stop voice dictation (Web Speech API, if available) |
| `nhist` | Open version history |
| `nrest` | Restore a version |

### Assistant

| Action | Effect |
|---|---|
| `send` | Send chat message |
| `sg` | Send a suggestion chip as message |

### Settings, lock, backup

| Action | Effect |
|---|---|
| `pinset` | Open set-PIN sheet |
| `pinsave` | Save PIN (btoa-encoded, device only) |
| `pinoff` | Remove PIN |
| `pk` | Lock screen keypad digit |
| `pdel` | Lock screen backspace |
| `xbk` | Backup JSON text sheet |
| `xrs` | Restore sheet |
| `xrest` | Apply backup (replaces data, keeps PIN) |
| `xics` | Calendar text for all competitions and goals |
| `xcopy` | Copy text from export sheet |
| `wipe` | Erase-everything confirm |
| `wipeok` | Erase everything (with Undo; syncs deletions) |

### Accounts, sync, AI, reminders (src/main.js)

| Action | Effect |
|---|---|
| `aumode` | Auth gate: switch Sign in/Create account |
| `aushow` | Show auth gate |
| `auguest` | Continue without account |
| `ausub` | Submit sign-in/sign-up |
| `aureset` | Send password reset email |
| `signout` | Sign-out confirm |
| `signoutok` | Sign out: settle writes, forget sync state, wipe local data |
| `syncnow` | Flush pending sync writes |
| `aiok` | Apply the AI's proposed actions |
| `aino` | Skip the AI's proposed actions |
| `aitest` | Test Gemini key |
| `remperm` | Request OS notification permission |
| `remexact` | Open exact-alarm setting |
| `remtest` | Schedule a test notification in 10 s |
| `calsync` | Toggle phone-calendar sync |


## Appendix B: function index (generated from source)

### public/app.js (UI, data model, local logic)

- **(top)**: `lf`, `branch`, `fern`, `monstera`, `cactus`, `sky`, `pot`, `hd`, `sec`, `ic`, `uid`, `ds`, `td`, `dt`, `plus`, `days`, `dow`, `esc`, `fdate`, `fday`, `nowHM`, `mins`, `hm`, `weekStart`, `greet`, `hap`, `persistLocal`, `save`, `toast`, `snap`, `getC`, `getG`, `getT`, `getN`, `mkMsTask`, `syncC`, `addMs`, `msTask`, `setMs`, `delMs`, `moveMs`, `renameTasks`, `newComp`, `newGoal`, `newTask`, `seed`, `ens`, `load`, `applySet`, `copyText`, `fbCopy`, `burst`, `sheet`, `fill`, `close`, `sheetOpen`
- **natural language**: `nextDow`, `mkDate`, `yfix`, `findDates`, `nlParse`, `nlChips`
- **tasks**: `matches`, `isDone`, `todayTasks`, `sortT`, `tickTask`, `subsHtml`, `trow`, `tlHtml`, `upcoming`, `week`, `startBy`, `sbTxt`, `startNow`, `vToday`, `cd`, `revList`, `revHtml`, `teHtml`
- **goals & habits**: `isHab`, `wkCount`, `schedDue`, `schedAny`, `schedText`, `schKey`, `applySched`, `streak`, `progOf`, `cadN`, `cad`, `nextDate`, `hpend`, `dueG`, `dueM`, `nagged`, `sugg`, `heat`, `canFreeze`, `msRows`, `hcard`, `gcard`, `notifBar`, `vGoals`, `popG`, `popM`, `popHtml`, `popup`, `wrHtml`
- **competitions**: `clashMap`, `clashes`, `nextMs`, `ticket`, `vCal`, `vComps`, `compHtml`, `drawComp`, `openComp`, `cdClose`
- **notes**: `linkName`, `allTags`, `noteList`, `vNotes`, `linkOpts`, `noteView`, `openNote`, `drawNote`, `noteSave`, `noteSched`, `edClose`, `nmic`
- **plan, import, assistant**: `planDay`, `importText`, `chatPush`, `reply`, `vChat`
- **focus, export, search, lock, tour**: `fRem`, `fUpd`, `focusHtml`, `ics`, `icsFor`, `xSheet`, `searchHtml`, `obHtml`, `lockHtml`, `lock`, `nTry`, `inQuiet`, `digest`, `notify`, `afterOpen`
- **you: insights & settings**: `num`, `wid`, `vYou`
- **app shell & actions**: `topBar`, `render`, `allDone`, `sendChat`, `pair`, `gprev`, `mkNote`, `dragEnd`

### public/extras.js (planner, widget snapshot, AI tool layer)

- **(top)**: `tod`, `atTime`, `planReminders`, `widgetSnapshot`, `applyWidgetToggle`
- **AI tool layer**: `okDate`, `okTime`, `words`, `findByText`, `aiNorm`, `aiDescribe`, `aiExec`, `aiContext`

### ES modules

- `src/sync.js`: `sortKeys`, `hash`, `clean`, `metaOf`, `maxMerge`, `createSync`
- `src/firebase.js`: `authMessage`
- `src/ai.js`: `sys`, `call`, `parseResponse`, `askGemini`, `extractFromUrl`, `testKey`
- `src/native.js`: `idFor`, `refreshRem`, `requestPerm`, `openExact`, `testNotification`, `reschedule`, `scheduleSoon`, `setCalEnabled`, `wantedEvents`, `calendarSync`, `takeWidgetPending`, `initNative`
- `src/main.js`: `makeSync`, `wipeLocal`, `begin`, `onUser`, `statusText`, `chrome`, `gateHtml`, `drawGate`, `showGate`, `hideGate`, `ai`, `cards`, `accountHtml`, `remHtml`, `aiHtml`

### Android (Java)

- `MainActivity.java`: `onCreate`
- `TodayWidgetProvider.java`: `onUpdate`, `onReceive`, `refreshAll`, `update`
- `TodayWidgetService.java`: `onGetViewFactory`, `onCreate`, `onDataSetChanged`, `onDestroy`, `getCount`, `getViewAt`, `getLoadingView`, `getViewTypeCount`, `getItemId`, `hasStableIds`
- `WidgetBridgePlugin.java`: `setSnapshot`, `takePending`
- `WidgetStore.java`: `WidgetStore`, `today`, `prefs`, `saveSnapshot`, `snapshot`, `itemsForToday`, `counts`, `toggle`, `takePending`


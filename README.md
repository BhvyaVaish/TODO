# TODO

> A calm, offline-first personal planner, B.Tech opportunity finder, and competition tracker — built like a botanical field journal and synced seamlessly across **Web**, **PWA**, and **Android**.

[![Web](https://img.shields.io/badge/Web-todo--planned.vercel.app-4E6B4D?style=flat-square)](https://todo-planned.vercel.app)
[![PWA](https://img.shields.io/badge/PWA-Offline_Ready-789575?style=flat-square)](public/manifest.webmanifest)
[![Android](https://img.shields.io/badge/Android-TODO.apk_v1.0.17-3E7D3A?style=flat-square&logo=android)](https://github.com/BhvyaVaish/TODO/releases/latest/download/TODO.apk)
[![CI](https://img.shields.io/badge/CI-GitHub_Actions-1F2A22?style=flat-square&logo=github)](.github/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-E0502F?style=flat-square)](LICENSE)

---

## Objective

Students — especially B.Tech and engineering students — juggle scattered hackathon deadlines, coding contests, technical internships, quizzes, meetups, coursework, daily habits, and team submissions across dozens of sites and apps.

**TODO brings everything into one fast, unified, offline-first workspace** so you can:
- **Discover** real, technical opportunities (hackathons, internships, quizzes, competitions, meetups, conclaves, workshops) without wading through irrelevant listings.
- **Schedule smartly** without clashes — separating genuinely incompatible live events from milestones that can logically share a day (such as a registration deadline and an event or submission).
- **Stay on track effortlessly** with ringing alarms, silent timed reminders, calendar sync, voice/image/doodle notes, focus timers, and a compact home-screen widget.
- **Stay synced everywhere** across the live Web App, installable PWA, and Android APK using one account — even offline.

---

## Get TODO (All Synced Together)

Sign in with **Google**, **Email/Password**, or continue in **Guest Mode** (local-only). Signing in with the same account keeps your tasks, competitions, milestones, goals, habits, notes, synced note attachments, submission vault snippets, saved teammates, AI key, settings, and deletions automatically in sync across every platform.

| Platform | Access | Highlights |
|---|---|---|
| **Web App** | [todo-planned.vercel.app](https://todo-planned.vercel.app) | Instant browser access with Google Sign-In, Email/Password, live Discover search, and real-time two-way Google Calendar sync. |
| **PWA (Phone / Desktop)** | Open the web app in Chrome, Edge, or Safari → *Install / Add to Home Screen* | Offline shell caching, quick-add app shortcuts, Web Push notifications, and browser Share-to-TODO. |
| **Android App (`TODO.apk` v1.0.17)** | Download [**TODO.apk** (Latest Release)](https://github.com/BhvyaVaish/TODO/releases/latest/download/TODO.apk) or [`releases/TODO.apk`](releases/TODO.apk) | Android 6.0+. Built-in one-tap **Google Sign-In**, compact auto-scrolling home-screen widget, offline ringing alarms & exact notifications (**Done / +5m Snooze**), native `CalendarContract` sync, native **Share-to-TODO**, native AAC voice note recording, **Fingerprint / Face / PIN lock**, app shortcuts, and native file export. |

---

## Features

### Today — Daily Planning, Alarms & Focus
- **Unified Daily Agenda:** Brings **Dates → Today's tasks → Goals** together in one calm view.
- **Smooth Date Navigation:** Scrollable 70-day date strip (`‹ / ›` + snap scroll) and a 3-month horizontal swipeable inline calendar with quick Month/Year dropdown jumps.
- **Full Task Creation:** Add **links, notes, subtasks, repeat rules, duration, time, priority, and reminders** right when creating a new task (no need to create and re-edit).
- **Task Priority:** Mark tasks **Normal**, **Medium**, or **High** with one-tap toggle, filter chips, priority-first gap scheduling, and badges on the widget and alerts.
- **Scan Schedule (Photo / Sheet Import):** Upload handwritten or Excel schedule photos, `.xlsx` / `.csv` / `.tsv` files, or paste rows to extract dated tasks, review them, and auto-schedule with reminders.
- **Ringing Alarms & Silent Notifications:** Use **+ Remind me** for phone-style ringing alarms, plus custom per-task and per-note timed notifications (silent by default, with a toggle to switch any reminder into a ringing alarm).
- **List & Timeline Views:** Visual schedule with **overlap and tight-buffer warnings**, plus 1-tap **Fill gaps** auto-scheduling.
- **Focus & Review:** Built-in persistent **Pomodoro Focus timer** and **Evening review** flow.
- **Task History:** Dedicated in-app history view tracking when past tasks were created, updated, and completed.

### Dates, Discover & Teams — Technical Opportunity Engine
- **B.Tech Technical Discover (`Dates → Discover`):** Live search tailored for engineering/CS students across **5 technical categories**:
  - **Hackathons** — India & global build sprints and hackathons
  - **Internships** — software, AI/ML, data, cloud, DevOps, cybersecurity, electronics, IoT, and engineering roles
  - **Quizzes** — coding, CS, AI/ML, cloud, and engineering quizzes
  - **Competitions** — competitive programming, DSA, coding, CTF, ML/AI, robotics, and engineering contests
  - **Tech Events** — developer meetups, tech conclaves, conferences, workshops, webinars, tech showcases, and DevFests
- **Live Data Sources:**
  - **Unstop** (`unstop.com`) — hackathons, tech competitions, software/engineering internships, tech quizzes, workshops, conferences & conclaves (with full round/prize/fee enrichment)
  - **Devpost** (`devpost.com`) — global & Indian hackathons
  - **Codeforces** (`codeforces.com`) — official upcoming rated competitive programming contests (displayed in IST)
  - **Remotive** (`remotive.com`) — remote software development & data internships/trainee roles
  - **CNCF Community** (`community.cncf.io`) — upcoming Cloud Native, Kubernetes, DevOps & open-source events
  - **Google Developer Groups / GDG** (`gdg.community.dev`) — filtered technical workshops, tech talks, AI labs & DevFests
  - **Gemini AI Live Web Search** *(optional, when your Gemini key is saved in **You → AI**)* — discovers extra niche tech events and programs on the open web
- **Flexible Filtering & Sorting:** Filter by category, region (*India + Global / India only / Worldwide*), mode (*Online / Offline / Hybrid*), entry fee (*Free / Paid*), date range (*All / Next 7, 30, or 90 days*), custom start date, sort order (*Nearest first / Latest first / Most popular*), city/country, and keyword — with instant re-filtering on loaded results.
- **Smart Clash vs. Compatible Day Logic:** Automatically differentiates true conflicts from compatible milestones:
  - **Compatible:** e.g., a *Registration* deadline or *Result* date falling on the same day as an *Event*, *Submission*, or *Idea Submission*
  - **Busy day:** e.g., two submissions due on the same day, a submission and an event, or non-overlapping timed events
  - **Hard clash:** overlapping live events or overlapping timed rounds
- **Side-by-Side Comparison:** Whenever two items overlap, tap **Compare** to inspect prizes, fees, mode, team size, effort, and dates side by side with a built-in recommendation.
- **Full Details & Single-Tap Scheduling:** View dates, prizes/stipend, team size, eligibility, tracks/skills, organizer, and official registration link, choose silent or ringing reminders, and tap **Approve & schedule all** to add every milestone with calendar sync and notifications.
- **Multi-Competition Smart & Manual Planner:** Select multiple opportunities to generate an editable combined plan with staggered prep blocks ahead of deadlines, or build a custom schedule from scratch with **Manual multi-plan**.
- **Smooth Calendar Picker:** 3-month horizontal swipe carousels on Dates plus a **`Swipe | Scroll`** mode toggle in the date picker (18 continuous sticky-header months) alongside Month/Year dropdown jumps.
- **Lifecycle Tracking & Submission Vault:** Track events from *Interested → Won/Lost* with milestone-linked tasks (`Registration`, `Idea Submission`, `Round`, `Submission`, `Event`, `Result`), start-by effort hints, submission logs, **Snippet Vault quick-copy**, URL/poster importer, `.ics` export, and **Share-to-TODO**.
- **Shared Team Competitions:** Invite teammates with shareable codes or invites, keep **saved teammate autofill** entries (with delete option), and keep shared milestones aligned across the team.

### Goals & Habits
- **Long & Short-Term Goals:** Name-only quick editing, progress tracking, milestones, and duration-based reminder cadences.
- **Habits with Exam & Travel Pause:** Daily, custom-day, and weekly schedules with streak-safe **Pause mode** (no broken streaks or nudges while away), streak freezes, and 12-week activity heatmaps.

### Notes — Rich Capture, Archive & Organization
- **Google Keep-Style Cards & Archive:** Pinned and unpinned sections, **`Notes | Archive`** toggle with live counts (synced across devices), grid/list layout toggle, color coding, and **automatic cleanup of empty notes**.
- **Hover (Web) & Long-Press (Phone) Quick Actions:** Hover over any note card on desktop for a stationery-styled rounded pill toolbar with custom line-art icons — or long-press on mobile — to **Pin/Unpin**, **Change color**, **Share**, **Archive/Unarchive**, or **Delete** without opening the note.
- **Live WYSIWYG Formatting & Collapsible Menus:** Clean bottom bar docked above the keyboard with hidden-by-default **`+`** (image, document, audio file, voice recording, doodle, tick boxes, voice dictation) and **`A`** (**H1**, **H2**, **Aa**, **Bold**, **Italic**, **Underline**, **Strikethrough**, **Indent / Outdent**) menus, plus `Tab` / `Shift+Tab` indentation. All formatting renders visibly live inside the note (no raw markdown symbols), and sharing copies clean plain text.
- **Undo & Redo:** 50-step Undo/Redo buttons always visible on the bottom bar (plus `Ctrl/Cmd+Z` and `Ctrl/Cmd+Y` / `Ctrl/Cmd+Shift+Z`).
- **Smart Checklists:** Checked items automatically move into a separate collapsible **`Completed (N)`** section at the bottom on both cards and inside the note editor.
- **Clickable Links & Dismissible Thumbnail Previews:** Full URLs and bare links (`linkedin.com/...`, `github.com/...`) render underlined and directly clickable, with a Google Keep-style **link preview card** (OpenGraph thumbnail, title, domain, and `↗` arrow). Tap **`✕`** to dismiss a preview, or delete the link to remove it automatically.
- **Step-by-Step Back Navigation:** Hardware/browser Back unwinds one in-app step at a time (overlays → pickers → note menus → sheets → note editor → details → previous tab/subview) before minimizing or leaving the app.
- **Images, Documents & Freehand Doodles:** Attach photos and documents right inside notes, plus a built-in **freehand doodle pad** with brush size, color choices, and undo — and a responsive mobile **New note** button grid.
- **Voice Notes & Audio Attachments:** Record voice notes natively in **AAC (`.m4a`)** on Android or via **MediaRecorder** on web, attach audio files, and play them back inline inside the note.
- **Cross-Device Media Sync:** No hard limit on total note count (each note is its own Firestore doc under the 1 MiB limit). Small attachments (`≤ 350 KB` per file, up to `650 KB` per note) sync automatically across Web, PWA, and Android; larger blobs stay safely on-device in IndexedDB.
- **Timed Note Reminders:** Set silent timed notifications or toggle ringing alarm mode per note.
- **Snippet Vault & Linking:** Collapsible **Submission Snippet Vault** (GitHub, Live Demo, Pitch, Stack, Team, Bio), entity linking to tasks/events, voice dictation, and local version history.

### Ask — Smart Local & Gemini AI Assistant
- **Smart Past-Time Rollover:** Saying *"remind me at 3 am"* (or any clock time that has already passed today) automatically schedules it for **tomorrow at 3:00 AM** across chat, quick-add, **+ Remind me**, and Gemini AI tool calls — clearly confirming when it rolls over.
- **Natural Hinglish & Alarm Intent:** Understands *kal*, *aaj*, *parso*, *subah*, *shaam*, *raat*, *baje*, *noon/midnight*, ringing alarm keywords (*alarm*, *wake me up*), and *silent* reminders.
- **Smart Local Mode (No Key Needed):** Works out of the box for reminders/alarms, task creation, day planning, deadlines, habit streaks, greetings, starting focus sessions, live **Discover** searches, and URL scraping.
- **Optional Gemini AI (12 Tools, Key Synced Across Devices):** Add a free Gemini key under **You → AI** (with active model indicator in the **Ask** header and graceful local fallback if offline/rate-limited) for natural multi-turn conversation (14-turn memory), schedule-photo understanding, and live web search inside Discover. Supports **12 confirmation-card tools** — add tasks (with alarm/notes/subtasks), add goals/habits, track competitions, save notes, set note reminders, complete open tasks (today/overdue/upcoming), reschedule/toggle alarms, delete tasks, pause/resume/complete habits, auto-plan your day, start a focus session, and search **Discover** right from chat. Never modifies data without approval.

### Android-Exclusive Capabilities (`TODO.apk`)
- **Compact Auto-Scrolling Widget:** Shows today's tasks and habits with a `done/total` counter, closest upcoming event banner, `+` quick-add and refresh buttons, midnight rollover, and automatic Light/Dark mode. Checking a task off moves it to the bottom and auto-scrolls the next undone task to the top while preserving manual scroll.
- **Full-Screen Ringing Alarms & Exact Notifications:** Dedicated `AlarmActivity` / `AlarmService` / `AlarmScheduler` alarm engine (`SCHEDULE_EXACT_ALARM`, restored after reboot) with lock-screen wake alerts and **Done / +5m Snooze** buttons.
- **Unified Startup Permissions Checklist:** Guides you through Notifications, Microphone, Audio, Calendar, Exact Alarms, and Full-Screen Alarm access cleanly in one place.
- **Built-In Phone Calendar Sync:** Sync milestones and goal deadlines straight into Android's `CalendarContract` (Google/Samsung Calendar) with offline 1-day and 1-hour alerts.
- **Native Share-to-TODO:** Share links, text, posters, PDFs, `.xlsx`/`.csv`/`.tsv`, or `.ics` files from any Android app directly into TODO.
- **Biometric App Lock & Native Polish:** Fingerprint / Face / Device Credential unlock paired with a 4-digit PIN, launcher quick shortcuts (*New task*, *Remind me*, *Focus timer*, *Dates*), edge-to-edge Light/Dark system bars, hardware back navigation, and native `.json` / `.ics` save & share sheets.

---

## How It Works

```mermaid
flowchart LR
  subgraph Clients["Web · PWA · Android (Capacitor 7)"]
    UI["UI & Local Store\n(public/app.js, extras.js)"]
    MAIN["Sync, Teams, Media & Discover\n(src/main.js, discover-ui.js, note-media.js)"]
    SYNC["LWW Sync Engine\n(src/sync.js · Schema v2)"]
    SW["Service Worker\n(public/sw.js)"]
  end

  subgraph Cloud["Live Cloud Services"]
    FIRE["Firebase Auth & Cloud Firestore\n(users, sharedComps, invites)"]
    GCAL["Google Calendar API v3\n(two-way sync)"]
    API["Vercel Serverless APIs\n(/api/discover, /api/extract-url, /api/push)"]
    FEEDS["Live Public Feeds\n(Unstop, Devpost, Codeforces, Remotive, CNCF, GDG)"]
  end

  UI <--> MAIN --> SYNC <--> FIRE
  MAIN <--> GCAL
  MAIN <--> API <--> FEEDS
```

---

## Repository Overview

```text
TODO/
├── .github/workflows/ci.yml   # GitHub Actions CI (production build & syntax checks)
├── android/                   # Capacitor 7 Android project (widget, alarms, native plugin, biometrics)
├── api/
│   ├── discover.js            # Serverless live B.Tech opportunity search & detail endpoint
│   ├── extract-url.js         # Serverless competition link metadata parser
│   └── push.js                # Serverless Web Push config/test handler
├── docs/
│   ├── TODO_APP_GUIDE.md      # Product ontology, entity schemas & UI guide
│   └── TODO_BACKEND.md        # Sync engine, reminders, widget & security reference
├── public/
│   ├── app.js                 # Core planner UI, data model & swipe/scroll calendar engine
│   ├── extras.js              # Reminder planner, widget snapshot & assistant helpers
│   ├── icons/                 # PWA & mobile app icons
│   ├── manifest.webmanifest   # PWA manifest, shortcuts & Web Share Target
│   └── sw.js                  # Network-first app shell, Web Push & Share Target handler
├── releases/
│   └── TODO.apk               # Signed Android APK (v1.0.17, build 18)
├── server/                    # Shared discovery/scraper logic & standalone server modules
├── src/
│   ├── ai.js                  # Gemini REST client (chat, schedule scan, live web search)
│   ├── discover.js            # Tech-only filter, clash/compatibility engine & smart planner
│   ├── discover-ui.js         # Discover cards, details, compare & multi-event plan UI
│   ├── firebase.js            # Firebase Auth (Google + Email), Firestore & shared teams
│   ├── gcal.js                # Two-way Google Calendar REST v3 sync
│   ├── main.js                # App lifecycle, permissions hub, voice/doodle tools & wiring
│   ├── native.js              # Android Capacitor bridge (alarms, widget, calendar, audio, share)
│   ├── note-media.js          # IndexedDB media store & safe Firestore attachment packing
│   ├── share.js               # Link/poster/PDF/sheet/ICS extraction helpers
│   └── sync.js                # Local-first LWW + tombstone cross-device sync engine
├── firestore.rules            # Firestore security rules
├── index.html                 # App shell & botanical field-journal styling
├── vercel.json                # Hosting headers & SPA routing rules
└── vite.config.js             # Vite bundler configuration
```

---

## Documentation & Links

- **Live Web / PWA:** [todo-planned.vercel.app](https://todo-planned.vercel.app)
- **Latest Android APK:** [Download TODO.apk (v1.0.17)](https://github.com/BhvyaVaish/TODO/releases/latest/download/TODO.apk)
- **Product Guide:** [docs/TODO_APP_GUIDE.md](docs/TODO_APP_GUIDE.md)
- **Backend & Security Reference:** [docs/TODO_BACKEND.md](docs/TODO_BACKEND.md)

---

## Author & License

Made by [**Bhvya Vaish**](https://www.linkedin.com/in/bhvya-vaish) · Licensed under [MIT](LICENSE)

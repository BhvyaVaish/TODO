# TODO

> A calm, local-first personal assistant and competition tracker built like a botanical field journal — designed for students competing in hackathons, contests, and olympiads.

[![CI](https://img.shields.io/badge/CI-GitHub_Actions-1F2A22?style=flat-square&logo=github)](.github/workflows/ci.yml)
[![Web](https://img.shields.io/badge/Web-todo--planned.vercel.app-4E6B4D?style=flat-square)](https://todo-planned.vercel.app)
[![PWA](https://img.shields.io/badge/PWA-Offline_Ready-789575?style=flat-square)](public/manifest.webmanifest)
[![Android](https://img.shields.io/badge/Android-TODO.apk-3E7D3A?style=flat-square&logo=android)](releases/TODO.apk)
[![Firebase](https://img.shields.io/badge/Backend-Firebase_%2B_Node_SQLite-E9B93B?style=flat-square&logo=firebase)](firestore.rules)
[![License: MIT](https://img.shields.io/badge/License-MIT-E0502F?style=flat-square)](LICENSE)

TODO pulls scattered hackathon deadlines, daily tasks, goals, habits, notes, and team collaboration into a single fast, offline-first **Web App**, **Progressive Web App (PWA)**, and **Android App (`TODO.apk`)** — all linked and synced in real time through the same account.

---

## Get TODO (All Synced Together)

Sign in with the **same account** on any combination of the platforms below and your tasks, competitions, milestones, goals, habits, notes, submission vault snippets, saved teammates, settings, and deletions stay automatically synced across all of them.

| Platform | How to get it | Key highlights |
|---|---|---|
| **Web App** | Open [todo-planned.vercel.app](https://todo-planned.vercel.app) | Instant browser access with Google Sign-In, Email/Password, and two-way Google Calendar sync. |
| **PWA (Phone / Desktop)** | Install from Chrome, Edge, or Safari (*Add to Home Screen*) | Offline caching, quick-add shortcuts, and Share-to-TODO directly from supported browsers. |
| **Android App (`TODO.apk`)** | Download [**TODO.apk** (Releases)](https://github.com/BhvyaVaish/TODO/releases/latest/download/TODO.apk) or [`releases/TODO.apk`](releases/TODO.apk) | Requires Android 6.0+. Adds a compact resizable home-screen widget (auto-moves completed tasks to the bottom and scrolls the next undone task to the top while keeping manual scroll), offline exact-alarm reminders with **Done / +5m Snooze** (up to 30 days ahead), built-in phone Calendar sync, native **Share-to-TODO** (links, text, posters, PDFs, `.xlsx`/`.csv`/`.tsv`, `.ics`), **Fingerprint / Face unlock**, home-screen app shortcuts, dark/light system bars, and native file export. |

> **Android Sign-In Note:** Email/Password and Guest Mode work out of the box and sync with the website/PWA. Native one-tap Google Sign-In (Android Credential Manager) is built into `TODO.apk` — it just needs a one-time registration of `app.todo.planner` + SHA-1 in Firebase Console (`todo-6a80f`) and your Web Client ID (or `android/app/google-services.json`).

---

## Core Capabilities

| Area | What TODO Does |
|---|---|
| **Today** | Unified **Dates → Today’s tasks → Goals** agenda, expandable future calendar, **Scan schedule** (upload handwritten/Excel screenshots, `.xlsx`/`.csv`/`.tsv` files, or paste rows with review & reminders), **Task Priority** (`Normal` / `Medium` / `High` with 1-tap toggle, filter chips, priority-first auto-scheduling & widget/alarm badges), natural-language quick add (`+ New task`) & short-term reminders (`+ Remind me`), List & Timeline views with **overlap / tight-buffer warnings**, 1-tap **Fill gaps** auto-scheduling, persistent Pomodoro Focus timer, and Evening review. |
| **Dates & Teams** | Track competitions & events from *Interested* → *Won/Lost* with milestone-linked tasks, clash detection, start-by effort hints, submission logs with **Snippet Vault quick-copy**, `.ics` export, **Share-to-TODO** (share links, posters, PDFs, or `.ics` files directly into TODO), URL/poster importer, and **Shared Team Competitions & Invites**. |
| **Goals & Habits** | Long/short-term goals with duration-based notification cadences; daily/custom/weekly habits with **Exam & Travel Pause mode** (streak-safe without breaking streaks or firing nudges), streak freezes, and 12-week heatmaps. |
| **Notes** | Google Keep-style pinned/others cards with bold header separation, grid/list layout toggle, checklist mode (`[ ]` / `[x]`), **auto-delete for empty notes**, collapsible **Submission Snippet Vault** (GitHub, Live Demo, Pitch, Stack, Team, Bio), entity linking, voice dictation, and local version history. |
| **Ask (Assistant)** | Works out of the box in **Rule-based mode** (`Plan my day`, `What’s due this week?`, start-by dates, URL scraping) and optionally upgrades with **Gemini BYOK** (with confirmation cards — never mutates data without approval). |
| **Auth & Sync** | **Google Sign-In**, **Email/Password**, and **Guest Mode** (zero-account local-first), backed by **Firebase Auth + Cloud Firestore** or the included **Node.js + SQLite + SSE** server, plus **Real-Time Two-Way Google Calendar Sync** (instant REST API push/pull on tasks, dates & deadlines). |
| **PWA & Android** | Installable offline-capable PWA (`manifest.webmanifest` + Service Worker `sw.js`), plus a full Capacitor 7 Android app (`releases/TODO.apk`) with interactive home-screen widget, offline exact alarms (**Done / +5m Snooze**), built-in `CalendarContract` sync, native **Share-to-TODO**, **Fingerprint / Face unlock**, app shortcuts, and native file export — all synced with the Web App & PWA. |

---

## Architecture

TODO follows a **local-first, dual-backend** architecture:

```mermaid
flowchart LR
  subgraph Client["Browser / PWA / Capacitor WebView"]
    UI["UI & Local Store\n(public/app.js, extras.js)"]
    LS[("localStorage\n(sk3 + sync hashes)")]
    MAIN["App Glue & Teams\n(src/main.js)"]
    SYNC["LWW Sync Engine\n(src/sync.js)"]
    FB["Backend Adapter\n(src/firebase.js / src/api.js)"]
    SW["Service Worker\n(public/sw.js)"]
  end

  subgraph Cloud["Cloud / Deployment Options"]
    FIRE["Firebase Auth (Google + Email)\n& Cloud Firestore"]
    VERCEL["Vercel Hosting\n+ api/extract-url.js"]
    NODE["Self-Hosted Node 24 Server\n(server/ + SQLite + SSE)"]
  end

  UI <--> LS
  UI --> MAIN --> SYNC <--> FB
  FB <--> FIRE
  FB <--> NODE
  MAIN --> VERCEL
```

- **Firebase Mode (Recommended for Vercel):** Activated automatically when `VITE_FIREBASE_*` environment variables are configured (via `.env.local` locally or Vercel Environment Variables). Firebase SDK modules are **dynamically imported** only when configured, keeping the base bundle fast.
- **Self-Hosted Mode (Fallback / Local Dev):** Activated automatically when `VITE_FIREBASE_API_KEY` is not set. Uses `server/` (`node:sqlite`, `scrypt` auth, SSE real-time push, SSRF-safe URL scraper, and live `.ics` calendar feeds).

---

## Repository Structure

```text
TODO/
├── .github/workflows/ci.yml   # GitHub Actions CI (Vite production build + syntax checks)
├── android/                   # Capacitor 7 Android app (TodoNativePlugin, widget, shortcuts)
├── api/
│   ├── extract-url.js         # Vercel Serverless Function for competition link parsing
│   └── push.js                # Vercel Serverless Web Push config/test handler
├── docs/
│   ├── TODO_APP_GUIDE.md      # Product ontology, UI state machines & business rules
│   └── TODO_BACKEND.md        # Sync engine, reminders, widget & security reference
├── public/
│   ├── icons/                 # PWA PNG & SVG icons (192, 512, maskable, Apple touch)
│   ├── app.js                 # Core UI, local-first data model & natural-language parser
│   ├── extras.js              # Reminder planner, widget snapshot & AI tool validation
│   ├── manifest.webmanifest   # PWA manifest + app shortcuts + Share Target
│   └── sw.js                  # Service Worker for offline caching, Web Push & Share Target
├── releases/
│   └── TODO.apk               # Ready-to-install Android debug APK (Android 6.0+)
├── server/                    # Optional standalone Node.js + SQLite + SSE backend
│   ├── app.js                 # HTTP/SSE router, CORS, rate limiting & static serving
│   ├── auth.js                # scrypt password hashing & revocable bearer sessions
│   ├── db.js                  # SQLite schema & prepared queries
│   ├── ics.js                 # Live RFC 5545 calendar feed generator
│   ├── index.js               # Server entry point
│   ├── push.js                # Zero-dependency VAPID + RFC 8291 Web Push sender
│   └── scraper.js             # SSRF-guarded HTML/OpenGraph/JSON-LD date extractor
├── src/
│   ├── ai.js                  # Gemini REST API client (optional BYOK)
│   ├── api.js                 # Self-hosted backend client + offline outbox
│   ├── firebase-config.js     # Reads Firebase Web config strictly from VITE_FIREBASE_* env vars
│   ├── firebase.js            # Lazy Firebase Auth (Google + Email) & Firestore + Teams
│   ├── gcal.js                # Real-time two-way Google Calendar REST v3 sync engine
│   ├── main.js                # Auth gate, sync lifecycle, shared teams & PWA install
│   ├── native.js              # Capacitor notifications, widget bridge & calendar sync
│   ├── share.js               # Shared link/poster/PDF/ICS extraction & Share-to-TODO helpers
│   └── sync.js                # Pure local-first LWW + tombstone sync engine
├── .env.example               # Template for optional Vite / server environment variables
├── .firebaserc                # Firebase project alias
├── capacitor.config.json      # Capacitor configuration
├── firebase.json              # Optional Firebase Hosting & rules config
├── firestore.rules            # Firestore security rules (users + sharedComps + invites)
├── index.html                 # App shell, botanical field-journal CSS & PWA meta tags
├── package.json
├── vercel.json                # Vercel Vite build, PWA headers & SPA routing config
└── vite.config.js
```

---

## Local Setup & Development

### Prerequisites
- **Node.js 20+** (Node 24 LTS recommended for built-in `node:sqlite`)
- **npm 10+**

### 1. Install & Build
```bash
npm install
npm run build
```
`npm run build` outputs the production Vite bundle into `dist/`.

### 2. Run Locally

**Option A — Vite Dev Server (with Firebase Auth + Firestore):**
```bash
npm run dev
```
Open `http://localhost:5173`.

**Option B — Full Local Stack (Vite + Self-Hosted API/URL Scraper):**
Run in two terminals:
```bash
npm run dev:server   # starts server/index.js on http://localhost:3000
npm run dev          # starts Vite on http://localhost:5173 (proxies /api -> :3000)
```

**Option C — Production Preview Server:**
```bash
npm run build
npm start            # serves dist/ + /api on http://localhost:3000
```

---

## Deploying to Vercel

TODO ships with [vercel.json](vercel.json) and [api/extract-url.js](api/extract-url.js) ready for zero-config deployment:

1. Push this repository to **GitHub**.
2. Go to [vercel.com/new](https://vercel.com/new) and import the repository.
3. Keep the detected **Vite** preset (`Build Command`: `npm run build`, `Output Directory`: `dist`).
4. Under **Environment Variables**, set `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, and *(optional)* `VITE_FIREBASE_MEASUREMENT_ID` from your Firebase Web app config (never commit API keys directly to git).
5. Click **Deploy**.
6. **Important for Google Sign-In:** Copy your live Vercel URL (e.g. `https://your-app.vercel.app`), open **Firebase Console → Authentication → Settings → Authorized domains**, and add that domain. Without this step, Google login will return `auth/unauthorized-domain`.
7. **Recommended API Key Restriction:** In **Google Cloud Console → APIs & Services → Credentials**, restrict your Browser API key by **Websites** (HTTP referrers: `http://localhost:*`, your Vercel domain, and `*.firebaseapp.com`) and limit **API restrictions** to Firebase services only (Identity Toolkit, Token Service, Cloud Firestore, Firebase Installations).

---

## Firebase Console Setup

To connect your own Firebase project (Spark free tier):

1. Create a project at [console.firebase.google.com](https://console.firebase.google.com).
2. **Authentication → Sign-in method:**
   - Enable **Email/Password**.
   - Enable **Google** (select a project support email).
   - Under **Authentication → Settings → Authorized domains**, verify `localhost` and your Vercel domain are present.
3. **Firestore Database:**
   - Create a database in **Production mode**.
   - Open the **Security** (Rules) tab, paste the full contents of [firestore.rules](firestore.rules), and click **Publish**.
   - You do **not** need to create collections manually; TODO creates `users`, `sharedComps`, `inviteCodes`, and `sharedInvites` on demand.
4. **Web App Config (Keep Out of Git):**
   - Register a Web (`</>`) app in **Project settings → General**, copy `.env.example` to `.env.local`, and paste your `VITE_FIREBASE_*` values there for local runs (or add them in Vercel Environment Variables). Never commit keys into [src/firebase-config.js](src/firebase-config.js).

---

## Optional: AI Assistant (Gemini)

A Gemini API key is **not required** — all planner, competition, habit, note, sync, and rule-based **Ask** features work without one.

To enable natural-language AI conversations and link parsing via Gemini:
- Generate a free key at [aistudio.google.com/app/apikey](https://aistudio.google.com/app/apikey).
- Paste it inside the app under **You → AI assistant** (stored locally on your device only).
- If running the standalone Node server (`npm start`), you may alternatively set `GEMINI_API_KEY` in `.env` so signed-in users can query via `/api/ai/chat`.

---

## Android App (`TODO.apk`) & Build (Capacitor 7)

### Download & Install
Download [`releases/TODO.apk`](releases/TODO.apk) (or grab it from the [latest GitHub Release](https://github.com/BhvyaVaish/TODO/releases/latest)), transfer it to your Android phone (Android 6.0+), allow *Install unknown apps* when prompted, and sign in with the same account used on the website/PWA so everything stays synced.

### Android-Exclusive Capabilities
- **Interactive Home-Screen Widget:** Today's tasks and habits with a `done/total` counter, one-tap check-off (syncs back to app & cloud on resume), closest upcoming competition/event banner, quick `+` button, refresh button, midnight rollover, and automatic Light/Dark mode.
- **Offline Exact-Alarm Reminders:** Scheduled locally via `LocalNotifications` (`SCHEDULE_EXACT_ALARM`, `allowWhileIdle`, restored across reboots) with **Done** and **+5m Snooze** buttons right on the notification.
- **Built-in Phone Calendar Sync:** Toggle **Sync dates to my phone Calendar app** under **You → Reminders** to sync active competition milestones and goal deadlines directly into Android's `CalendarContract` (Google/Samsung Calendar) offline with 1-day and 1-hour alerts — no extra add-on or OAuth popup required.
- **Native Share-to-TODO:** Share links, text, posters/images, PDFs, or `.ics` files from any Android app directly into TODO (even from a cold start or while locked).
- **Biometric Unlock:** Fingerprint / Face / Device Credential unlock (via AndroidX BiometricPrompt) paired with your local 4-digit PIN under **You → App lock**.
- **App Shortcuts & Native UX:** Long-press launcher shortcuts (*New task*, *Remind me*, *Focus timer*, *Dates*), edge-to-edge Light/Dark status & navigation bars, back-button hierarchy, external browser handoff, and native Save/Share sheets for `.json` backups and `.ics` exports.

### Building from Source
Requires **Android Studio Ladybug (2024.2)+**, **Android SDK 35**, and **JDK 21**:

```bash
npm run build
npx cap sync android
npx cap open android
```

- **Local Alarms & Widget:** Grant notifications and exact alarms under **You → Reminders**, and add the **TODO** widget from your Android home screen.
- **Native Google Sign-In:** Built directly into `TodoNativePlugin.java` via Android **Credential Manager** (`googleSignIn` → `signInWithCredential`). To activate it for `app.todo.planner`, register the APK's SHA-1 & SHA-256 fingerprints in Firebase Console (**Project settings → Add app → Android**), and either drop `google-services.json` into `android/app/` before rebuilding or paste the **Web client ID** from **Authentication → Sign-in method → Google → Web SDK configuration** inside the app (or set `VITE_GOOGLE_WEB_CLIENT_ID`).

---

## Documentation

- [Application Guide & Ontology](docs/TODO_APP_GUIDE.md) — entity schemas, state machines, UI walkthrough, and extension conventions
- [Backend & Platform Reference](docs/TODO_BACKEND.md) — LWW sync engine, Firestore rules, reminder planner, Android widget bridge, and security model

---

## License

[MIT](LICENSE)

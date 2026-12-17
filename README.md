# TODO

> A calm, local-first personal assistant and competition tracker built like a botanical field journal â€” designed for students competing in hackathons, contests, and olympiads.

[![CI](https://img.shields.io/badge/CI-GitHub_Actions-1F2A22?style=flat-square&logo=github)](.github/workflows/ci.yml)
[![PWA](https://img.shields.io/badge/PWA-Offline_Ready-789575?style=flat-square)](public/manifest.webmanifest)
[![Firebase](https://img.shields.io/badge/Backend-Firebase_%2B_Node_SQLite-E9B93B?style=flat-square&logo=firebase)](firestore.rules)
[![Vercel](https://img.shields.io/badge/Deploy-Vercel_Ready-1F2A22?style=flat-square&logo=vercel)](vercel.json)
[![License: MIT](https://img.shields.io/badge/License-MIT-E0502F?style=flat-square)](LICENSE)

TODO pulls scattered hackathon deadlines, daily tasks, goals, habits, notes, and team collaboration into a single fast, offline-first **Progressive Web App (PWA)** and **Android app (Capacitor 7)** with real-time cross-device sync.

---

## Core Capabilities

| Area | What TODO Does |
|---|---|
| **Today** | Unified **Dates â†’ Todayâ€™s tasks â†’ Goals** agenda, expandable future calendar, natural-language quick add (`+ New task`) & short-term reminders (`+ Remind me`), List & Timeline views with **overlap / tight-buffer warnings**, 1-tap **Fill gaps** auto-scheduling, persistent Pomodoro Focus timer, and Evening review. |
| **Dates & Teams** | Track competitions & events from *Interested* â†’ *Won/Lost* with milestone-linked tasks, clash detection, start-by effort hints, submission logs with **Snippet Vault quick-copy**, `.ics` export, URL/poster importer, and **Shared Team Competitions & Invites**. |
| **Goals & Habits** | Long/short-term goals with duration-based notification cadences; daily/custom/weekly habits with **Exam & Travel Pause mode** (streak-safe without breaking streaks or firing nudges), streak freezes, and 12-week heatmaps. |
| **Notes** | Google Keep-style pinned/others cards with bold header separation, grid/list layout toggle, checklist mode (`[ ]` / `[x]`), collapsible **Submission Snippet Vault** (GitHub, Live Demo, Pitch, Stack, Team, Bio), entity linking, voice dictation, and local version history. |
| **Ask (Assistant)** | Works out of the box in **Rule-based mode** (`Plan my day`, `Whatâ€™s due this week?`, start-by dates, URL scraping) and optionally upgrades with **Gemini BYOK** (with confirmation cards â€” never mutates data without approval). |
| **Auth & Sync** | **Google Sign-In**, **Email/Password**, and **Guest Mode** (zero-account local-first), backed by **Firebase Auth + Cloud Firestore** or the included **Node.js + SQLite + SSE** server, plus **Real-Time Two-Way Google Calendar Sync** (instant REST API push/pull on tasks, dates & deadlines). |
| **PWA & Android** | Installable offline-capable PWA (`manifest.webmanifest` + Service Worker `sw.js`), plus Capacitor 7 Android wrapper with exact local alarms (`LocalNotifications`) and a native Java home-screen widget. |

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
â”œâ”€â”€ .github/workflows/ci.yml   # GitHub Actions CI (Vite build + all 3 test suites)
â”œâ”€â”€ android/                   # Capacitor 7 Android project + Java home-screen widget
â”œâ”€â”€ api/
â”‚   â”œâ”€â”€ extract-url.js         # Vercel Serverless Function for competition link parsing
â”‚   â””â”€â”€ push.js                # Vercel Serverless Web Push config/test handler
â”œâ”€â”€ docs/
â”‚   â”œâ”€â”€ TODO_APP_GUIDE.md  # Product ontology, UI state machines & business rules
â”‚   â””â”€â”€ TODO_BACKEND.md    # Sync engine, reminders, widget & security reference
â”œâ”€â”€ public/
â”‚   â”œâ”€â”€ icons/                 # PWA PNG & SVG icons (192, 512, maskable, Apple touch)
â”‚   â”œâ”€â”€ app.js                 # Core UI, local-first data model & natural-language parser
â”‚   â”œâ”€â”€ extras.js              # Reminder planner, widget snapshot & AI tool validation
â”‚   â”œâ”€â”€ manifest.webmanifest   # PWA manifest + app shortcuts
â”‚   â””â”€â”€ sw.js                  # Service Worker for offline shell caching
â”œâ”€â”€ server/                    # Optional standalone Node.js + SQLite + SSE backend
â”‚   â”œâ”€â”€ app.js                 # HTTP/SSE router, CORS, rate limiting & static serving
â”‚   â”œâ”€â”€ auth.js                # scrypt password hashing & revocable bearer sessions
â”‚   â”œâ”€â”€ db.js                  # SQLite schema & prepared queries
â”‚   â”œâ”€â”€ ics.js                 # Live RFC 5545 calendar feed generator
â”‚   â”œâ”€â”€ index.js               # Server entry point
â”‚   â”œâ”€â”€ push.js                # Zero-dependency VAPID + RFC 8291 Web Push sender
â”‚   â””â”€â”€ scraper.js             # SSRF-guarded HTML/OpenGraph/JSON-LD date extractor
â”œâ”€â”€ src/
â”‚   â”œâ”€â”€ ai.js                  # Gemini REST API client (optional BYOK)
â”‚   â”œâ”€â”€ api.js                 # Self-hosted backend client + offline outbox
â”‚   â”œâ”€â”€ firebase-config.js     # Reads Firebase Web config strictly from VITE_FIREBASE_* env vars
â”‚   â”œâ”€â”€ firebase.js            # Lazy Firebase Auth (Google + Email) & Firestore + Teams
â”‚   â”œâ”€â”€ gcal.js                # Real-time two-way Google Calendar REST v3 sync engine
â”‚   â”œâ”€â”€ main.js                # Auth gate, sync lifecycle, shared teams & PWA install
â”‚   â”œâ”€â”€ native.js              # Capacitor notifications, widget bridge & calendar sync
â”‚   â””â”€â”€ sync.js                # Pure local-first LWW + tombstone sync engine
â”œâ”€â”€ tests/                     # Automated test suites (sync, app/UI, server/PWA)
â”œâ”€â”€ .env.example               # Template for optional Vite / server environment variables
â”œâ”€â”€ .firebaserc                # Firebase project alias
â”œâ”€â”€ capacitor.config.json      # Capacitor configuration
â”œâ”€â”€ firebase.json              # Optional Firebase Hosting & rules config
â”œâ”€â”€ firestore.rules            # Firestore security rules (users + sharedComps + invites)
â”œâ”€â”€ index.html                 # App shell, botanical field-journal CSS & PWA meta tags
â”œâ”€â”€ package.json
â”œâ”€â”€ vercel.json                # Vercel Vite build, PWA headers & SPA routing config
â””â”€â”€ vite.config.js
```

---

## Local Setup & Development

### Prerequisites
- **Node.js 20+** (Node 24 LTS recommended for built-in `node:sqlite`)
- **npm 10+**

### 1. Install & Run Tests
```bash
npm install
npm test
```
`npm test` runs the Vite production build, test bundle build, sync convergence suite, jsdom app/UI suite, and server/PWA/Vercel handler suite.

### 2. Run Locally

**Option A â€” Vite Dev Server (with Firebase Auth + Firestore):**
```bash
npm run dev
```
Open `http://localhost:5173`.

**Option B â€” Full Local Stack (Vite + Self-Hosted API/URL Scraper):**
Run in two terminals:
```bash
npm run dev:server   # starts server/index.js on http://localhost:3000
npm run dev          # starts Vite on http://localhost:5173 (proxies /api -> :3000)
```

**Option C â€” Production Preview Server:**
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
6. **Important for Google Sign-In:** Copy your live Vercel URL (e.g. `https://your-app.vercel.app`), open **Firebase Console â†’ Authentication â†’ Settings â†’ Authorized domains**, and add that domain. Without this step, Google login will return `auth/unauthorized-domain`.
7. **Recommended API Key Restriction:** In **Google Cloud Console â†’ APIs & Services â†’ Credentials**, restrict your Browser API key by **Websites** (HTTP referrers: `http://localhost:*`, your Vercel domain, and `*.firebaseapp.com`) and limit **API restrictions** to Firebase services only (Identity Toolkit, Token Service, Cloud Firestore, Firebase Installations).

---

## Firebase Console Setup

To connect your own Firebase project (Spark free tier):

1. Create a project at [console.firebase.google.com](https://console.firebase.google.com).
2. **Authentication â†’ Sign-in method:**
   - Enable **Email/Password**.
   - Enable **Google** (select a project support email).
   - Under **Authentication â†’ Settings â†’ Authorized domains**, verify `localhost` and your Vercel domain are present.
3. **Firestore Database:**
   - Create a database in **Production mode**.
   - Open the **Security** (Rules) tab, paste the full contents of [firestore.rules](firestore.rules), and click **Publish**.
   - You do **not** need to create collections manually; TODO creates `users`, `sharedComps`, `inviteCodes`, and `sharedInvites` on demand.
4. **Web App Config (Keep Out of Git):**
   - Register a Web (`</>`) app in **Project settings â†’ General**, copy `.env.example` to `.env.local`, and paste your `VITE_FIREBASE_*` values there for local runs (or add them in Vercel Environment Variables). Never commit keys into [src/firebase-config.js](src/firebase-config.js).

---

## Optional: AI Assistant (Gemini)

A Gemini API key is **not required** â€” all planner, competition, habit, note, sync, and rule-based **Ask** features work without one.

To enable natural-language AI conversations and link parsing via Gemini:
- Generate a free key at [aistudio.google.com/app/apikey](https://aistudio.google.com/app/apikey).
- Paste it inside the app under **You â†’ AI assistant** (stored locally on your device only).
- If running the standalone Node server (`npm start`), you may alternatively set `GEMINI_API_KEY` in `.env` so signed-in users can query via `/api/ai/chat`.

---

## Android Build (Capacitor 7)

Requires **Android Studio Ladybug (2024.2)+**, **Android SDK 35**, and **JDK 21**:

```bash
npm run build
npx cap sync android
npx cap open android
```

- **Local Alarms & Widget:** Grant notifications and exact alarms under **You â†’ Reminders**, and add the **TODO** widget from your Android home screen.
- **Optional Phone Calendar Sync:**
  ```bash
  npm i @ebarooni/capacitor-calendar@^7.5.0
  ```
  Add `READ_CALENDAR` and `WRITE_CALENDAR` permissions to `android/app/src/main/AndroidManifest.xml`, run `npm run sync`, and toggle **Add dates to my phone calendar** in **You â†’ Reminders**.
- **Native Google Sign-In Note:** Email/Password and Guest Mode work directly inside Capacitor's WebView; native Google OAuth inside an Android APK requires adding `@capacitor-firebase/authentication` and registering your SHA-1 fingerprint in Firebase Console.

---

## Documentation

- [Application Guide & Ontology](docs/TODO_APP_GUIDE.md) â€” entity schemas, state machines, UI walkthrough, and extension conventions
- [Backend & Platform Reference](docs/TODO_BACKEND.md) â€” LWW sync engine, Firestore rules, reminder planner, Android widget bridge, and security model

---

## License

[MIT](LICENSE)

# TODO â€” Backend & Platform Documentation

> **Audience:** developers and AI agents extending TODOâ€™s non-UI layers: accounts, sync, shared teams, reminders, widget, AI, calendar, PWA, build and test.
> **Read with:** `TODO_APP_GUIDE.md` (product, ontology, UI) and `README.md`.
> **Verification note:** the sync engine, reminder planner, widget snapshot logic, AI tool layer, calendar mapping, PWA serving, auth, SSE sync, shared team competitions, and Vercel URL extractor are covered by automated tests (`npm test`). Native Android Java/Gradle compilation has not been run in this environment.

---

## 1. Big picture

TODO supports **two pluggable sync backends** over the same local-first `src/sync.js` engine:
- **Firebase Auth (Email/Password + Google OAuth) + Cloud Firestore** (Spark free plan) when `src/firebase-config.js` / `VITE_FIREBASE_*` is configured â€” ideal for **Vercel** + static/PWA hosting alongside `api/extract-url.js`.
- **Self-hosted Node.js + SQLite (`node:sqlite`) + SSE server** (`server/`) when Firebase config uses placeholders â€” runs locally or on any Node host with Email/Password, SSE real-time sync, live `.ics` feeds, and optional Gemini AI proxying.

On every platform, data lives locally first (`localStorage`), works offline (including Guest Mode), and Android adds exact local alarms and a native Java home-screen widget.

```mermaid
flowchart LR
  subgraph Device["Phone / Browser"]
    UI["UI (public/app.js, extras.js)\nglobals: S, render, save, A.*"]
    LS[("localStorage\nsk3 + device keys")]
    SKH["window.SKH hooks"]
    MAIN["src/main.js\nauth gate â€¢ glue â€¢ panels"]
    SYNC["src/sync.js\nlocal-first sync engine"]
    NAT["src/native.js\nCapacitor bridge"]
    AI["src/ai.js\nGemini client"]
    subgraph Android["Android native (Capacitor 7)"]
      LN["LocalNotifications\n(exact alarms)"]
      WB["WidgetBridge plugin (Java)"]
      WP["TodayWidgetProvider/Service"]
      SP[("SharedPreferences\nTODO_widget")]
    end
  end
  FB[("Firebase Auth + Firestore\nusers/{uid}/â€¦")]
  GEM["Gemini API\n:generateContent"]
  UI <--> LS
  UI -- "save()" --> SKH
  SKH --> SYNC
  SKH --> NAT
  MAIN --> SYNC
  MAIN --> AI
  SYNC <--> FB
  MAIN <--> FB
  AI --> GEM
  NAT --> LN
  NAT --> WB
  WB --> SP
  WP --> SP
  WP -- "taps queue ticks" --> SP
```

### 1.1 Why this shape
| Decision | Reason |
|---|---|
| No Cloud Functions / own server | Functions need the paid Blaze plan; goal is zero cost |
| Local-first + background sync | Instant UI, offline use, sync failures never block the user |
| One Firestore document per item | Small writes (cheap), natural LWW per item, easy security rules |
| Client-side LWW with tombstones | Firestore has no server-side merge without functions/transactions; simple and predictable |
| Local alarms (not FCM push) | Free, work offline and when the app is closed; no server to schedule pushes |
| BYOK Gemini | No shared secret to protect or pay for; user controls quota |
| Web SDK inside Capacitor | One codebase; email/password works in the WebView without native Firebase plugins |
| Capacitor 7 (not 8/9) | Needs Node â‰¥ 20 (v8 needs â‰¥ 22, v9 â‰¥ 24); wider compatibility; upgrade path exists |
| Classic scripts + one ES module | Keeps the original UI code untouched while adding modern modules and Vite bundling |

---

## 2. Technology stack (exact versions in this build)

| Layer | Technology | Version / note |
|---|---|---|
| UI | Vanilla JS (ES5/ES2015 mix), HTML strings, CSS | no framework |
| Bundler | Vite | 7.3.x; `base:"./"`, output `dist/`, static files in `public/` copied as-is |
| Native shell | Capacitor | core/android 7.6.11; `androidScheme:"https"` (origin `https://localhost`) |
| Capacitor plugins | `@capacitor/local-notifications` 7.0.7, `@capacitor/app` 7.1.2 | custom plugin `WidgetBridge` (Java) |
| Optional plugin | `@ebarooni/capacitor-calendar` ^7.5.0 | not installed by default; accessed via `registerPlugin("CapacitorCalendar")` |
| Auth + DB | Firebase JS SDK | 13.5.0 modular (`firebase/app`, `/auth`, `/firestore`) |
| AI | Gemini REST `v1beta` `generateContent` | default model alias `gemini-flash-latest` (user-editable) |
| Android build | Android Gradle Plugin 8.7.2, Gradle 8.11.1, compileSdk/targetSdk 35, minSdk 23, JDK 21 (bundled with Android Studio) | Java sources (no Kotlin required) |
| Tests | Node 22 + jsdom 26 + in-memory fake Firestore | `npm test` (22 sync + 57 app checks) |
| Hosting (optional) | Firebase Hosting | `firebase.json` serves `dist/` |

Minimum host tools: Node â‰¥ 20, Android Studio Ladybug or newer.

---

## 3. Runtime layers and the integration contract

`public/app.js` and `public/extras.js` run first as classic scripts and define globals. `src/main.js` (ES module, deferred) then installs `window.SKH` and the extra actions. The UI never imports modules; it calls optional hooks:

| Hook (`window.SKH.*`) | Called by | Purpose |
|---|---|---|
| `saved()` | `save()` after every local write | debounce-push to Firestore; reschedule reminders/widget (native) |
| `dot()` | `topBar()` | sync-status dot markup (only when signed in) |
| `sub()` | `vYou()` | header subtitle (â€œSigned in as â€¦â€) |
| `panels()` | `vYou()` | Account, Reminders, AI sections |
| `aiReady()` / `ai(q)` | `sendChat()` | switch the assistant to Gemini |
| `cards(m,i)` | `vChat()` | confirmation cards for AI actions |
| `native` | `notify()` | when true, browser-notification digest/nudge is disabled (OS alarms do it) |
| `sync`, `nat`, `state()` | tests/debug | introspection |

Functions the modules call back on the page: `persistLocal`, `ens`, `render`, `save`, `getN`, `drawComp`, `planReminders`, `widgetSnapshot`, `applyWidgetToggle`, `aiContext`, `AI_TOOLS`, `aiDescribe`, `aiExec`, `chatPush`, `esc`, `sec`, `sheet`, `close`, `toast`.

---

## 4. Local data layer

### 4.1 Keys
| Key | Content | Synced? |
|---|---|---|
| `sk3` | the whole state `S` as JSON | via sync engine (selected parts) |
| `sk2` | legacy v2 state, read **once** for migration if `sk3` is absent | no |
| `sk_uid` | uid whose data currently lives on this device | no |
| `sk_mode` | `"guest"` when the user chose to continue without account | no |
| `sk_known:<uid>` | JSON `{known, metaKnown}`: hash of every item as last synced | no |
| `sk_ai` | `{key, model}` Gemini config | no (never leaves the device except to Google) |
| `sk_cal_on`, `sk_cal_map` | phone-calendar sync flag and `key â†’ {id,date,title}` map | no |

### 4.2 Boot sequence (`load â†’ ens`)
`load()` reads `sk3` (else `sk2`, else seeds demo data). `ens()` **normalises/migrates** every entity (adds missing fields, creates milestone tasks for migrated competitions, derives competition date). `ens()` is also called after remote data is applied and after Undo/restore, so all code paths see well-formed objects. Seed items carry `demo:1`.

### 4.3 Write path
`save()` = `persistLocal()` (write `sk3`) + `SKH.saved()` hook. `persistLocal()` alone is used by the sync engine when it mutates state (to avoid re-triggering itself).

---

## 5. Cloud data model (Firestore)

### 5.1 Paths
```
users/{uid}/tasks/{id}      one document per task
users/{uid}/comps/{id}      competitions (milestones, checklist, submissions embedded)
users/{uid}/goals/{id}      long/short goals and habits (kind field)
users/{uid}/notes/{id}      notes (without ver[])
users/{uid}/meta/main       settings subset + stats + focus
```
### 5.2 Document shape
Every item document = the itemâ€™s JSON **minus** `demo`, plus bookkeeping:
```json
{ "id":"mk3x9a1","t":"Team sync","date":"2026-12-12","time":"17:00","dur":30,"rep":"","hist":[],"done":false,
  "sub":[],"ord":3,"link":"","notes":"","u":1765531200123,"deleted":false }
```
- `u` â€” client epoch-ms of the last accepted local change (monotonic per item: `max(now, old+1)`). Used for last-writer-wins.
- `deleted:true` + `u` â€” **tombstone** (`{id, deleted:true, u}`); other devices remove the item.
- Device-only fields stripped before sending: `demo`, `notes.ver`.
- `meta/main`: `{ set:{theme,fs,hap,rem,qh,qs,qe,seen}, stats:{date:n}, focus:{date:min}, u }`. **Never** includes `pin`, AI key, chat, `dg`, `nd`.
- Constraints respected: no `undefined`, no nested arrays, documents far below 1 MiB.

### 5.2.1 Security rules (`firestore.rules`)
```
match /users/{uid}/{col}/{id} {
  allow read, write: if request.auth != null && request.auth.uid == uid
                     && col in ['tasks','comps','goals','notes','meta'];
}
```
Everything else is denied by default. Rules do not validate field contents (add validation if multi-tenant abuse becomes a concern).

### 5.3 Quotas (Spark, verify in console)
Order of magnitude: ~1 GiB stored, ~50k reads and ~20k writes per day, Auth email/password free. TODO writes only changed items (debounced 600 ms), reads each collection once per start (server fetch) plus incremental listener updates. Personal use is far below the limits.

---

## 6. Authentication and account lifecycle

- **SDK setup** (`src/firebase.js`): `initializeAuth` with persistence `[indexedDBLocal, browserLocal]` (no popup/redirect resolver needed for email/password); Firestore with `persistentLocalCache` + `persistentMultipleTabManager` (offline write queue survives restarts).
- **Configured?** `configured = apiKey is non-empty and not a YOUR_* placeholder`. If not configured the app falls back to the local backend (`src/api.js`) or local-only mode.
- **Auth gate** (`#au`): Sign in / Create account / Forgot password / Continue without account. Errors are mapped to friendly text (`authMessage`).
- **Lifecycle** (`src/main.js`):
  1. `onUser(user)` fires on launch (restored session) and after sign-in/out.
  2. `begin(user)`: if `sk_uid` differs from this uid â†’ delete the old `sk_known:*`, **wipe local data** (different person), then set `sk_uid`, create the sync engine, `await sync.start(uid)`, schedule reminders.
  3. **Sign out** (`A.signoutok`): wait up to 6 s for pending writes (`waitForPendingWrites`), `sync.flush()`, **`sync.forget()`** (drop sync memory so a later sign-in cannot misread â€œmissing local itemsâ€ as deletions), stop sync, remove `sk_uid`, wipe local data, `signOut`.
  4. **Guest mode**: `sk_mode="guest"`; no sync; demo data kept; can sign in later (demo is discarded, own data merged â€” Â§7.4).
- **Demo data** is never uploaded and is removed at sign-in.

---

## 7. Sync engine (`src/sync.js`)

### 7.1 Interface (dependency-injected â†’ testable)
`createSync({getS, persist, normalize, changed, adapter, storage, status, online, retryLater, now})` returns `{start(uid), stop(), forget(), saved(), flush(), setStatus(), _known()}`.
`adapter` = `{fetchAll(col)â†’[{id,data}], listen(col,cb,err)â†’unsub, set(col,id,data)â†’Promise}` â€” implemented over Firestore in `src/firebase.js` and over an in-memory cloud in `tests/fake.mjs`.

### 7.2 Concepts
- **Collections synced**: `tasks, comps, goals, notes` (per-item docs) + `meta` (single doc).
- **Item hash** `hOf(item)` = cyrb53 of the itemâ€™s stable (key-sorted) JSON after stripping `u/demo/deleted` and device-only fields. **`known[col][id]`** = hash at the last sync (persisted in `sk_known:<uid>`). An item is **dirty** iff `hash(item) â‰  known[id]`.
- **LWW** per item on `u`.

### 7.3 Push (`pushDirty`, debounced 600 ms after `save`)
For each non-demo item: if dirty â†’ `u = max(now, u+1)`, `known = hash`, `set(col,id,{â€¦item,u,deleted:false})`. For each id in `known` that no longer exists locally â†’ delete from `known`, write tombstone `{id,deleted:true,u:now}`. For `meta`: same via hash of `{set(subset), stats, focus}`; `S.mu` is the meta timestamp. `known` is updated optimistically because Firestore persists pending writes offline; the in-flight counter feeds the status. Pushing is **blocked** until the first merge succeeded or a persisted `known` exists (prevents a fresh sign-in from overwriting cloud data while offline).

### 7.4 Initial merge (`start`)
1. Load persisted `known` (`hasKnown`). Drop `demo` items from local state.
2. `fetchAll` (server read) for the 4 collections + meta. **If offline and no `known`** â†’ do nothing and `retryLater` (re-run on the browser `online` event). If offline but `known` exists â†’ continue with listeners.
3. For each remote doc apply the LWW rules (table below). Remote-only items are inserted; local-only items stay (they will be pushed because they are unknown/dirty).
4. `normalize()` (`ens`), persist, save `known`, notify UI (debounced 50 ms), then start 5 listeners and push.

### 7.5 Applying a remote doc (`applyOne`), local item **L** vs remote **R**
| Case | Result |
|---|---|
| R is tombstone, no L | ignore |
| R is tombstone, L not dirty, `R.u â‰¥ L.u` | delete L locally (applied) |
| R is tombstone, L dirty | keep L (local edits after last sync beat a delete; it will be re-pushed) |
| R is tombstone, `R.u < L.u` | drop `known` â‡’ re-push L (â€œresurrectâ€) |
| R alive, no L | insert |
| hashes equal | adopt `R.u`, mark known |
| L dirty | keep L (will push with newer `u`) |
| `R.u > L.u`, L clean | replace L with R (keeping device-only `ver` for notes) |
| `R.u < L.u`, L clean | **cloud regressed behind us** (an older offline write arrived late): drop `known` â‡’ re-push L so all converge |
Listener snapshots ignore docs with `hasPendingWrites` (our own optimistic echoes). After applying, `known` is recomputed from the **normalised** local object so `ens()` defaults never cause spurious pushes.
**Meta**: settings subset is LWW on `u`; `stats` and `focus` merge **per date by max** (counters only grow), then are pushed if they differ from the cloud copy.

### 7.6 Status values (`SKH` dot / panel)
`off` (not syncing) Â· `syncing` (in-flight writes or first merge pending) Â· `synced` Â· `offline` (`navigator.onLine` false) Â· `error` (listener/write failure message; auto-recovers on next success).

### 7.7 Hazards found and how they are handled
| Hazard | Mitigation |
|---|---|
| Restart makes everything look â€œchangedâ€ and rewrites the cloud | persisted `known` hashes |
| Older offline write overtakes a newer one on the server (no server-side compare) | â€œcloud regressedâ€ re-assert rule + tests |
| Sign-out/sign-in misreads empty local state as mass deletion | `forget()` on sign-out; wipe on user switch |
| Fresh sign-in while offline could clobber cloud | push blocked until merge or known exists; `retryLater` |
| Echo loops (own writes returning) | pending-write filter + hash equality + `known` updates |
| Undo/restore deleting then recreating items | restored items get a newer `u` and resurrect over tombstones |
| Open note editor object replaced by remote update | `changed` hook re-binds `cur` to the new object |
| Defaults added by `ens()` ping-ponging between devices | known computed after normalise on every device (identical code) |
Known trade-off: concurrent edits to the *same* item resolve by whole-document LWW (no field merge).

### 7.8 Tests (`tests/sync.test.mjs`, 22 checks)
Upload on first sign-in (demo and secrets excluded), second device download (demo dropped), edit/add/delete propagation, tombstones, no echo loop, restart idempotence, offline-edit-vs-newer-edit convergence, offline status + later flush, account isolation, offline first sign-in, stats max-merge, undo resurrection.

---

## 8. Reminder engine

### 8.1 Planning (`planReminders(horizon=14, nowMs)` in `public/extras.js`)
Pure function over `S` â†’ sorted, de-duplicated list `{key,title,body,at}` (max 120, all `at > now+3 s`). `key` encodes type:id:date so IDs are stable.
| Type (key prefix) | When | Quiet hours |
|---|---|---|
| Timed task `t:` | at the taskâ€™s `time` on each applicable day (repeat rules honoured; not if done) | **ignored** (explicit user time) |
| Habit `h:` | each scheduled day at `habit.time`, else **19:00**; skipped today if already done; weekly-n habits remind daily until met | ignored if `time` set; **respected** for the 19:00 default |
| Milestone `m:` | 3 days before, 1 day before and on the day, at `set.rem` (default 09:00) | respected |
| Goal nudge `g:` | from `max(next,today)` every `cadN` days until due or horizon; overdue goals: 3 daily nudges | respected |
| Digest `dg:` | every day at `set.rem` if there is anything (tasks Â· habits Â· deadlines this week) | respected |
Quiet window may wrap midnight (`22:00â€“07:00`).

### 8.2 Scheduling (`src/native.js â†’ reschedule`)
Debounced 1.5 s after each save, and on launch/resume: push widget snapshot â†’ check permission â†’ read pending â†’ **cancel all of ours** (except the test id 2147483001) â†’ schedule the new list with `LocalNotifications.schedule`, each `{id, title, body, channelId:"TODO", schedule:{at, allowWhileIdle:true}, extra:{key}}`. `id = parseInt(cyrb53(key).slice(0,7),36) % 2147483000 + 1` with collision bump. Channel `TODO` (importance 4, vibration) is created at start. Small icon `ic_stat_TODO`, tint `#789575`.
Tap handling: `extra.key` prefix â†’ tab (`m`â†’Dates, `g`/`h`â†’Goals, else Today).

### 8.3 Platform behaviour
- Android 13+: runtime `POST_NOTIFICATIONS` (requested from *You â†’ Reminders*).
- Android 12+: **exact alarms** need special access (`SCHEDULE_EXACT_ALARM` declared; the app shows â€œAllow exact alarmsâ€ â†’ system settings via `changeExactNotificationSetting`).
- The Capacitor plugin restores scheduled notifications after reboot (receiver declared by the plugin).
- OEM battery savers can delay/kill alarms: document â€œUnrestricted batteryâ€.
- Web: no OS alarms; `notify()` (every 60 s) shows at most one digest and one nudge per day via the Notification API, and the app opens with the nudge popup.

### 8.4 Tests
Fixed-clock tests assert: times, counts, sorting, uniqueness, weekday repeat count, habit default/explicit times, custom-day habits, milestone 3/1/0 offsets, goal cadence, digest, quiet-hours behaviour, done tasks excluded.

---

## 9. Home-screen widget (Android, Java)

### 9.1 Data flow
```mermaid
sequenceDiagram
  participant JS as Web app (native.js)
  participant Br as WidgetBridgePlugin
  participant SP as SharedPreferences "TODO_widget"
  participant W as TodayWidgetProvider/Service
  JS->>Br: setSnapshot({json: widgetSnapshot()})
  Br->>SP: put "snapshot"
  Br->>W: refreshAll() â†’ notifyAppWidgetViewDataChanged
  W->>SP: read days[today].items
  Note over W: user taps a circle
  W->>SP: flip dn in snapshot + append {k,id,date,done} to "pending"
  W->>W: refreshAll()
  JS->>Br: takePending() (on launch / resume)
  Br-->>JS: {items:[â€¦]} and clears "pending"
  JS->>JS: applyWidgetToggle(each) â†’ save() â†’ sync + reschedule
```
### 9.2 Snapshot JSON (`widgetSnapshot()`)
```json
{ "v":1, "gen":1765531200000,
  "days": { "2026-12-12": { "items":[ {"k":"t","id":"abc","x":"Team sync","tm":"17:00","dn":0},
                                      {"k":"h","id":"def","x":"LeetCode","tm":"","dn":1} ] },
            "2026-12-13": {â€¦}, "2026-12-14": {â€¦} } }
```
`k`: `t` task / `h` habit; `x` text; `tm` time; `dn` done (1/0). Up to 12 tasks + 6 habits per day, 3 days (today..+2) so the widget keeps working across midnight until the app is reopened.
### 9.3 Native classes (`android/app/src/main/java/app/TODO/planner/`)
| Class | Role |
|---|---|
| `MainActivity` | registers `WidgetBridgePlugin` before `super.onCreate` |
| `WidgetBridgePlugin` | Capacitor plugin `WidgetBridge`: `setSnapshot({json})`, `takePending() â†’ {items[]}` |
| `WidgetStore` | synchronized SharedPreferences access: snapshot, todayâ€™s items, counts, toggle + pending queue |
| `TodayWidgetProvider` | `AppWidgetProvider`: builds RemoteViews, header count, click templates, handles `app.TODO.planner.WIDGET_TOGGLE` broadcasts |
| `TodayWidgetService` | `RemoteViewsService` + factory feeding the `ListView` rows (strikethrough via `StrikethroughSpan`) |
Resources: `layout/widget_today.xml`, `layout/widget_item.xml`, `xml/widget_info.xml` (4Ã—3 cells, 30-minute update period, resizable), drawables for the hand-drawn tick states, adaptive launcher icon, notification icon. Manifest: `<receiver .TodayWidgetProvider>` (exported=false, `APPWIDGET_UPDATE`, provider meta-data), `<service .TodayWidgetService>` with `BIND_REMOTEVIEWS`, plus `VIBRATE` and `SCHEDULE_EXACT_ALARM` permissions.
### 9.4 Behaviour/limits
Header tap opens the app. Ticks on the widget update the widget immediately but reach the appâ€™s data (and the cloud) when the app next opens. Date matching uses the deviceâ€™s local `yyyy-MM-dd`. If the app hasnâ€™t run for â‰¥ 3 days the widget shows its empty state.

---

## 10. AI assistant (Gemini, bring-your-own-key)

### 10.1 Configuration & privacy
Key and model live in `localStorage["sk_ai"]` (device only; excluded from backup and sync). Requests go **browser/WebView â†’ Google** with header `x-goog-api-key`. Only the userâ€™s message, short chat history (last 8 text turns), and a compact **context summary** (`aiContext()`: todayâ€™s date/time, todayâ€™s tasks, next-7-day tasks, competitions with next milestone, goals with progress, habits with streaks) are sent. Free-tier prompts may be used by Google to improve products â€” advise users accordingly.

### 10.2 Request (`src/ai.js â†’ askGemini`)
`POST https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent` with
```json
{ "systemInstruction": {"parts":[{"text":"<role + rules + context>"}]},
  "contents": [ {"role":"user","parts":[{"text":"â€¦"}]}, {"role":"model","parts":[â€¦]}, â€¦ ],
  "tools": [ {"functionDeclarations":[ â€¦6 toolsâ€¦ ]} ],
  "toolConfig": {"functionCallingConfig":{"mode":"AUTO"}},
  "generationConfig": {"temperature":0.4} }
```
History is plain text only; consecutive same-role turns are merged; the first turn is forced to `user`. Because tool calls are **never replayed** to the model (the user confirms locally), no thought-signature handling is required.

### 10.3 Link reading (two-step)
If the message contains a URL: first call with `tools:[{url_context:{}}]` asking for compact JSON (`name, organizer, status_hint, fee, prize, eligibility, dates[{label,date}]`); the returned JSON is appended to the user message for the tool-calling call. On failure the user message is annotated â€œcouldnâ€™t open that linkâ€ and the flow continues. (**Live behaviour of `url_context` was not verified against the real API**; if it fails, the user can paste page text into the import sheet.)

### 10.4 Tools (`AI_TOOLS` in `public/extras.js`)
| Tool | Parameters | Effect after confirmation |
|---|---|---|
| `add_task` | title*, date, time, duration_min, repeat, link | creates a task |
| `add_goal` | title*, kind* (long/short/daily), deadline (needed for long/short), schedule, reminder_time, effort_hours, milestones[] | creates goal/habit (+ milestones, next nudge date) |
| `add_competition` | name*, organizer, link, status, fee, prize, effort_hours, milestones*[{type,date}] | creates competition + milestones + linked tasks |
| `add_note` | title*, body, tags[] | creates note |
| `complete_task` | query* | fuzzy-matches an open task/habit by words, marks it done |
| `schedule_task` | query*, date, time, duration_min | fuzzy-matches an open task, updates fields |

### 10.5 Safety pipeline
`aiNorm(call)` validates and normalises every argument (date regex + real-calendar check, `HH:MM` â†’ zero-padded, enums, numeric clamps, â‰¤ 12 goal milestones, â‰¤ 10 competition milestones, future deadline required). `aiDescribe` renders the human line shown on the **confirmation card**; invalid calls are shown as â€œCanâ€™t do this oneâ€ and cannot be applied. `aiExec` mutates state only on **Apply**. Results are posted back as a chat message. Fuzzy matching: word overlap score (exact word = 2, prefix = 1) over titles.

### 10.6 Errors
`429` â†’ free limit message; `400` + â€œAPI keyâ€ â†’ invalid key; `403` â†’ refused; `404` â†’ model not found (edit model name); blocked/empty candidates â†’ â€œdeclined to answerâ€. All surface as a friendly assistant message; the chat never gets stuck.

### 10.7 Tests
Mocked `fetch`: two-call link flow with `url_context`, six tool declarations, header/URL/model, context includes date, confirmation-before-apply, creation of competition + normalised task + milestone task, invalid action refusal (Apply disabled), 429 and bad-key messages.

---

## 11. Phone-calendar sync (optional)

`src/native.js`: toggle via *You â†’ Reminders*. Requires the add-on plugin (`registerPlugin("CapacitorCalendar")`; availability checked with `Capacitor.isPluginAvailable`) and `READ_CALENDAR/WRITE_CALENDAR` manifest permissions (SETUP.md Â§5). `calendarSync(plugin?)` computes **wanted events** (undone milestones, and long/short goal deadlines not complete) keyed `m:<id>` / `g:<id>`, compares with the stored map (`sk_cal_map`), **deletes** events whose item vanished/changed date/title, **creates** missing ones as all-day events with alerts `[-1440, -60]` minutes. It runs after each reschedule. Tested with a fake plugin (create-once, idempotent, delete on completion, re-create on date change). Not run against the real plugin.

---

## 12. Build, run, test, release

### 12.1 Commands
| Command | Does |
|---|---|
| `npm install` | install deps |
| `npm run dev` | Vite dev server (browser) |
| `npm run build` | production web build â†’ `dist/` |
| `npx cap sync android` / `npm run sync` | copy `dist/` + plugin config into `android/` |
| `npx cap open android` | open Android Studio |
| `npm test` | build, build the test bundle with a **fake Firebase**, run sync + app tests |
| `firebase deploy --only hosting,firestore:rules` | optional web hosting + rules |
### 12.2 Test architecture
- `tests/fake.mjs` â€” in-memory Firestore stand-in (multi-client, offline queue, local pending echoes).
- `tests/fake-firebase.js` â€” fake `src/firebase.js` (auth + adapter); injected by an **alias build** (`tests/vite.test.config.js`, IIFE lib build) so the real `main.js` runs unmodified in jsdom.
- `tests/app.test.mjs` â€” boots 2+ jsdom devices sharing the fake cloud: auth gate, sign-up/in/out, sync across devices, account isolation, guest mode, AI flow, reminders, widget, calendar.
### 12.3 Configuration to supply
`VITE_FIREBASE_*` in `.env.local` (or hosting Environment Variables; read by `src/firebase-config.js`), Firebase console: enable Email/Password + Google, create Firestore, publish `firestore.rules`. Optional: `.firebaserc` project id, Gemini key in-app.
### 12.4 Android project notes
`android/` is the stock Capacitor 7 template + the custom Java/resources above. `google-services` classpath exists in the template but is **unused** (no native Firebase). Generated `android/app/src/main/assets/public/` is rebuilt by `cap sync` (not committed).

---

## 13. Security and privacy
- **Access control:** Firestore rules scope every read/write to the ownerâ€™s uid and the five collections.
- **Config is public by design** (Firebase web keys identify the project; they are not secrets). Never commit service-account keys (none are used).
- **Data at rest in the cloud is plaintext to Google/Firebase** (not end-to-end encrypted). Do not store passwords or sensitive ID numbers in notes.
- **PIN lock** is a local UI gate with `btoa` obfuscation, **not** cryptographic protection of stored data.
- **AI key** stays on-device; messages and the context summary go to Google.
- **Sign-out** clears the device; backups are plain JSON text (PIN blanked).
- **Input safety:** all rendered user strings pass through `esc()`; AI arguments are validated before use; remote data passes `ens()` before rendering.
- Hardening ideas: field validation in rules, per-document size caps, App Check, encrypting notes client-side, rate-limit awareness for Gemini.

## 14. Failure modes and recovery
| Situation | Behaviour | User action |
|---|---|---|
| Offline | everything works; dot grey; writes queue | none |
| Firestore permission error (rules not published) | `error` status; local data safe | publish rules |
| Wrong/expired Gemini key | friendly error; rule-based fallback remains for non-AI use | fix key |
| Notification permission denied | no OS reminders; in-app popup still works | enable in Settings |
| Exact alarms off | alarms may be inexact | allow exact alarms |
| App not opened for days | widget shows last 3-day snapshot then empty; reminders already scheduled (14-day horizon) keep firing | open app |
| Two devices edit same item | later edit wins | re-edit if needed |
| Accidental delete/bulk action | Undo toast (5 s) | tap Undo |
| Corrupt local JSON | falls back to demo seed (backup recommended) | restore backup |

## 15. Cost model
Auth and Firestore on Spark (no card), alarms/widget/local logic free, Gemini free tier via user key, Firebase Hosting free tier optional. No Blaze-only features are used (no Functions, no scheduled jobs, no FCM server).

## 16. Extension recipes (backend)
- **Sync a new field:** nothing to do if it lives inside an existing entity (whole object syncs); device-only fields â†’ add to `SKIP` in `src/sync.js`.
- **New synced collection:** add to `COLS`, `SKIP`, `firestore.rules` list, `ens()`, app code, tests.
- **Server-side features later** (push notifications, scheduled digests, email parsing, shared teams): require Blaze + Cloud Functions; keep the client-side planner as the offline fallback; add share docs with membership rules.
- **Google sign-in:** add `@capacitor-firebase/authentication` (or equivalent), register SHA-1 in Firebase, keep email/password; map to the same uid.
- **Swap AI provider:** implement the same `askGemini` contract (`{text, calls[]}`) and keep `AI_TOOLS`/`aiNorm`.
- **Reminder tuning:** change horizon/limits/times in `planReminders`; keep keys stable; remember Androidâ€™s limit on pending alarms.

## 17. Remaining roadmap suggestions
Field-level merge (e.g. per-array-item CRDT), Firebase App Check, delta-compressed note history sync, FCM + Cloud Functions for cross-device "nudge elsewhere", real two-way calendar sync, native Android Google Sign-In (`@capacitor-firebase/authentication`), widget quick-add, instrumented Android tests, and Gradle assemble in CI.

---

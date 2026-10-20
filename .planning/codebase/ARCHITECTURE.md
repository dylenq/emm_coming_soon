---
last_mapped_commit: 72d86767c83a5479a5dadf831ffa5cfa6eb20550
last_mapped_at: 2026-10-20
---
<!-- refreshed: 2026-10-20 -->

# Architecture

**Analysis Date:** 2026-10-20

## System Overview

```text
┌─────────────────────────────────────────────────────────────┐
│              Browser (static multi-page site)                │
├──────────────────┬──────────────────┬───────────────────────┤
│  Marketing pages │  Booking modal   │  Contact form         │
│  `*.html`        │  `js/booking.js` │  `js/script.js`       │
│  `js/script.js`  │  `professionals  │  (`contact.html`)     │
│  `css/styles.css`│   .html`         │                       │
└────────┬─────────┴────────┬─────────┴──────────┬────────────┘
         │ static GET       │ fetch /api/*       │ POST /api/contact
         ▼                  ▼                     ▼
┌─────────────────────────────────────────────────────────────┐
│  Express `booking-api/server.js` (createApp, port 3000)      │
│  /api/* routes  +  staticAllowlist -> express.static         │
└──┬────────┬────────┬─────────┬──────────┬───────────┬───────┘
   ▼        ▼        ▼         ▼          ▼           ▼
`slots.js` `db.js` `practi-  `payhere.js` `jobs.js`  `contact.js`
(pure)    (SQLite) tioners.js` (hashes)   (sweep)    (validate,
                   (pure)                  │          rate limit)
                                           ▼
                                  `calendar.js` / `mailer.js`
                                  (Google Calendar / SMTP)
```

Startup and launch tooling around the server: `booking-api/config.js` (`checkEnv`), `booking-api/check-catalog.js` (catalog report), `booking-api/smoke.js` (deployed-container smoke test), `_partials/sync.py` (nav/footer + SEO generation), `docs/LAUNCH.md` and `docs/CLIENT-ACTIONS.md` (runbooks).

Alternate deploy: Vercel serves static files only (`vercel.json`, `outputDirectory: "."`); `/api/*` does not exist there, so booking and contact require the container deploy.

## Component Responsibilities

| Component | Responsibility | File |
|-----------|----------------|------|
| App factory + entry block | `createApp({db, catalog, env, calendar, mailer, onWorkQueued})` builds all routes with no import side effects; entry block runs config check, opens DB, starts sweep, listens | `booking-api/server.js` |
| Startup config check | `checkEnv(env)` returns `{errors, warnings}` by variable name only; problems are errors when `NODE_ENV=production` | `booking-api/config.js` |
| Slot engine | Pure `computeSlots` / `toIso`: open 30-min slots from hours, buffer, notice, busy list | `booking-api/slots.js` |
| Practitioner rules | Pure "real-data rule": `missingOnline`, `isOnlineBookable`, `inPersonUrl` (https doc.lk only), `publicEntry` (the `/api/catalog` whitelist), `catalogReport`, `catalogWarnings` | `booking-api/practitioners.js` |
| Database | SQLite (`node:sqlite`), WAL; tables `bookings` and `jobs` | `booking-api/db.js` |
| Job queue | Persisted post-payment work (`calendar_event`, `confirmation_email`, `conflict_email`, `admin_alert_*`), `enqueuePostPayment`, `runSweep`, `startSweep`, `createHandlers`, retry/backoff | `booking-api/jobs.js` |
| Calendar | Google freeBusy + `createEvent` (Meet link); `DEV_FAKE_CALENDAR` stub | `booking-api/calendar.js` |
| Payments | PayHere checkout hash, notify verification (`timingSafeEqual`), `fmtAmount`, sandbox/live URL | `booking-api/payhere.js` |
| Mail | nodemailer builders + senders: confirmation, conflict, admin alert, contact; SMTP timeouts | `booking-api/mailer.js` |
| Contact validation | `validateContact`, in-memory `rateLimiter`, `EMAIL_RE` | `booking-api/contact.js` |
| Catalog | Practitioners, hours, sessions, prices, calendar IDs, optional `docUrl` and `placeholder` list (data) | `booking-api/catalog.json` |
| Catalog report CLI | Prints missing fields per practitioner (names/status only, never values) | `booking-api/check-catalog.js` |
| Smoke CLI | `node smoke.js <BASE_URL> [--book] [--send-contact] [--site-url]`; reads `/api/config` to refuse `--book` unless payments are sandbox | `booking-api/smoke.js` |
| Test fixtures | `CATALOG`, `MIXED_CATALOG`, stubs (not a test file) | `booking-api/testkit.js` |
| Site JS | Nav, dropdowns, scroll, animations, form validation, contact submit (no booking wizard) | `js/script.js` (served as `js/script.min.js`) |
| Booking modal | Catalog fetch, online/in-person choice, slot fetch, booking POST, PayHere form auto-submit, `window.openBookingModal` | `js/booking.js` |
| Confirmation page JS | Polls `GET /api/bookings/:id` (20 tries, 3 s) | `js/booking-status.js` |
| Nav/footer/SEO sync | Injects nav/footer; writes canonical, og:url, noindex; generates `sitemap.xml`, `robots.txt` Sitemap line | `_partials/sync.py`, `site.config.json` |

## Pattern Overview

**Overall:** Static multi-page site (no framework, no bundler) plus an Express API served from one container/origin. `createApp` is a dependency-injected factory; the module-level entry block is the only place with side effects.

**Key Characteristics:**
- Pages are hand-authored HTML; nav/footer and SEO head tags are written into every root `*.html` by `python3 _partials/sync.py`.
- Frontend calls the API with relative URLs (`const API = ""` in `js/booking.js`, `js/booking-status.js`), relying on same origin. CORS is limited to `SITE_ORIGIN`.
- Pure logic is isolated from I/O (`slots.js`, `practitioners.js`, `contact.js`, `payhere.js`) and unit tested with injected stubs (`calendar`, `mailer`, `env`, `db` passed into `createApp`).
- Slow external work never runs in the request: the notify route writes `jobs` rows in the same transaction as the status change, replies 200, then a sweep runs them.
- Partial data is a first-class state: `isOnlineBookable` gates both slot lookup and booking, so incomplete practitioners never reach Google or PayHere.

## Layers

**Presentation (static):**
- Purpose: Marketing content and booking/contact UI
- Location: root `*.html`, `css/`, `js/`, `images/`
- Depends on: CDN Font Awesome (cdnjs), `/api/*`
- Used by: Browsers

**Server bootstrap:**
- Purpose: Fail fast on unsafe config, then wire the app
- Location: entry block of `booking-api/server.js` (`isEntry` check), `booking-api/config.js`
- Order: `checkEnv(env)` (warnings logged, errors -> `process.exit(1)`) -> `openDb(DB_PATH)` -> `loadCatalog()` -> `createApp(...)` -> `catalogWarnings(catalog)` logged -> `startSweep(sweep)` (resumes queued work) -> `app.listen`

**API/route layer:**
- Purpose: Validate input, orchestrate DB/calendar/payment, enqueue jobs
- Location: `createApp` in `booking-api/server.js`
- Middleware order: `cors` -> `express.json` (10kb) -> urlencoded on `/api/payhere/notify` -> API routes -> (only if `STATIC_DIR`) `staticAllowlist` -> `express.static(STATIC_DIR, {maxAge:'1h', dotfiles:'deny'})`
- Routes: `GET /api/config`, `GET /api/catalog`, `GET /api/slots`, `POST /api/bookings`, `POST /api/payhere/notify`, `POST /api/contact`, `GET /api/bookings/:id`
- Used by: `js/booking.js`, `js/booking-status.js`, `js/script.js`, PayHere callback, `booking-api/smoke.js`

**Static allowlist:**
- `STATIC_ALLOWED` in `booking-api/server.js` permits only `/`, root `*.html`, `/css|js|images/*`, `favicon.svg`, `robots.txt`, `sitemap.xml`; rejects `..`, backslashes and bad percent-encoding with 404. It mirrors the Dockerfile `COPY` allowlist so a dev `STATIC_DIR` (repo root) never exposes `booking-api/`, `docs/` or config files.

**Domain/helper modules:**
- Location: `booking-api/slots.js`, `practitioners.js`, `contact.js`, `payhere.js`, `config.js`
- Contains: side-effect-free functions

**Integration/persistence:**
- Location: `booking-api/db.js`, `jobs.js`, `calendar.js`, `mailer.js`

## Data Flow

### Primary Request Path: Paid booking

1. User clicks a `data-book` button on `professionals.html`; `window.openBookingModal(proId)` loads `GET /api/catalog` (`js/booking.js`). Buttons for practitioners with neither `online` nor `inPerson` are hidden; the modal offers online and/or in-person choices.
2. In-person choice opens `pro.docUrl` (https only) in a new tab; no server call.
3. Online: on date/type change `GET /api/slots?pro&type&date` -> `openSlots()` -> `isOnlineBookable` (403 if not) -> Google freeBusy + DB holds (`pending`/`paid`) -> `computeSlots` (`server.js`, `slots.js`).
4. `POST /api/bookings`: returns 503 first if `payhereReady` is false (no hold is inserted); otherwise re-validates the slot and inserts a `pending` row with a 10-minute hold inside `BEGIN IMMEDIATE`; responds with PayHere action URL and signed fields.
5. Browser auto-submits the form to PayHere; user pays.
6. PayHere calls `POST /api/payhere/notify`: 503 if `payhereReady` is false; else verify signature, merchant, amount, currency (400 on mismatch); in one transaction claim the row (`paid`, or `conflict` if the slot was taken) and `enqueuePostPayment`; reply 200 (500 on a throw so PayHere re-sends); then `onWorkQueued()` kicks the sweeper.
7. Sweep (`jobs.js` `runSweep`): `calendar_event` (writes `event_id`, `meet_link`) then `confirmation_email`; failures retry with backoff (attempts at 0, 1, 6, 16, 31, 61 min), then `gave_up`; an `admin_alert_incomplete` job is queued if a step gave up or no Meet link exists. Conflict outcomes queue `conflict_email` and `admin_alert_conflict`.
8. PayHere redirects to `booking-confirmed.html?id=...`; `js/booking-status.js` polls `GET /api/bookings/:id`.

### Contact form flow

1. `contact.html` form handled in `js/script.js` -> `POST /api/contact` JSON.
2. `server.js`: honeypot field `website`, `validateContact`, per-IP `rateLimiter` (5 per 10 min), then `mailer.sendContact` (502 on failure).

### Site build flow (offline)

1. Edit `_partials/nav.html`, `_partials/footer.html` or `site.config.json` (`siteUrl`, overridden by `SITE_URL` env).
2. `python3 _partials/sync.py`: render all pages first, write only if none skipped; also rewrites `sitemap.xml` (excludes `NOINDEX_PAGES`) and the `Sitemap:` line of `robots.txt`.
3. Commit generated pages, `sitemap.xml`, `robots.txt`; rebuild the Docker image.

**State Management:**
- Server: `bookings.status` machine `pending` -> `paid` | `failed` | `expired` | `conflict`; expiry is lazy via `releaseExpired()` on slot queries. `jobs.status`: `pending` -> `done` | `gave_up`, unique on `(booking_id, kind)`, leased for 10 min while running.
- Client: closure variables in `js/booking.js`; no storage.

## Key Abstractions

**Catalog entry:**
- Purpose: practitioner + hours (weekday `"0".."6"` -> `[open, close]`), `bufferMin`, `minNoticeHours`, `sessions` (with `priceLKR`), optional `docUrl`, optional `placeholder` list of `ONLINE_FIELDS` names still holding fake values
- Examples: `booking-api/catalog.json`, rules in `booking-api/practitioners.js`
- Pattern: public shape is built only by `publicEntry` (whitelist; sessions/prices hidden when not online-bookable)

**Booking hold:** 10-minute (`HOLD_MS`) soft reservation blocking slots until payment or expiry (`booking-api/server.js`).

**Job:** durable unit of post-payment work with lease, attempts and backoff (`booking-api/jobs.js`, table `jobs` in `booking-api/db.js`).

**Payment mode:** `GET /api/config` -> `{ payments: 'off' | 'sandbox' | 'live' }` derived from `payhereReady` and `PAYHERE_SANDBOX`.

## Entry Points

**Server:**
- Location: `booking-api/server.js` (Docker `CMD ["node", "server.js"]`, `npm start`)
- Triggers: container start; detected via `import.meta.main` with a `realpathSync` fallback
- Responsibilities: config check, DB open, sweep start, listen; serve API and (when `STATIC_DIR` set) the allowlisted static site

**CLIs:** `node booking-api/check-catalog.js [--markdown]`, `node booking-api/smoke.js <BASE_URL>`, `python3 _partials/sync.py`.

**Pages:** `index.html`, `professionals.html` (loads `css/booking.css`, `js/booking.js`), `contact.html`, `booking-confirmed.html` (loads `js/booking-status.js`), `booking-cancelled.html`.

## Architectural Constraints

- **Threading:** Single Node process, single event loop; synchronous `node:sqlite` calls on one shared connection. Handlers (network) are never awaited inside a transaction.
- **Global state:** `tx` mail transport in `booking-api/mailer.js`; `contactLimit` in-memory limiter inside `createApp` (resets on restart, not shared across instances). `db`, `catalog` and `env` are injected, not module-level.
- **Single instance only:** SQLite file (`DB_PATH`, volume `/data`) plus in-memory limiter prevent horizontal scaling.
- **Container:** `node:24-alpine`, runs as non-root `node` (uid 1000), `NODE_ENV=production` set in `Dockerfile` and pinned in `docker-compose.casaos.yml`; image holds only the allowlisted site files in `/app/public` plus API source (test files and `testkit.js` excluded via `.dockerignore`).
- **Production config enforcement:** `checkEnv` makes missing `SITE_ORIGIN`, `API_BASE_URL`, `SMTP_URL`, `MAIL_FROM`, `CONTACT_TO`, `GOOGLE_SERVICE_ACCOUNT_JSON` (readable file) and any `DEV_FAKE_CALENDAR` fatal. `PAYHERE_*` is not required: absence degrades to payments `off`.
- **Timezone:** Fixed Asia/Colombo UTC+05:30 in `booking-api/slots.js` and `server.js`.
- **Node:** Requires `node:sqlite` (Node >= 22.5).
- **Origins configurable:** domain is not fixed; `SITE_ORIGIN`, `API_BASE_URL` (env) and `siteUrl` (`site.config.json`) must be set together at launch (`docs/LAUNCH.md`).
- **Vercel deploy has no API:** relative `/api/*` calls 404 there.
- **Circular imports:** None detected (`check-catalog.js` imports `loadCatalog` from `server.js`, which has no import side effects).

## Anti-Patterns

### Editing nav/footer or SEO head tags in individual pages

**What happens:** Nav, footer, canonical link, `og:url` and the noindex meta are generated into ~30 pages.
**Why it's wrong:** Per-page edits are overwritten by the next sync run.
**Do this instead:** Edit `_partials/nav.html` / `_partials/footer.html` / `site.config.json`, then run `python3 _partials/sync.py`. Register new pages in `ACTIVE_MAP` and non-public ones in `NOINDEX_PAGES` in `_partials/sync.py`. Each page needs a `<meta name="description" ... />` line (the sync anchor).

### Editing only the source JS/CSS

**What happens:** Pages load `js/script.min.js` and `css/styles.min.css`, not `js/script.js` / `css/styles.css`.
**Why it's wrong:** Source edits have no effect until the min files are regenerated (no build script).
**Do this instead:** Run `npx csso css/styles.css -o css/styles.min.css` and `npx terser js/script.js -c -m -o js/script.min.js`. Booking behavior lives only in `js/booking.js` (the legacy wizard in `js/script.js` is gone; do not re-add booking logic there).

### Doing network calls inside the notify request or a transaction

**What happens:** Calendar and mail are slow and fail.
**Why it's wrong:** PayHere would time out and retry; DB transaction would block the single connection.
**Do this instead:** Add a job kind in `booking-api/jobs.js` (`enqueuePostPayment` + handler in `createHandlers`) and let the sweep run it.

### Trusting catalog data directly in routes

**What happens:** Reading `pro.sessions`/prices straight from `catalog.json` in a new route can leak or act on placeholder data.
**Do this instead:** Gate with `isOnlineBookable` and build outputs with `publicEntry` (`booking-api/practitioners.js`).

### Serving the repo root without the allowlist

**Do this instead:** Keep `staticAllowlist` ahead of `express.static`; when adding a new deployable root file type, update both `STATIC_ALLOWED` in `booking-api/server.js` and the `COPY` lines in `Dockerfile`.

## Error Handling

**Strategy:** Try/catch per route returning JSON `{ error }` with status codes.

**Patterns:**
- 400 invalid input, 403 practitioner not bookable online, 409 slot taken, 429 rate limited, 502 upstream (calendar/SMTP), 503 payments off, 500 internal. Notify answers bare `sendStatus` (400 bad signature/amount, 503 payments off, 500 so PayHere retries).
- Post-payment failures never fail the PayHere reply: they are retried by the sweep and logged as `POST-PAYMENT STEP FAILED` / `GAVE UP`; only `error.message` is stored in `jobs.last_error` and logged.
- Startup: `config error:` lines then exit 1 in production; `config warning:` otherwise.
- Frontend `api()` in `js/booking.js` throws `Error(body.error)`; UI shows it in `#bk-error`.

## Cross-Cutting Concerns

**Logging:** `console.log/error/warn` only; never secrets, request bodies, calendar IDs or URLs (config and catalog reports print names only).
**Validation:** Manual checks in `server.js`; `validateContact` in `booking-api/contact.js`; body limit 10kb; env by `checkEnv`; catalog by `practitioners.js`.
**Authentication:** None for clients; PayHere callbacks verified via `verifyNotify` (never against an empty secret); Google via service account (`GOOGLE_SERVICE_ACCOUNT_JSON`). `GET /api/bookings/:id` is guarded only by the unguessable UUID and returns status, start, meet link only.

---

*Architecture analysis: 2026-10-20*

---
last_mapped_commit: d5d83f6e7be2f53f061c4058db350d75a1ec1c2b
last_mapped_at: 2026-10-18
---
<!-- refreshed: 2026-10-18 -->

# Architecture

**Analysis Date:** 2026-10-18

## System Overview

```text
┌─────────────────────────────────────────────────────────────┐
│              Browser (static multi-page site)                │
├──────────────────┬──────────────────┬───────────────────────┤
│  Marketing pages │  Booking UI      │  Contact form         │
│  `*.html`        │  `js/booking.js` │  `js/script.js`       │
│  `js/script.js`  │  `professionals  │  (`contact.html`)     │
│  `css/styles.css`│   .html`         │                       │
└────────┬─────────┴────────┬─────────┴──────────┬────────────┘
         │ static GET       │ fetch /api/*       │ POST /api/contact
         ▼                  ▼                     ▼
┌─────────────────────────────────────────────────────────────┐
│     Express server `booking-api/server.js` (port 3000)       │
│  express.static(STATIC_DIR) + /api/* routes (same origin)    │
└───────┬───────────┬───────────┬──────────────┬──────────────┘
        ▼           ▼           ▼              ▼
  `slots.js`   `db.js`     `calendar.js`   `payhere.js` / `mailer.js`
  (pure logic) (SQLite)    (Google Cal)    (payment hash / SMTP)
```

Alternate deploy: Vercel serves the static files only (`vercel.json`, `outputDirectory: "."`); there the `/api/*` routes do not exist, so booking and contact require the container deploy.

## Component Responsibilities

| Component | Responsibility | File |
|-----------|----------------|------|
| HTTP server / routes | All API endpoints, static serving, booking state machine | `booking-api/server.js` |
| Slot engine | Pure function computing open 30-min slots from hours, buffer, notice, busy list | `booking-api/slots.js` |
| Database | SQLite (`node:sqlite`) `bookings` table, WAL mode | `booking-api/db.js` |
| Calendar | Google Calendar freeBusy + event creation (Meet link); `DEV_FAKE_CALENDAR` stub | `booking-api/calendar.js` |
| Payments | PayHere checkout hash, notify verification, amount format | `booking-api/payhere.js` |
| Mail | nodemailer confirmation + contact emails | `booking-api/mailer.js` |
| Contact validation | `validateContact`, in-memory `rateLimiter`, `EMAIL_RE` | `booking-api/contact.js` |
| Catalog | Professionals, hours, sessions, prices, calendar IDs (data) | `booking-api/catalog.json` |
| Site JS | Nav, dropdowns, scroll, animations, forms, contact submit | `js/script.js` (served as `js/script.min.js`) |
| Booking modal | Catalog/slot fetch, booking POST, PayHere form auto-submit | `js/booking.js` |
| Confirmation page JS | Polls `GET /api/bookings/:id` | `js/booking-status.js` |
| Nav/footer sync | Build-time injection of shared nav/footer into pages | `_partials/sync.py` |

## Pattern Overview

**Overall:** Static multi-page site (no framework, no bundler) plus a single-file Express monolith API, deployed together as one container/origin.

**Key Characteristics:**
- Pages are hand-authored HTML; shared nav/footer are duplicated into every page by `python3 _partials/sync.py` (templates in `_partials/nav.html`, `_partials/footer.html`).
- Frontend calls the API with relative URLs (`const API = ""` in `js/booking.js`, `const api = ""` in `js/script.js`), relying on same origin. CORS is limited to `SITE_ORIGIN`.
- Pure logic is isolated from I/O (`booking-api/slots.js`) and unit tested.
- Config via environment variables (template `booking-api/.env.example`); catalog is JSON data, not env.

## Layers

**Presentation (static):**
- Purpose: Marketing content and booking/contact UI
- Location: root `*.html`, `css/`, `js/`, `images/`
- Depends on: CDN Font Awesome (cdnjs), Google Fonts, `/api/*`
- Used by: Browsers

**API/route layer:**
- Purpose: Validate input, orchestrate DB/calendar/payment/mail
- Location: `booking-api/server.js`
- Depends on: all `booking-api/*.js` modules
- Used by: `js/booking.js`, `js/booking-status.js`, `js/script.js`, PayHere server callback

**Domain/helper modules:**
- Location: `booking-api/slots.js`, `contact.js`, `payhere.js`
- Contains: side-effect-free functions

**Integration/persistence:**
- Location: `booking-api/db.js`, `calendar.js`, `mailer.js`

## Data Flow

### Primary Request Path: Paid booking

1. User clicks book on `professionals.html`; `window.openBookingModal(proId)` loads `GET /api/catalog` (`js/booking.js`, `server.js` `/api/catalog`).
2. On date/type change, `GET /api/slots?pro&type&date` -> `openSlots()` merges Google freeBusy + DB holds (`pending`/`paid`) and calls `computeSlots` (`server.js`, `slots.js`).
3. `POST /api/bookings` re-validates the slot, then inserts a `pending` row with a 10-minute hold inside `BEGIN IMMEDIATE` (`server.js`), returns PayHere action URL + signed fields.
4. Browser auto-submits form to PayHere; user pays.
5. PayHere calls `POST /api/payhere/notify`: verify signature/merchant/amount/currency, claim row in a transaction (`paid`, or `conflict` if the hold lapsed and slot was taken), reply 200.
6. If `paid`: `createEvent()` (Google Calendar + Meet) then `sendConfirmation()`; row gets `event_id`, `meet_link`.
7. PayHere redirects to `booking-confirmed.html?id=...`; `js/booking-status.js` reads `GET /api/bookings/:id`.

### Contact form flow

1. `contact.html` form handled in `js/script.js` -> `POST /api/contact` JSON.
2. `server.js`: honeypot field `website`, `validateContact`, per-IP `rateLimiter` (5 per 10 min), then `sendContact` via SMTP.

**State Management:**
- Server: SQLite `bookings` row status machine: `pending` -> `paid` | `failed` | `expired` | `conflict`. Expiry is lazy via `releaseExpired()` on slot queries.
- Client: closure variables (`catalog`, `pro`, `slot`) in `js/booking.js`; no storage.

## Key Abstractions

**Catalog entry:**
- Purpose: professional + hours (weekday-indexed `"0".."6"` -> `[open, close]`), `bufferMin`, `minNoticeHours`, `sessions`
- Examples: `booking-api/catalog.json`

**Booking hold:**
- Purpose: 10-minute (`HOLD_MS`) soft reservation that blocks slots until payment or expiry
- Examples: `booking-api/server.js`

## Entry Points

**Server:**
- Location: `booking-api/server.js` (Docker `CMD ["node", "server.js"]`)
- Triggers: container start; `npm start` in `booking-api/`
- Responsibilities: serve API and (when `STATIC_DIR` set) static site

**Pages:**
- `index.html` (home), `professionals.html` (booking entry), `contact.html`, `booking-confirmed.html`, `booking-cancelled.html`

## Architectural Constraints

- **Threading:** Single Node process, single event loop; synchronous `node:sqlite` calls.
- **Global state:** Module-level singletons: `db` and `catalog` in `booking-api/server.js`, `tx` transport in `booking-api/mailer.js`, `contactLimit` in-memory rate limiter in `server.js` (resets on restart, not shared across instances).
- **Single instance only:** SQLite file (`DB_PATH`, volume `/data`) and in-memory limiter prevent horizontal scaling.
- **Timezone:** Fixed Asia/Colombo UTC+05:30 hardcoded in `booking-api/slots.js` and `server.js`.
- **Node:** Requires `node:sqlite` (Node 24 image in `Dockerfile`).
- **Vercel deploy has no API:** relative `/api/*` calls 404 there.
- **Circular imports:** None detected.

## Anti-Patterns

### Editing nav/footer in individual pages

**What happens:** Nav and footer HTML are duplicated into ~30 pages.
**Why it's wrong:** Per-page edits are overwritten by the next sync run.
**Do this instead:** Edit `_partials/nav.html` / `_partials/footer.html`, then run `python3 _partials/sync.py`. Register new pages in `ACTIVE_MAP` in `_partials/sync.py`.

### Editing only the source JS/CSS

**What happens:** Pages load `js/script.min.js` and `css/styles.min.css`, not `js/script.js` / `css/styles.css`.
**Why it's wrong:** Source edits have no effect until the min files are regenerated (no build script in repo).
**Do this instead:** Regenerate the min files after editing, or point pages at the source files.

## Error Handling

**Strategy:** Try/catch per route returning JSON `{ error }` with status codes.

**Patterns:**
- 400 invalid input, 409 slot taken, 429 rate limited, 502 upstream (calendar/SMTP) failure, 500 internal.
- Post-payment failures (calendar/email) are logged only (`console.error`) after the 200 reply to PayHere.
- Frontend `api()` helper in `js/booking.js` throws `Error(body.error)`; UI shows text in `#bk-error`.

## Cross-Cutting Concerns

**Logging:** `console.log/error/warn` only.
**Validation:** Manual checks in `server.js`; `validateContact` in `booking-api/contact.js`; body limit 10kb.
**Authentication:** None for clients; PayHere callbacks verified via md5-style signature (`verifyNotify`); Google via service account (`GOOGLE_SERVICE_ACCOUNT_JSON`). `GET /api/bookings/:id` is guarded only by the unguessable UUID.

---

*Architecture analysis: 2026-10-18*

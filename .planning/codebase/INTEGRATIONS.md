---
last_mapped_commit: 72d86767c83a5479a5dadf831ffa5cfa6eb20550
last_mapped_at: 2026-10-20
---
# External Integrations

**Analysis Date:** 2026-10-20

## APIs & External Services

**Payments:**
- PayHere (Sri Lanka gateway) - hosted checkout for session bookings, LKR only
  - Implementation: `booking-api/payhere.js` (MD5 checkout hash, `md5sig` verification with `timingSafeEqual`)
  - Checkout URL: `https://sandbox.payhere.lk/pay/checkout` or `https://www.payhere.lk/pay/checkout`, chosen by `PAYHERE_SANDBOX` (sandbox unless exactly `"false"`)
  - Auth: `PAYHERE_MERCHANT_ID`, `PAYHERE_MERCHANT_SECRET`. If either is unset, online payment is off and `POST /api/bookings` answers 503.
  - Mode is exposed (non-secret) by `GET /api/config` as `{ payments: 'off' | 'sandbox' | 'live' }`; `booking-api/smoke.js` uses it to refuse `--book` against anything but sandbox.

**Scheduling / Calendar:**
- Google Calendar API v3 - free/busy lookups and event creation (plain event with the Jitsi link in location and description; Google Meet only when `VIDEO_PROVIDER=meet`)
  - SDK/Client: `googleapis` in `booking-api/calendar.js`
  - Auth: service account key file at `GOOGLE_SERVICE_ACCOUNT_JSON` (`/run/secrets/google-sa.json`), scope `https://www.googleapis.com/auth/calendar`. Production startup (`booking-api/config.js`) requires it to be a readable regular file.
  - Per-professional calendar IDs in `booking-api/catalog.json`; online bookability decided by `booking-api/practitioners.js` (`isOnlineBookable`); in-person links may only point at host `doc.lk`
  - Dev bypass: `DEV_FAKE_CALENDAR` (refused in production)

**Video provider:**
- `VIDEO_PROVIDER` = `jitsi` (default) | `meet`; optional `JITSI_BASE_URL` (https, for self-hosting; default `https://meet.jit.si`). Implementation: `booking-api/video.js`.
- Jitsi: the `calendar_event` job generates `https://meet.jit.si/EMM-<20 base32>` (100 bits from `crypto.randomBytes`) and persists it to `bookings.meet_link` before calling Google, so retries reuse it and a confirmation sent after the event step gave up still carries it. No missing-link admin alert in this mode.
- Meet is off by default because free gmail.com calendars cannot create Meet (`allowedConferenceSolutionTypes` is empty); it needs a Google Workspace calendar.
- Column name `meet_link` is unchanged (no schema change).

**Email:**
- SMTP (e.g. Gmail app password) via `nodemailer` in `booking-api/mailer.js`
  - Booking confirmation and slot-conflict mails to client; admin alert mails and contact-form messages to `CONTACT_TO`
  - Auth: `SMTP_URL` (smtps URL with credentials, timeouts added by `smtpUrlWithTimeouts`), `MAIL_FROM`
  - `SMTP_URL`, `MAIL_FROM`, `CONTACT_TO` are required in production; failed post-payment mails are retried by the job sweep (`booking-api/jobs.js`). Contact form errors if SMTP is unconfigured. Local option: `smtp://localhost?jsonTransport=true`.

**Frontend CDN:**
- cdnjs (Font Awesome 6.0.0) - loaded in `<head>` of root HTML files

**Deployment verification (outbound HTTP, own container):**
- `booking-api/smoke.js` - `node smoke.js <BASE_URL> [--book] [--send-contact] [--site-url <origin>]`; 10 s timeouts; checks API routes, that blocked paths (`/.git/config`, `/.planning/ROADMAP.md`, `/server.js`, `/.env`, `/bookings.db`) return 403/404, the PayHere sandbox checkout fields, and optionally books a sandbox slot (test address `smoke-test@example.invalid`).

## Data Storage

**Databases:**
- SQLite (built-in `node:sqlite`), `bookings` table plus persisted job queue for post-payment work, WAL mode
  - Connection: `DB_PATH` (set to `/data/bookings.db` by `Dockerfile`; default `./bookings.db`)
  - Client: raw SQL via `DatabaseSync` in `booking-api/db.js`; transactions use `BEGIN IMMEDIATE`
  - Persistence: Docker named volume `booking-data` (must be owned by uid 1000; see `docker-compose.casaos.yml` header)

**File Storage:**
- Local filesystem only (static assets in `images/`)

**Caching:**
- None (Express static `maxAge: '1h'`; in-memory rate limiter in `booking-api/contact.js`)

## Authentication & Identity

**Auth Provider:**
- None for end users (no accounts). Booking status endpoint is keyed by unguessable UUID (`GET /api/bookings/:id`).
- PayHere notify authenticated by `md5sig` signature; Google via service account; CORS restricted to `SITE_ORIGIN`.

## Monitoring & Observability

**Error Tracking:**
- None

**Logs:**
- `console.log/warn/error` to container stdout (`booking-api/server.js`). Startup prints `config warning:` / `config error:` lines (variable names only) from `booking-api/config.js`, plus catalog gap lines from `catalogWarnings` (practitioner ids and field names only). Paid-booking conflicts logged as `PAID BOOKING CONFLICT`.

**Health/verification:**
- `GET /api/config` (payment mode) and `booking-api/smoke.js`; no dedicated health endpoint or Docker `HEALTHCHECK` detected.

## CI/CD & Deployment

**Hosting:**
- Docker/CasaOS (`docker-compose.casaos.yml`, `Dockerfile`) at `emm.yeetserver.org`; Vercel config present (`vercel.json`, static only)

**CI Pipeline:**
- None detected (no `.github/`)

## Environment Configuration

**Required env vars (production, enforced by `booking-api/config.js`):**
- `NODE_ENV=production` (set by `Dockerfile` and pinned in `docker-compose.casaos.yml`), `SITE_ORIGIN`, `API_BASE_URL`, `SMTP_URL`, `MAIL_FROM`, `CONTACT_TO`, `GOOGLE_SERVICE_ACCOUNT_JSON`
- Optional/conditional: `PAYHERE_MERCHANT_ID`, `PAYHERE_MERCHANT_SECRET` (payments off without them), `PAYHERE_SANDBOX`, `PORT`, `TZ`, `TRUST_PROXY`, `DB_PATH`, `STATIC_DIR`
- Forbidden in production: non-empty `DEV_FAKE_CALENDAR`
- Build-time: `SITE_URL` (else `site.config.json` `siteUrl`) for `_partials/sync.py`

**Secrets location:**
- `booking-api/.env` and `booking-api/google-sa.json` on the server (gitignored and dockerignored; never baked into the image)

## Webhooks & Callbacks

**Incoming:**
- `POST /api/payhere/notify` - PayHere payment notification (urlencoded); on `status_code=2` marks booking paid and enqueues persisted post-payment work (calendar event, confirmation mail, admin alerts), retried with backoff (`booking-api/jobs.js`, up to 6 attempts)
- Own API consumed by the site (same origin): `GET /api/config`, `GET /api/catalog`, `GET /api/slots`, `POST /api/bookings`, `GET /api/bookings/:id`, `POST /api/contact` (honeypot field `website`, in-memory per-IP rate limit)

**Outgoing:**
- PayHere redirects: `return_url` `${SITE_ORIGIN}/booking-confirmed.html?id=...`, `cancel_url` `${SITE_ORIGIN}/booking-cancelled.html`, `notify_url` `${API_BASE_URL}/api/payhere/notify`
- Port 8092 is a transitional alias for the old `emm-api.yeetserver.org` notify target (remove once retired)

---

*Integration audit: 2026-10-20*

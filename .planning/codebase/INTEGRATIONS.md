---
last_mapped_commit: d5d83f6e7be2f53f061c4058db350d75a1ec1c2b
last_mapped_at: 2026-10-18
---
# External Integrations

**Analysis Date:** 2026-10-18

## APIs & External Services

**Payments:**
- PayHere (Sri Lanka gateway) - hosted checkout for session bookings, LKR only
  - Implementation: `booking-api/payhere.js` (MD5 checkout hash, `md5sig` verification with `timingSafeEqual`)
  - Checkout URL: `https://sandbox.payhere.lk/pay/checkout` or `https://www.payhere.lk/pay/checkout`, chosen by `PAYHERE_SANDBOX` (defaults to sandbox unless `"false"`)
  - Auth: `PAYHERE_MERCHANT_ID`, `PAYHERE_MERCHANT_SECRET`

**Scheduling / Calendar:**
- Google Calendar API v3 - free/busy lookups and event creation (with Google Meet link attempt, falls back to plain event)
  - SDK/Client: `googleapis` in `booking-api/calendar.js`
  - Auth: service account key file at `GOOGLE_SERVICE_ACCOUNT_JSON` (`/run/secrets/google-sa.json`), scope `https://www.googleapis.com/auth/calendar`
  - Per-professional calendar IDs in `booking-api/catalog.json` (nimethri, kavinda, don, ravindi, dianaka)
  - Dev bypass: `DEV_FAKE_CALENDAR`

**Email:**
- SMTP (e.g. Gmail app password) via `nodemailer` in `booking-api/mailer.js`
  - Booking confirmation to client; contact-form messages to `CONTACT_TO`
  - Auth: `SMTP_URL` (smtps URL with credentials), `MAIL_FROM`
  - Confirmation silently skipped if `SMTP_URL` unset; contact form errors (502) if unconfigured

**Frontend CDN:**
- cdnjs (Font Awesome 6.0.0) - loaded in page `<head>` of root HTML files

## Data Storage

**Databases:**
- SQLite (built-in `node:sqlite`), table `bookings`, WAL mode
  - Connection: `DB_PATH` (`/data/bookings.db` in container; default `./bookings.db`)
  - Client: raw SQL via `DatabaseSync` in `booking-api/db.js`; transactions use `BEGIN IMMEDIATE`
  - Persistence: Docker named volume `booking-data`

**File Storage:**
- Local filesystem only (static assets in `images/`)

**Caching:**
- None (Express static `maxAge: '1h'`; in-memory rate limiter in `booking-api/contact.js`)

## Authentication & Identity

**Auth Provider:**
- None for end users (no accounts). Booking status endpoint is keyed by unguessable UUID (`GET /api/bookings/:id`).
- PayHere notify authenticated by signature; Google via service account.

## Monitoring & Observability

**Error Tracking:**
- None

**Logs:**
- `console.log/warn/error` to container stdout (`booking-api/server.js`); paid-booking conflicts logged as `PAID BOOKING CONFLICT`

## CI/CD & Deployment

**Hosting:**
- Docker/CasaOS (`docker-compose.casaos.yml`, `Dockerfile`) at `emm.yeetserver.org`; Vercel config present (`vercel.json`)

**CI Pipeline:**
- None detected (no `.github/`)

## Environment Configuration

**Required env vars:**
- `PAYHERE_MERCHANT_ID`, `PAYHERE_MERCHANT_SECRET`, `SITE_ORIGIN`, `API_BASE_URL`, `GOOGLE_SERVICE_ACCOUNT_JSON`, `SMTP_URL`, `MAIL_FROM`, `CONTACT_TO`
- Optional: `PORT`, `TZ`, `PAYHERE_SANDBOX`, `TRUST_PROXY`, `DB_PATH`, `STATIC_DIR`, `DEV_FAKE_CALENDAR`

**Secrets location:**
- `booking-api/.env` and `booking-api/google-sa.json` on the server (gitignored/dockerignored; never baked into the image)

## Webhooks & Callbacks

**Incoming:**
- `POST /api/payhere/notify` - PayHere payment notification (urlencoded); on `status_code=2` marks booking paid, creates calendar event, sends confirmation
- Own API consumed by the site (same origin): `GET /api/catalog`, `GET /api/slots`, `POST /api/bookings`, `GET /api/bookings/:id`, `POST /api/contact` (honeypot field `website`, 5 msgs/10 min per IP)

**Outgoing:**
- PayHere redirects: `return_url` `${SITE_ORIGIN}/booking-confirmed.html?id=...`, `cancel_url` `${SITE_ORIGIN}/booking-cancelled.html`, `notify_url` `${API_BASE_URL}/api/payhere/notify`
- Port 8092 is a transitional alias for the old `emm-api.yeetserver.org` notify target

---

*Integration audit: 2026-10-18*

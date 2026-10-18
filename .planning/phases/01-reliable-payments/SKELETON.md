# Walking Skeleton — Every Mind Matters — Website Launch

**Phase:** 1 (Reliable Payments)
**Generated:** 2026-10-18

**Brownfield note:** this project was onboarded from a working codebase. Routing, the SQLite database, the booking UI and the Docker deployment already exist, so nothing below is scaffolded from scratch. This file records the architecture Phase 1 builds on and the one new end-to-end slice Phase 1 adds. Later phases extend that slice without changing these decisions.

## Capability Proven End-to-End

A PayHere-signed notify for a pending booking marks it `paid`, persists the post-payment work in SQLite inside the same transaction, and a sweep then creates the calendar event and sends the confirmation email. The whole path is reachable from an importable `createApp()` with stubbed calendar and mail, so it runs under `npm --prefix booking-api test`. The production entry path itself (`node server.js`: open `DB_PATH`, resume queued work on boot, listen, kick the sweep after a notify) is exercised by a process-level test that runs the real modules offline against a temporary database.

## Existing Architecture This Phase Builds On (unchanged)

- Hand-authored static site (`*.html`, `js/`, `css/`) served by the same Express process as the API, one origin.
- `booking-api/server.js`: Express 4 routes (`/api/catalog`, `/api/slots`, `/api/bookings`, `/api/payhere/notify`, `/api/contact`, `/api/bookings/:id`).
- `node:sqlite` single synchronous connection in WAL mode (`booking-api/db.js`), `bookings` status machine `pending` to `paid` | `failed` | `expired` | `conflict`.
- PayHere notify verified by md5sig, merchant id, amount and currency (`booking-api/payhere.js`).
- Google Calendar via a service account (`booking-api/calendar.js`), SMTP via nodemailer (`booking-api/mailer.js`).
- One Docker container on CasaOS (`Dockerfile`, `docker-compose.casaos.yml`), `CMD ["node", "server.js"]`.

## Architectural Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Framework | Express 4 plus hand-authored HTML/JS, no framework (existing) | Project constraint: no framework migration |
| Data layer | `node:sqlite` single connection, WAL (existing). New `jobs` table added with `CREATE TABLE IF NOT EXISTS` (columns: id, booking_id, kind, attempts, next_attempt, status, last_error, created; `UNIQUE (booking_id, kind)`) | D-01 (rated costly): persisted work survives restarts; a new table means existing `bookings` rows need no migration and existing paid rows are not backfilled |
| App composition | `createApp({ db, catalog, env, calendar, mailer, onWorkQueued })` returns `{ app, sweep }`. An `import.meta.main` entry guard (with a realpath fallback for older Node) opens the real DB, starts the sweep, then listens | TEST-01 / D-10: importing `server.js` has no side effects; Google and SMTP are injected so tests stub them |
| Background work | Persisted jobs plus a sweep: lease-claimed with a guarded `UPDATE ... WHERE status='pending' AND next_attempt <= now`, backoff 1, 5, 10, 15, 30 minutes, 6 attempts, interval timer `unref()`'d, one run on boot | D-01 / D-02. Single process with one shared synchronous connection, so no `await` inside a transaction |
| Idempotency | Notify claim transaction (`.changes` guard; a verified success callback claims `pending`, `expired` and `failed` bookings so none is silently ignored, D-12), `UNIQUE (booking_id, kind)` with `INSERT OR IGNORE`, deterministic Google Calendar event id (booking UUID without dashes) | D-03: no duplicate events or emails |
| Trust boundary | PayHere signature, merchant id, amount, currency (existing, now regression-tested). Admin alerts go to the existing `CONTACT_TO` | D-06: no new environment variable |
| Deployment | Single Docker container on CasaOS (existing, unchanged) | Hosting constraint |
| Directory layout | Flat `booking-api/*.js`, co-located `<module>.test.js`, shared test helper `booking-api/testkit.js` (name avoids the runner's test-file globs) | Matches the existing convention |

## Stack Touched in Phase 1

- [x] Project scaffold: exists (Express app, `npm test` through `node --test`); Phase 1 adds the `createApp` factory seam and `testkit.js`
- [x] Routing: one real route exercised end to end, `POST /api/payhere/notify`
- [x] Database: a real read and write on both tables (`bookings` status claim, `jobs` insert, claim, finish)
- [x] UI: `js/booking-status.js` tells a paid client their Meet link arrives by email shortly (D-04); it reads `GET /api/bookings/:id`
- [x] Deployment: unchanged container; documented local full-stack run below

Local full-stack run (offline, nothing is sent): from the repository root run `DB_PATH=/tmp/emm-skeleton.db DEV_FAKE_CALENDAR=1 SMTP_URL='smtp://localhost?jsonTransport=true' MAIL_FROM='EMM <test@example.test>' CONTACT_TO=owner@example.test PAYHERE_MERCHANT_ID=M1 PAYHERE_MERCHANT_SECRET=sec node booking-api/server.js`. Automated proof of the slice and of the entry path: `npm --prefix booking-api test -- server.test.js` (the entry-module test spawns `node server.js` against a temporary database with the same offline settings as the run above, seeds one queued paid booking, and checks boot resume, listening and the post-notify kick).

## Out of Scope (Deferred to Later Slices)

- Online or in-person booking choice and real practitioner data (Phase 2)
- Env fail-fast, secret rotation, non-root allowlisted container (Phase 3)
- Rate limits on `/api/bookings` and `/api/slots`, input length validation (later milestone)
- Automated refunds, rescheduling, an admin dashboard (refunds stay manual per D-09)
- Horizontal scaling: one process and one SQLite file remain the model

## Subsequent Slice Plan

Each later phase adds one vertical slice on top of this skeleton without altering its architectural decisions:

- Phase 2: clients choose online or in-person first and only see options that are really bookable (reuses `createApp` for booking-creation tests)
- Phase 3: the server refuses to start in an unsafe configuration and the container exposes only site and API files
- Phase 4: real or reviewable content, dead wizard code removed, sitemap, canonical and robots
- Phase 5: launch checklist and a sandbox smoke test on the deployed container

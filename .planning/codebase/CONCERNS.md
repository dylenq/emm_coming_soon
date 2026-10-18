---
last_mapped_commit: d5d83f6e7be2f53f061c4058db350d75a1ec1c2b
last_mapped_at: 2026-10-18
---
# Codebase Concerns

**Analysis Date:** 2026-10-18

Verified against current code and `AUDIT.md`. Items from `AUDIT.md` that still hold are marked "(AUDIT.md)". Items in `AUDIT.md` that are stale are listed under "AUDIT.md Staleness".

## Tech Debt

**Dead legacy booking wizard in `js/script.js`:**
- Issue: `handleBookingFormSubmit`, `resetBookingForm`, step validation and `currentService`/`currentStep` logic target `#booking-form`, which no HTML page contains (only `#booking-form-v2` in `professionals.html`). `handleBookingFormSubmit` is a fake 2-second submit that claims "Booking request submitted successfully" without sending anything.
- Files: `js/script.js` (about lines 380-390, 560-600), `professionals.html`
- Impact: Dead code in a 890-line file. If someone re-adds a `#booking-form` element, users get a fake success and lose the booking.
- Fix approach: Delete the legacy wizard code and the matching CSS in `css/styles.css`; keep `js/booking.js` as the only booking path.

**Hand-minified assets with no build tooling:**
- Issue: `css/styles.min.css` and `js/script.min.js` are generated manually (`npx csso`, `npx terser`) from `css/styles.css` and `js/script.js`. There is no `package.json` at the root and no CI. All 27 HTML pages load only the `.min` files.
- Files: `css/styles.css`, `css/styles.min.css`, `js/script.js`, `js/script.min.js`
- Impact: Editing the source without re-minifying silently has no effect on the live site; forgetting is easy.
- Fix approach: Add a root `package.json` with `build:css`/`build:js` scripts, or drop minification and serve the sources with gzip/brotli from Express.

**AUDIT.md workflow instructions reference old paths (AUDIT.md):**
- Issue: The "Workflow going forward" section says `styles.css`/`script.js` at repo root, but they now live in `css/` and `js/`. It also references `_backup_pre_optimization/`, which does not exist in the repo (it is only listed in `.gitignore`, `.dockerignore`, `.vercelignore` and `Dockerfile`).
- Files: `AUDIT.md`, `_partials/sync.py`
- Impact: The next editor following the doc runs commands against nonexistent paths. Rollback instructions are void.
- Fix approach: Rewrite the workflow section with the real paths; remove the backup claim.

**Nav/footer injection via Python script (`_partials/sync.py`) (AUDIT.md):**
- Issue: The nav/footer is duplicated into 27 HTML files by a script, not included at runtime. Any edit to `_partials/nav.html` or `_partials/footer.html` requires re-running `python3 _partials/sync.py`, and drift is possible (it happened once per AUDIT.md Round 4). The doc says "25 pages" but there are now 27 HTML files.
- Files: `_partials/sync.py`, `_partials/nav.html`, `_partials/footer.html`, all root `*.html`
- Impact: Inconsistent navigation across pages if a file is hand-edited or sync is skipped.
- Fix approach: Add a check mode to `sync.py` (exit non-zero on drift) and run it before commit.

**Duplicate `@media (max-width: 768px)` blocks (AUDIT.md, still skipped):**
- Issue: Three overlapping 768px blocks (one print-inclusive) in `css/styles.css` (2828 lines). Never merged.
- Files: `css/styles.css`
- Impact: Cascade order surprises when editing mobile styles.
- Fix approach: Manual visual pass, then merge.

**Hard-coded Font Awesome 6.0.0 from CDN without SRI:**
- Issue: All pages load `https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0/css/all.min.css` with `media="print" onload` and no `integrity` attribute.
- Files: all root `*.html`
- Impact: Third-party CDN dependency for icons (outage = missing icons); no integrity guarantee; old version.
- Fix approach: Self-host a subset of icons (SVG sprite) or add `integrity` + `crossorigin`.

**Single-DB, schemaless migrations:**
- Issue: `booking-api/db.js` uses `CREATE TABLE IF NOT EXISTS` only; there is no migration mechanism. Statuses (`pending`, `paid`, `expired`, `failed`, `conflict`) are free-form strings. `amount` is stored as REAL. No indexes beyond the primary key.
- Files: `booking-api/db.js`, `booking-api/server.js`
- Impact: Any schema change requires manual handling on the production volume; slot/clash queries on `(pro, status, start, end)` do full scans as the table grows.
- Fix approach: Add a `PRAGMA user_version` migration step and an index on `(pro, status, start)`; store amount as integer cents/LKR.

## Known Bugs

**Late-paid booking in `conflict` state has no operator alert beyond a log line:**
- Symptoms: When a PayHere payment lands after the hold lapsed and the slot was re-taken, the booking becomes `conflict` and only `console.error` is emitted. The client is told "We'll contact you" by `js/booking-status.js`, but no one is notified.
- Files: `booking-api/server.js` (notify handler, about lines 99-125), `js/booking-status.js`
- Trigger: Pay after the 10-minute hold (`HOLD_MS`) while another client books the same slot.
- Workaround: Operator must watch container logs for `PAID BOOKING CONFLICT`.
- Fix approach: Email `CONTACT_TO` via `sendContact`-style mail on conflict.

**Post-payment failure leaves a `paid` booking with no calendar event or confirmation:**
- Symptoms: After status is set to `paid`, the Google Calendar insert and confirmation email run after the response. On failure they only log `post-payment step failed`. `event_id` stays null; no retry exists. A failed email after a successful event also loses the Meet link delivery (the client can still see it on the status page only if `meet_link` was saved, which it is).
- Files: `booking-api/server.js` (end of `/api/payhere/notify`), `booking-api/calendar.js`, `booking-api/mailer.js`
- Trigger: Google API outage, quota, wrong `calendarId`, SMTP failure.
- Workaround: Manual calendar entry from DB.
- Fix approach: Add a retry job that scans `status='paid' AND event_id IS NULL`; alert on failure.

**Booked slot is invisible to the calendar until payment (single-calendar race with external events):**
- Symptoms: Slots are computed from Google freebusy plus the local DB. A pro's manual calendar event made between payment and event creation is not re-checked at creation time; `createEvent` does not verify freebusy.
- Files: `booking-api/server.js`, `booking-api/calendar.js`
- Impact: Possible double-booking against externally created events (small window).
- Fix approach: Re-check freebusy inside the notify path and route to `conflict` if busy.

**`booking.js` `$("bk-date").min` is named `tomorrow` but is set to today:**
- Symptoms: Variable `tomorrow` holds today's date in Asia/Colombo. Harmless since the server enforces `minNoticeHours`, but users can pick days with zero slots.
- Files: `js/booking.js` (in `openBookingModal`)
- Fix approach: Add one day or rename; or derive from `minNoticeHours`.

**`js/booking-status.js` swallows errors silently (`catch {}`):**
- Symptoms: Network or JSON parse errors on the poll are ignored; a 404 from `/api/bookings/:id` parses as JSON-less and falls through to the 20-try loop (about 60 seconds) before showing "Still confirming".
- Files: `js/booking-status.js`
- Fix approach: Handle `r.status === 404` explicitly as "Booking not found".

**Placeholder content still live (AUDIT.md):**
- Symptoms: "More Photos Coming Soon" block in `gallery.html` (line ~198); empty "Our Journey" slot with TODO comment in `about.html` (line ~289).
- Files: `gallery.html`, `about.html`
- Fix approach: Supply real photos or remove the blocks.

**Contact page lists a personal Gmail as the public contact address:**
- Symptoms: `contact.html` (line ~135) shows `mailto:` to a personal developer-style address, matching the placeholder `calendarId` for `nimethri` in `booking-api/catalog.json`.
- Files: `contact.html`, `booking-api/catalog.json`
- Fix approach: Replace with the organization's address before launch.

## Security Considerations

**PayHere sandbox merchant secret is in git history (AUDIT.md):**
- Risk: Commit `9a91c72` committed `booking-api/.env.example` with the PayHere merchant ID and secret populated. `AUDIT.md` says they were blanked in a later commit, but history retains them (`git log --all -S` finds the value in that commit).
- Files: `booking-api/.env.example` (history only)
- Current mitigation: Current file has blank values; `.env` is git-ignored.
- Recommendations: Rotate the PayHere secret (and confirm it was sandbox-only); consider history rewrite if the repo is or will be public. Do not copy the old value into any doc.

**Booking status endpoint is unauthenticated and keyed only by UUID:**
- Risk: `GET /api/bookings/:id` returns status, start time and the Google Meet link to anyone with the UUID. The UUID is in the PayHere return URL (`?id=`), so it can leak via browser history or Referer to third parties (Font Awesome CDN on the confirmed page).
- Files: `booking-api/server.js`, `booking-confirmed.html`, `js/booking-status.js`
- Current mitigation: `crypto.randomUUID()` is unguessable.
- Recommendations: Add `<meta name="referrer" content="no-referrer">` on `booking-confirmed.html`; consider omitting `meetLink` unless needed.

**Plaintext PII with no retention policy:**
- Risk: `bookings` stores name, email, phone and free-text session notes (potentially mental-health information) in an unencrypted SQLite file at `/data/bookings.db`, and notes are copied into Google Calendar event descriptions.
- Files: `booking-api/db.js`, `booking-api/server.js`, `booking-api/calendar.js`
- Current mitigation: DB file is git-ignored and excluded from the Docker image via `booking-api/.dockerignore`.
- Recommendations: Define retention/deletion; avoid copying notes into calendar descriptions; document in `privacy.html`; encrypt the volume or backups.

**No input length/type validation on `POST /api/bookings`:**
- Risk: `name`, `phone`, `notes` have no length limit or type check (only the 10 KB JSON body cap); `String(name)` is used but `email`/`phone` are inserted as given. Non-string values could break SQLite binding (500). Values flow into the PayHere form and into email/calendar text.
- Files: `booking-api/server.js` (POST `/api/bookings`)
- Fix approach: Reuse `validateContact`-style limits and type checks from `booking-api/contact.js`.

**No rate limiting on booking and slot endpoints:**
- Risk: Only `/api/contact` is limited (`rateLimiter` in `booking-api/contact.js`). `/api/slots` calls Google freebusy on every request (quota exhaustion); `/api/bookings` can create unlimited 10-minute holds, blocking all slots for a professional (hold-squatting DoS).
- Files: `booking-api/server.js`
- Recommendations: Per-IP limits on `/api/bookings` and `/api/slots`; cache freebusy for a short TTL; cap pending holds per email/IP.

**In-memory rate limiter bypassable when `TRUST_PROXY` is unset:**
- Risk: Behind CasaOS/reverse proxy without `TRUST_PROXY`, `req.ip` is the proxy IP, so all visitors share one bucket (legitimate users get 429 after 5 messages) or, if misconfigured high, `X-Forwarded-For` can be spoofed. The Map resets on restart.
- Files: `booking-api/contact.js`, `booking-api/server.js`
- Recommendations: Document and set `TRUST_PROXY=1` in the deployment; consider a shared store only if scaled out.

**CORS origin may be undefined:**
- Risk: `cors({ origin: env.SITE_ORIGIN })` with unset env falls back to allowing all origins (`origin: undefined` behaves as default `*`). Same-origin serving makes CORS unnecessary in the Docker deployment.
- Files: `booking-api/server.js` (line 21)
- Recommendations: Fail fast at startup if required env vars (`SITE_ORIGIN`, `API_BASE_URL`, `PAYHERE_MERCHANT_ID`, `PAYHERE_MERCHANT_SECRET`) are missing, or disable CORS when `STATIC_DIR` is set.

**MD5-based PayHere signatures and non-constant check order:**
- Risk: PayHere mandates MD5; `verifyNotify` is correctly timing-safe. However `verifyNotify` reads `merchant_id` from the body and the handler checks `b.merchant_id !== env.PAYHERE_MERCHANT_ID` after. If `PAYHERE_MERCHANT_SECRET` is unset, `md5(undefined)` throws (500, not a bypass).
- Files: `booking-api/payhere.js`, `booking-api/server.js`
- Recommendations: Startup env validation (above).

**No security headers or CSP:**
- Risk: Express serves the static site with no `helmet`-style headers (CSP, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`). `vercel.json` has no `headers` block either. Inline `onclick` attributes (`openBookingModal('...')` in `professionals.html`) block a strict CSP.
- Files: `booking-api/server.js`, `vercel.json`, `professionals.html`
- Recommendations: Add `helmet` (or manual headers); move inline handlers to `addEventListener`.

**`innerHTML` with server-supplied strings in `js/booking.js`:**
- Risk: `$("bk-type").innerHTML = pro.sessions.map(... ${s.label} ...)` interpolates catalog labels unescaped. Source is the first-party `catalog.json`, so low risk today.
- Files: `js/booking.js`
- Recommendations: Build `<option>` elements with `textContent`.

**Dockerfile copies the whole repo into the served directory:**
- Risk: `COPY . /app/public` then `rm -rf` of a denylist. Anything not in the list is public (e.g. `.claude/`, `.planning/`, `.vscode/`, `graphify-out/`, `.git` if not excluded by `.dockerignore`). New dev files are exposed by default.
- Files: `Dockerfile`, `.dockerignore`
- Recommendations: Switch to an allowlist (copy only `*.html`, `css/`, `js/`, `images/`, `favicon.svg`, `robots.txt`) or confirm `.dockerignore` covers `.git`, `.planning`, `.claude`, `graphify-out`.

**Container runs as root:**
- Risk: `Dockerfile` has no `USER` directive (`node:24-alpine` ships a `node` user).
- Files: `Dockerfile`
- Recommendations: Add `USER node` and `chown` the `/data` volume.

## Performance Bottlenecks

**Uncached Google freebusy call on every slots request:**
- Problem: `/api/slots` hits Google Calendar on every date/type change in the booking modal.
- Files: `booking-api/server.js` (`openSlots`), `booking-api/calendar.js`
- Cause: No cache; `/api/bookings` additionally repeats the full `openSlots` computation.
- Improvement path: 30-60 s in-memory TTL cache keyed by calendar and date.

**Large CSS/JS sources and unminified fallbacks:**
- Problem: `css/styles.min.css` is 42 KB, `js/script.min.js` 18 KB, loaded on every page; the booking and legacy wizard code is in the shared bundle.
- Files: `css/styles.min.css`, `js/script.min.js`
- Improvement path: Remove dead code (see Tech Debt); split page-specific JS.

**Images not yet WebP; team photos 60-96 KB (AUDIT.md):**
- Files: `images/team/`, `images/services/service-illustration.jpeg`
- Improvement path: WebP export (est. 30-50% saving).

**Static asset caching:**
- Problem: `express.static(..., { maxAge: '1h' })` applies to CSS/JS/images alike while filenames are unversioned (`css/styles.min.css`), so cache-busting on updates is impossible beyond the hour.
- Files: `booking-api/server.js`
- Improvement path: Longer maxAge for `images/`, version-query or hashed filenames for CSS/JS.

## Fragile Areas

**Payment flow state machine in `/api/payhere/notify`:**
- Files: `booking-api/server.js`
- Why fragile: Manual `BEGIN IMMEDIATE`/`COMMIT`/`ROLLBACK` with early returns; the claim accepts `expired` as a claimable state; failure statuses only update `pending`; `status_code` 0 (pending) or -1/-2/-3 are handled loosely (`Number(b.status_code) < 0`). The `POST /api/bookings` insert block is mis-indented and uses `db.exec('ROLLBACK')` in two places.
- Safe modification: Extract a `claimPayment(bk)` function and unit test with an in-memory DB (`DB_PATH=:memory:`).
- Test coverage: None for server routes.

**Time zone handling:**
- Files: `booking-api/slots.js`, `booking-api/server.js`, `js/booking.js`
- Why fragile: Asia/Colombo is hard-coded as `+05:30`; the date key in `/api/bookings` comes from `toLocaleDateString('en-CA', { timeZone: 'Asia/Colombo' })`. Safe today (no DST), but `TZ` in `.env.example` and the server's local time are irrelevant only if nobody uses `getDay`/local Date methods. `weekday()` uses `getUTCDay()` on a `T12:00+05:30` date, which is correct but subtle.
- Safe modification: Keep all computations in ISO/UTC; add tests around midnight boundaries.

**Catalog placeholders gate booking (AUDIT.md item 0):**
- Files: `booking-api/catalog.json`
- Why fragile: Four of five professionals use `REPLACE@group.calendar.google.com`; `nimethri` points to a personal Gmail calendar. Prices are all placeholder 4000 LKR and hours are placeholders. `professionals.html` shows booking buttons for these professionals, and `/api/slots` returns 502 "Calendar unavailable" for them. Nothing validates the catalog at startup.
- Safe modification: Fill real IDs, share each calendar with the service account, and add a startup check that rejects `REPLACE@` IDs when `DEV_FAKE_CALENDAR` is unset.

**Dev bypass flag in production code:**
- Files: `booking-api/calendar.js`, `booking-api/.env.example`
- Why fragile: `DEV_FAKE_CALENDAR` returns no busy times and fake Meet links. If left set in production, every slot appears free and no real calendar events are created while clients are charged.
- Safe modification: Refuse to start when `DEV_FAKE_CALENDAR` is set and `PAYHERE_SANDBOX=false`.

**Single-process, single-file SQLite on a Docker volume:**
- Files: `booking-api/db.js`, `docker-compose.casaos.yml`
- Why fragile: `DB_PATH` must be `/data/bookings.db` in `.env` or the DB lands in the container layer and is lost on rebuild (default is `./bookings.db`). No backup. Cannot scale beyond one instance.
- Safe modification: Default `DB_PATH` to `/data/bookings.db` when `STATIC_DIR` is set; document backups.

**Transitional second port mapping:**
- Files: `docker-compose.casaos.yml`
- Why fragile: Port `8092:3000` is a temporary mapping for the retired `emm-api.yeetserver.org` proxy.
- Safe modification: Remove once pending PayHere notify callbacks for pre-merge bookings are done.

## Scaling Limits

**Booking holds and in-memory rate limiter:**
- Current capacity: One Node process; limiter state and SQLite connection are process-local.
- Limit: Horizontal scaling breaks rate limiting and risks SQLite write contention.
- Scaling path: Not needed at current traffic; move to Postgres/Redis only if multi-instance.

## Dependencies at Risk

**Express 4 and Node built-in `node:sqlite`:**
- Risk: `node:sqlite` (`DatabaseSync`) requires Node 22.5+/24 and was experimental in earlier releases; the Dockerfile pins `node:24-alpine`, but `booking-api/package.json` has no `engines` field, so local dev on older Node fails.
- Impact: Runtime failure on older Node.
- Migration plan: Add `"engines": {"node": ">=24"}`; keep image tag pinned to a minor.

**Unpinned floating base image and `googleapis` size:**
- Risk: `googleapis` (^144) is very large for a single calendar use; `node:24-alpine` floats. 
- Migration plan: Use `@googleapis/calendar`; pin image digest.

## Missing Critical Features

**Production domain-dependent SEO (AUDIT.md item 1):**
- Problem: No `sitemap.xml`, `og:url`, `og:image` or `<link rel="canonical">` (0 occurrences in `index.html`). `robots.txt` exists.
- Blocks: Proper link previews and search indexing.

**Refunds / cancellation / rescheduling:**
- Problem: No endpoint or admin tooling; `conflict` and `failed` outcomes need manual PayHere dashboard refunds. The confirmation email promises 24-hour reschedule notice with no mechanism.
- Files: `booking-api/server.js`, `booking-api/mailer.js`

**Admin visibility:**
- Problem: No way to list bookings except querying SQLite directly.

**Production mail configuration:**
- Problem: `SMTP_URL`, `MAIL_FROM`, `CONTACT_TO` must be set (AUDIT.md). `sendConfirmation` silently skips sending when `SMTP_URL` is missing (a paid client gets no email); `sendContact` correctly throws.
- Files: `booking-api/mailer.js`

**No analytics backend:** `trackEvent` in `js/script.js` is called for form events; confirm it is a no-op or wired to a real provider.

## Test Coverage Gaps

**Server routes and payment flow:**
- What's not tested: `/api/bookings` hold/clash logic, `/api/payhere/notify` (valid/invalid signature, amount mismatch, late payment `conflict`, idempotency), `/api/bookings/:id`, `payhere.js` hashing, `calendar.js`, `mailer.js`.
- Files: `booking-api/server.js`, `booking-api/payhere.js`
- Risk: Money-handling logic with zero automated tests; the only suites are `booking-api/slots.test.js` and `booking-api/contact.test.js` (8 tests total). `server.js` runs `app.listen` at import time, so it cannot be imported by tests.
- Priority: High

**Frontend:**
- What's not tested: `js/booking.js`, `js/booking-status.js`, `js/script.js` (890 lines), nav/footer sync drift, broken links (AUDIT.md claims 0 broken links via a one-off check, not automated).
- Priority: Medium

**CI:**
- No CI pipeline exists; `npm test` in `booking-api/` is run manually.
- Priority: Medium

## AUDIT.md Staleness

- Page counts say 24/25 pages; the repo has 27 HTML files (adds `blog.html`, `booking-confirmed.html`, `booking-cancelled.html`).
- Refers to `_backup_pre_optimization/` for rollback; the folder does not exist in the repo.
- Refers to `styles.css`, `script.js`, `styles.min.css`, `script.min.js` at repo root; they live in `css/` and `js/`.
- Round 5 says "8/8 passing": 8 `test(` calls exist across two test files; no change needed.
- Claim "Secrets removed from `.env.example`" is true for the working tree but not for git history (see Security).
- Contact form, late-payment conflict, invalid-time 400 and Back-button fixes verified present in `js/script.js`, `booking-api/server.js`, `js/booking.js`.

---

*Concerns audit: 2026-10-18*

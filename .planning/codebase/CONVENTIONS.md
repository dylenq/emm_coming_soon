---
last_mapped_commit: 72d86767c83a5479a5dadf831ffa5cfa6eb20550
last_mapped_at: 2026-10-20
---
# Coding Conventions

**Analysis Date:** 2026-10-20

No linter, formatter, or editorconfig is configured (no `.eslintrc*`, `.prettierrc*`, `biome.json`, `.editorconfig`). Conventions below are inferred from existing code; match them.

## Naming Patterns

**Files:**
- HTML pages: lowercase kebab-case at repo root, e.g. `service-life-coaching.html`, `booking-confirmed.html`. Service pages use the `service-<name>.html` prefix.
- Browser JS: `js/<purpose>.js` lowercase (`js/booking.js`, `js/booking-status.js`, `js/script.js`). Pages load the minified `js/script.min.js` and `css/styles.min.css`.
- API modules: single-noun lowercase in `booking-api/` (`slots.js`, `payhere.js`, `mailer.js`); tests sit beside as `<module>.test.js`. Shared test helpers live in `booking-api/testkit.js` (deliberately not `*.test.js`, so `node --test` does not run it as a suite). Operator CLIs are plain modules with a `main` guard (`booking-api/smoke.js`, `booking-api/check-catalog.js`).

**Functions:**
- camelCase, verb-first: `computeSlots`, `validateContact`, `verifyNotify`, `openSlots`, `handleContactFormSubmit`, `toggleMobileMenu`, `setupFormValidation`.
- Event handlers in `js/script.js` use `handle*`; init routines use `setup*`.

**Variables:**
- camelCase; module constants UPPER_SNAKE (`OFFSET`, `STEP_MIN`, `LIMITS`, `HOLD_MS`, `EMAIL_RE`).
- DB columns and PayHere fields are snake_case (`hold_expires`, `meet_link`, `merchant_id`); map to camelCase in JSON responses (`meetLink`).
- Env vars UPPER_SNAKE (`SMTP_URL`, `PAYHERE_MERCHANT_ID`, `DEV_FAKE_CALENDAR`).

**CSS:**
- Classes are kebab-case, component-prefixed: `.about-card`, `.contact-grid`, `.btn-primary`, `.nav-link`; booking widget uses `bk-` ids (`#bk-type`, `#bk-slots`).
- Design tokens are CSS custom properties in `:root` of `css/styles.css` (`--space-md`, `--radius-lg`, `--shadow-md`, `--text-muted`, `--transition-fast`). Use them instead of literal values.

## Code Style

**Formatting:**
- Browser JS (`js/*.js`): no semicolons, double quotes, 2-space indent, arrow functions (`js/booking.js`, `js/script.js`).
- Server JS (`booking-api/*.js`): semicolons, single quotes, 2-space indent, ES modules (`"type": "module"` in `booking-api/package.json`), dense one-line style allowed. Some files omit semicolons in places (`booking-api/calendar.js`); prefer semicolons for new server code.
- HTML: 2-space indent, `<meta>` tags self-closed with ` />`.
- CSS: 2-space indent, one declaration per line, section comments like `/* Reset and Base Styles */`.

**Linting:** None. Do not assume auto-formatting.

## Import Organization

**Order (server, `booking-api/server.js`):**
1. Third-party packages (`express`, `cors`)
2. Node built-ins with `node:` prefix (`node:crypto`, `node:fs`)
3. Local modules with explicit `.js` extension (`./db.js`, `./slots.js`)

**Path Aliases:** None. Browser JS is classic script (no modules/bundler); `js/booking.js` wraps itself in `;(() => { ... })()` and exposes only `window.openBookingModal`. Follow this IIFE pattern for new page scripts.

## Error Handling

**Server patterns:**
- Validation functions return `{ error }` or `{ value }` rather than throwing (`booking-api/contact.js`); routes translate to `res.status(400).json({ error })`.
- Route handlers wrap in `try/catch`, `console.error(e)`, and return a generic user-safe message with a status code: 502 for upstream (calendar/mail), 500 internal, 409 slot conflict, 429 rate limit (`booking-api/server.js`).
- Responses are always `{ error: '<human message>' }` JSON; never leak stack traces.
- Payment webhook: reject with bare `res.sendStatus(400)` on bad signature/amount, verify with `crypto.timingSafeEqual` (`booking-api/payhere.js`).
- DB writes that must be atomic use `BEGIN IMMEDIATE` ... `COMMIT`, `ROLLBACK` in `catch`.
- Optional integrations degrade with `console.warn` (`sendConfirmation` skips if `SMTP_URL` unset); mandatory ones throw (`sendContact`).
- Dev switches via env: `DEV_FAKE_CALENDAR` short-circuits Google Calendar.
- Startup config: `checkEnv(env)` (`booking-api/config.js`) returns `{ errors, warnings }`. Problems are errors when `NODE_ENV=production` and warnings otherwise. Messages name the variable only and never echo its value. The entry prints `config error: ...` / `config warning: ...` to stderr and exits 1 on errors.
- Post-payment side effects (calendar event, emails) run through a durable retry queue (`booking-api/jobs.js`: `enqueue`, `runSweep`, `retryDelay`, `MAX_ATTEMPTS`); handlers throw to request a retry and an admin alert is sent when attempts run out.
- Practitioner data may be partial: gate features on `missingOnline(pro)` / `isOnlineBookable(pro)` / `inPersonUrl(pro)` (`booking-api/practitioners.js`), never on ad hoc field checks. Placeholder calendar IDs look like `REPLACE@group.calendar.google.com`.

**Client patterns:**
- Wrap `fetch` in a helper that parses JSON with `.catch(() => ({}))` and throws `Object.assign(new Error(msg), { status })` (`js/booking.js` `api()`); callers show `err.message` in an error element and branch on `err.status`.
- Polling code swallows transient errors with empty `catch {}` and retries (`js/booking-status.js`).

## Logging

**Framework:** `console` only (`console.error`, `console.warn`, one `console.log` at startup).
- Log failures server-side with context ids (`console.error('post-payment step failed for', bk.id, e)`). Do not log secrets or request bodies.

## Comments

**When to Comment:**
- Short comments explain *why*/invariants: timezone assumptions (`booking-api/slots.js`), payment hash formulas (`booking-api/payhere.js`), race-condition reasoning (`booking-api/server.js`).
- Each file starts with a one-line purpose comment.
- No JSDoc/TSDoc anywhere.

## Function Design

**Size:** Pure helpers are small (<25 lines) and exported for testing (`computeSlots`, `validateContact`, `rateLimiter`, `verifyNotify`, `checkEnv` in `booking-api/config.js`, `missingOnline`/`publicEntry` in `booking-api/practitioners.js`, `retryDelay`/`runSweep` in `booking-api/jobs.js`). `booking-api/server.js` exposes `createApp({ db, catalog, env, calendar, mailer, onWorkQueued })`, which takes every dependency as a parameter; the process entry (listen, open DB, `checkEnv`) only runs when the file is the entry (`import.meta.main`, with a `realpathSync(process.argv[1])` fallback). Importing `server.js` must never listen or create a DB file.

**Parameters:** Use a single destructured object for multi-arg functions (`computeSlots({ date, pro, minutes, busy, now })`). Inject time as a defaulted parameter (`now = new Date()`, `rateLimiter(key, now = Date.now())`, `enqueue(db, id, kind, now = Date.now())`) so tests are deterministic. Inject filesystem and other I/O through a defaulted `deps` object: `checkEnv(env, deps = {})` uses `(deps.statSync ?? statSync)(key)` and `(deps.accessSync ?? accessSync)(key, constants.R_OK)`. Pass `env` explicitly rather than reading `process.env` inside logic.

**Return Values:** Arrays/empty arrays over null for lists; `null` for invalid lookups (`openSlots`).

## Module Design

**Exports:** Named exports only (`export function`, `export const`); no default exports. Lazy singletons via `??=` (`booking-api/mailer.js`, `booking-api/calendar.js`).

**Barrel Files:** None.

## Site-Wide Conventions

- Timezone is fixed `Asia/Colombo` (+05:30); always pass `timeZone: 'Asia/Colombo'` when formatting dates (`js/booking.js`, `booking-api/mailer.js`).
- Currency is LKR; amounts formatted via `fmtAmount` (2 dp) for PayHere.
- Nav and footer are duplicated into every page; edit `_partials/nav.html` / `_partials/footer.html` then run `python3 _partials/sync.py`. Never hand-edit nav/footer in individual pages.
- After editing `css/styles.css` or `js/script.js`, regenerate the minified files with throwaway pinned `npx` calls and no root `package.json` or saved dependency: `npx --yes terser@5 js/script.js -c -m -o js/script.min.js` and `npx --yes csso-cli@4 css/styles.css -o css/styles.min.css`. Always pin the major version (supply-chain rule); if a minifier fails, report it rather than hand-editing the `.min` file. Pages reference the `.min` files. `css/booking.css`, `js/booking.js` and `js/booking-status.js` are loaded unminified.
- `python3 _partials/sync.py` is idempotent and all-or-nothing: it renders every root `*.html` first, prints a per-page `changed` / `no-op` / `skipped` line, and writes nothing (exit 1) if any page is skipped because its nav, footer or description meta is not in the expected form. It also writes canonical/`og:url`, `noindex` for `NOINDEX_PAGES`, `sitemap.xml` and the `robots.txt` Sitemap line from one origin: `SITE_URL` env var, else `siteUrl` in `site.config.json`. Invalid origins exit 2. Re-run it after any page or partial edit and commit the result.
- Python (`_partials/sync.py`): 4-space indent, double quotes, module docstring, `pathlib`, `re.compile` patterns at module level.
- Accessibility: pages include a `.skip-link`, ARIA attributes (`aria-expanded`, `role="radio"`/`aria-checked`), and `prefers-reduced-motion` CSS. Keep these on new UI.
- Contact form uses a hidden `website` honeypot field checked in `booking-api/server.js`.
- API and site share one origin; client `API` base is `""` (relative `/api/...`).

---

*Convention analysis: 2026-10-20*

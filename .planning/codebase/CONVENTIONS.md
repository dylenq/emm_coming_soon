---
last_mapped_commit: d5d83f6e7be2f53f061c4058db350d75a1ec1c2b
last_mapped_at: 2026-10-18
---
# Coding Conventions

**Analysis Date:** 2026-10-18

No linter, formatter, or editorconfig is configured (no `.eslintrc*`, `.prettierrc*`, `biome.json`, `.editorconfig`). Conventions below are inferred from existing code; match them.

## Naming Patterns

**Files:**
- HTML pages: lowercase kebab-case at repo root, e.g. `service-life-coaching.html`, `booking-confirmed.html`. Service pages use the `service-<name>.html` prefix.
- Browser JS: `js/<purpose>.js` lowercase (`js/booking.js`, `js/booking-status.js`, `js/script.js`). Pages load the minified `js/script.min.js` and `css/styles.min.css`.
- API modules: single-noun lowercase in `booking-api/` (`slots.js`, `payhere.js`, `mailer.js`); tests sit beside as `<module>.test.js`.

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

**Size:** Pure helpers are small (<25 lines) and exported for testing (`computeSlots`, `validateContact`, `rateLimiter`, `verifyNotify`). Route handlers in `booking-api/server.js` are large inline closures.

**Parameters:** Use a single destructured object for multi-arg functions (`computeSlots({ date, pro, minutes, busy, now })`). Inject time as a defaulted parameter (`now = new Date()`, `rateLimiter(key, now = Date.now())`) so tests are deterministic.

**Return Values:** Arrays/empty arrays over null for lists; `null` for invalid lookups (`openSlots`).

## Module Design

**Exports:** Named exports only (`export function`, `export const`); no default exports. Lazy singletons via `??=` (`booking-api/mailer.js`, `booking-api/calendar.js`).

**Barrel Files:** None.

## Site-Wide Conventions

- Timezone is fixed `Asia/Colombo` (+05:30); always pass `timeZone: 'Asia/Colombo'` when formatting dates (`js/booking.js`, `booking-api/mailer.js`).
- Currency is LKR; amounts formatted via `fmtAmount` (2 dp) for PayHere.
- Nav and footer are duplicated into every page; edit `_partials/nav.html` / `_partials/footer.html` then run `python3 _partials/sync.py`. Never hand-edit nav/footer in individual pages.
- After editing `css/styles.css` or `js/script.js`, regenerate minified files: `npx csso css/styles.css -o css/styles.min.css` and `npx terser js/script.js -c -m -o js/script.min.js` (per `AUDIT.md`); pages reference the `.min` files.
- Accessibility: pages include a `.skip-link`, ARIA attributes (`aria-expanded`, `role="radio"`/`aria-checked`), and `prefers-reduced-motion` CSS. Keep these on new UI.
- Contact form uses a hidden `website` honeypot field checked in `booking-api/server.js`.
- API and site share one origin; client `API` base is `""` (relative `/api/...`).

---

*Convention analysis: 2026-10-18*

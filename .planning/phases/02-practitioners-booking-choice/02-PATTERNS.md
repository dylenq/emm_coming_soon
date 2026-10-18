# Phase 2: Practitioners & Booking Choice - Pattern Map

**Mapped:** 2026-10-18
**Files analyzed:** 11 (7 modified, 4 new; `check-catalog.js` is optional)
**Analogs found:** 11 / 11 for the dominant pattern of each file; 4 sub-patterns have no in-repo analog (see "No Analog Found")

File list derived from `02-CONTEXT.md`, `ROADMAP.md` Phase 2 and `REQUIREMENTS.md` (no RESEARCH.md, research is disabled), then checked against the code. Every path cited below is git-tracked (`git ls-files` verified; no gitignored or `.gsd/` mirror paths are involved). Statements marked **(verified)** were checked by running code in the session scratchpad against the real repo modules; no repo file was modified by those runs (`git status` identical before and after them).

## File Classification

| New/Modified File | Role | Data Flow | Covers | Closest Analog | Match Quality |
|-------------------|------|-----------|--------|----------------|---------------|
| `booking-api/catalog.json` (modify) | config / data | static data read once by `loadCatalog()` | DATA-01, DATA-02 | itself L3-21 | exact |
| `booking-api/practitioners.js` (new; name discretionary) | utility (pure) | transform / validation, returns data never throws | DATA-02, DATA-03, BOOK-04, BOOK-05 | `booking-api/contact.js` L1-16 (validators return data), `booking-api/slots.js` L8-22 (pure compute) | role-match |
| `booking-api/practitioners.test.js` (new) | test (unit) | transform | TEST-03 | `booking-api/contact.test.js` L1-20 | exact |
| `booking-api/server.js` (modify) | route | request-response | DATA-02, BOOK-03..05, TEST-03 | itself: catalog L37-42, `openSlots` L44-53, slots L55-61, bookings L63-103 | exact (in place) |
| `booking-api/server.test.js` (modify) | test (HTTP integration) | request-response | TEST-03 | itself: `start()` L28-40, whitelist test L306-316, leak test L318-335 | exact |
| `booking-api/testkit.js` (modify) | test fixtures | n/a | TEST-03 | itself L5-14 (`CATALOG`), L31-57 (`makeStubs`) | exact |
| `js/booking.js` (modify) | browser component | request-response + DOM events | BOOK-01..05 | itself L13-18 (`api`), L38-47 (radio buttons), L53-67 (`openBookingModal`), L75-99 (submit) | exact |
| `professionals.html` (modify) | page markup | n/a | BOOK-01..05 | itself L170-176 (Book button x5), L444-499 (modal) | exact |
| `css/booking.css` (modify) | stylesheet | n/a | BOOK-01 | itself L1-9; tokens `css/styles.css` L2-51; `.service-card` L1845-1879 | role-match |
| per-practitioner missing-data checklist (new) | document | n/a | DATA-03 | `.planning/phases/01-reliable-payments/COVERAGE.md` (table doc in a phase dir), `.planning/REQUIREMENTS.md` L10-14 (checkbox lines) | role-match |
| `booking-api/check-catalog.js` (new, optional) | CLI utility | batch / transform | DATA-03 | `booking-api/server.js` L163-173 (run-only-as-entry guard), `_partials/sync.py` L1-12 (build-time script header) | partial |

**Requirement coverage:** DATA-01 `catalog.json`. DATA-02 `practitioners.js` + `server.js` gate. DATA-03 checklist (+ optional script). BOOK-01/02 `professionals.html` + `booking.js` + `booking.css`. BOOK-03/04/05 `server.js` flags + `booking.js` + `professionals.html` hooks. TEST-03 `practitioners.test.js` + `server.test.js` + `testkit.js`.

**Untouched on purpose (verified; do not plan work for these):**
- `booking-api/jobs.js`: post-payment handlers read the catalog directly (`catalog[bk.pro]`, L122 and L135; `pro.calendarId` L163). A booking that was paid before a practitioner became non-bookable must still get its event and email, so the online-bookable gate must NOT live in `createHandlers`. Also `server.test.js` L119-192 spawns the real server and sweeps against the real catalog.
- `booking-api/calendar.js`, `mailer.js`, `payhere.js`, `db.js`: no change. `COPY booking-api/ ./` (Dockerfile L6) ships a new module as-is.
- `js/script.js` / `js/script.min.js`: no clash with `js/booking.js` today (V5). Leave untouched; if anything in `script.js` is edited, regenerate with `npx terser js/script.js -c -m -o js/script.min.js`.
- `css/styles.css` / `css/styles.min.css`: consume its tokens, do not edit (an edit would require `npx csso css/styles.css -o css/styles.min.css`). `css/booking.css` and `js/booking.js` are loaded directly (`professionals.html` L17 and L574, no `.min` files exist), so no minification step is needed when the work stays in those two files.
- `booking-api/.env.example`, `Dockerfile`, `docker-compose.casaos.yml`, `package.json`: no new env var (the catalog is data, not env); `"test": "node --test"` auto-discovers new `*.test.js` files.
- `_partials/*`: nav and footer are not touched. In `professionals.html` edit only the Book buttons and the `<!-- Booking Modal -->` block (L444-499); `sync.py` matches the `<!-- Navigation -->`...`</nav>` and footer blocks only.
- `booking-confirmed.html`, `booking-cancelled.html`, `js/booking-status.js`: unchanged. Other "Book Consultation" CTAs (`index.html` L114-117, `service-counselling.html` L266-269) link to `contact.html`, not the modal; the five `professionals.html` buttons are the only modal entry points (verified by grep).

**Suggested dependency order:** `practitioners.js` (+ test) -> `catalog.json` data and flags -> `server.js` (catalog flags and gate) -> `testkit.js` + `server.test.js` -> `professionals.html` + `booking.css` + `booking.js` (UI consumes the `/api/catalog` shape, so define and test that shape first) -> checklist (generated from the same pure function so it cannot drift from the gate).

## Verified Facts That Shape the Plan

- **V1. Today a placeholder-calendar practitioner is fully bookable through the API (verified).** With the real `catalog.json` and the `testkit.js` stubs: `GET /api/slots?pro=kavinda&type=consult-60&date=<future Monday>` returns 200 with 15 slots, and `POST /api/bookings` for the same practitioner returns 200 with `{ id, action, fields }` (a PayHere form with hash) and leaves a `pending` row. Hiding buttons in the UI alone is therefore bypassable. The gate must sit at the top of `openSlots`, BEFORE `calendar.freeBusy(pro.calendarId, ...)` (server.js L48), so `REPLACE@...` never reaches Google. `.planning/codebase/CONCERNS.md` L199 records that the live Google API answers these with 502.
- **V2. Current status codes, which no test covers yet (verified).** `GET /api/slots`: unknown pro, unknown type, bad date -> 400 `{ error: 'Invalid request' }`. `POST /api/bookings`: missing details -> 400, bad `start` -> 400, unknown pro -> **409** `'That time is no longer available'` because L72 `if (!r || !r.slots.includes(startIso))` merges "`openSlots` returned null" with "slot taken". `server.test.js` has no test for `/api/slots` or `POST /api/bookings` (grep); everything in TEST-03 is additive.
- **V3. Missing fields fail open or crash in the slot engine (verified with `computeSlots`/`fmtAmount`).** `bufferMin` missing -> `NaN` comparisons make every busy block ignored (5 slots returned although 10:00-11:00 is busy), i.e. double-booking against the real calendar. `hours` missing -> `TypeError` inside `computeSlots` (surfaces as 502 on slots and 500 on POST through the existing catch blocks). `minNoticeHours` missing -> 0 slots. `priceLKR` undefined -> `fmtAmount` returns `'NaN'` and a PayHere hash is still computed. So the real-data rule must require, beyond name/calendar/hours/sessions/price: finite `bufferMin >= 0`, finite `minNoticeHours >= 0`, every used hours window as `HH:MM` with close after open, `minutes > 0`, `priceLKR` finite and `> 0`.
- **V4. A catalog entry without a `sessions` key breaks three call sites (the first two verified by running, `jobs.js` by reading).** `GET /api/catalog` -> 500 (HTML body), `GET /api/slots` -> 502 `'Calendar unavailable'` (misleading), and `jobs.js` L122 `pro?.sessions[bk.type]`. `sessions: {}` is safe (`GET /api/catalog` returns `sessions: []`). Keep `sessions: {}` for profile-only practitioners, or make `server.js` (L40, L45) tolerant with `?? {}` / `?.[ ]`.
- **V5. The legacy `openBookingModal` does not clash today, but only because of script order (verified with `node:vm`).** `professionals.html` L573-574 loads `js/script.min.js` then `js/booking.js`, both `defer`, which run in document order. `script.js` L270 declares a global `function openBookingModal(service)` (and `closeModal` L306); `booking.js` L53 then assigns `window.openBookingModal = ...`, which replaces it (vm result: legacy before, new after). Reversing the order makes the legacy function win again. Consequences: (a) keep the two script tags in this order; (b) keep all new browser code inside the `booking.js` IIFE, because a second classic script that redeclares one of `script.js`'s top-level names (`currentStep`, `currentService`, `totalSteps`, `mobileMenu`, `navMenu`, `modal`, `modalTitle`) throws `SyntaxError: Identifier 'modal' has already been declared` (verified); (c) the v2 modal depends on the legacy `closeModal()`: the x button (`professionals.html` L449), the backdrop (`script.js` L61 + L315-319) and Esc (L62 + L843-847) all call it. `closeModal` only hides the modal and sets `body.style.overflow = "auto"`; its `resetBookingForm()` targets `#booking-form`, which does not exist on this page (no-op), and `trackEvent` is an empty stub (L875-878). It does NOT reset the v2 form, so state must be reset in `openBookingModal`, as booking.js L61-64 already does.
- **V6. `hidden` does not hide a `.btn` (CSS cascade).** `.btn { display: inline-flex }` (styles.css L522-523) is an author rule and beats the user-agent `[hidden] { display: none }`, so `button.hidden = true` leaves a Book button visible. No `[hidden]` override exists in `styles.css` or `booking.css` (grep). The repo hides and shows with `style.display` (booking.js L65, script.js L293/L308); the one `hidden` attribute in the modal (`#bk-payhere`, `professionals.html` L497) works only because `form` sets no `display`. Any new container given `display: grid/flex` has the same trap: add a scoped `[hidden] { display: none }` rule or toggle `style.display`. (Cascade rule, not run in a browser here.)
- **V7. A global `form { padding: var(--space-2xl) }` exists (styles.css L1723-1725).** `#booking-form-v2` gets its padding from it. A choice step built as a `<div>` gets none; give it the same padding so it lines up with `.modal-header` (L1697-1703, also `--space-2xl`).
- **V8. Slot tests rot if they hard-code a date (verified).** `openSlots` calls `computeSlots` with its default `now = new Date()` and `createApp` has no clock, so a past date silently returns `[]`. The existing hard-coded `2026-12-07` in `server.test.js` is safe only because those tests write rows straight into the DB. New slot and booking tests must compute a future date (helper below, prototype of 9 recipes passed against current code in ~270 ms).
- **V9. The entry-module test reads the REAL catalog (server.test.js L119-124).** It takes `Object.keys(real)[0]`, that practitioner's first session id and its `priceLKR`, seeds rows with them, and the spawned server sweeps them through `createHandlers` with the real catalog. Keep a practitioner with at least one valid session first in `catalog.json`, or change the test to pick the first entry that has sessions. The comment on L120 anticipates exactly this ("survives the Phase 2 catalog edits").
- **V10. Where the checklist may live (verified).** The Dockerfile copies the whole repo into the served dir (`COPY . /app/public`, L8) and removes only a deny-list (L10-19). Probe with the installed express 4.22.3 / serve-static 1.16.3 / send 0.19.2 and the same `express.static(dir, { maxAge: '1h' })` call as server.js L156: `/ROOT.md`, `/docs/y.md` AND `/.planning/x.md` all returned 200 (send serves a file inside a dot-directory when the file name itself is not a dotfile). So anything under `.planning/` or the repo root is public in the built image until Phase 3 (SEC-04) switches to an allowlist. Files inside `booking-api/` are removed from the served tree (L10) and shipped to `/app/` by L6. Therefore the checklist lists field names and status only: no calendar IDs, no personal email addresses, no doc.lk URLs of private accounts, no secrets. This document follows the same rule and redacts the one personal address that `catalog.json` holds.
- **V11. Baseline (verified).** `cd booking-api && node --test` on Node v26.10.0: 73 tests, 73 pass, about 1 s; running it leaves `git status` unchanged. A concurrent double-booking test (two `Promise.all` POSTs for one slot -> one 200, one 409, one row) passed 25 of 25 runs, so it is not flaky.
- **V12. No real doc.lk URL exists anywhere in tracked code or HTML (grep).** The only mentions are in planning docs. Real URLs and calendar IDs must come from the user; never invent them (CONTEXT).

## Pattern Assignments

### `booking-api/practitioners.js` (utility, pure transform) - new

**Analog:** `booking-api/contact.js` (validator that returns data instead of throwing, named exports, constants, one-line purpose comment) and `booking-api/slots.js` (pure function, comments state the invariant).

**Module shape to copy** (`contact.js` L1-16):
```js
// Validation for contact-form messages. Returns { error } or { value } (trimmed fields).
const LIMITS = { name: 200, email: 200, phone: 50, subject: 200, message: 5000 };
export const EMAIL_RE = /^\S+@\S+\.\S+$/;

export function validateContact(body) {
  const v = {};
  for (const k of Object.keys(LIMITS)) {
    const raw = body?.[k];
    if (raw != null && typeof raw !== 'string') return { error: 'Invalid request' };
    ...
  }
  if (!v.name || !v.message) return { error: 'Please fill in your name and message' };
  return { value: v };
}
```
Take from it: tolerate junk input (`body?.[k]`, `validateContact(undefined)` returns `{ error }`, contact.test.js L19), UPPER_SNAKE module constants, no side effects, no `console`.

**Shape of the new module (suggested, not from the repo):** one function is the single source of truth for the gate, the `/api/catalog` flags and the checklist.
```js
// Which booking options a catalog entry really supports. Used by the slots/bookings gate, /api/catalog and the checklist.
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
// returns the names of online-booking fields that are missing or placeholder; [] means bookable online
export function missingOnline(pro) { /* ... */ }
export const isOnlineBookable = (pro) => missingOnline(pro).length === 0;
// validated https URL or null; the only place the doc.lk link is vetted
export function inPersonUrl(pro) { /* new URL() parse, protocol === 'https:' */ }
```
**Rules the function must encode** (V3, CONTEXT "Real-data rule"): non-empty `name`; `calendarId` is a string containing `@`, not matching `/replace/i`, and not in a per-practitioner placeholder flag list; at least one `hours` weekday (keys `"0"`..`"6"`) whose `[open, close]` are both `HH:MM` with close after open; finite `bufferMin >= 0` and `minNoticeHours >= 0`; at least one session with non-empty `label`, `minutes > 0`, finite `priceLKR > 0`. Return names such as `calendarId`, `hours`, `bufferMin`, `sessions`, `prices` so the checklist can print them verbatim.
**Flag format:** the file's only existing comment convention is a top-level `"_note"` (catalog.json L2), which `loadCatalog()` discards (`.professionals` only, server.js L17-19). A functional per-practitioner flag, e.g. `"placeholder": ["hours", "prices"]`, makes "easy to change when the real ID arrives" a one-line edit (CONTEXT). Name and format are the planner's call.
**`docUrl` vetting:** accept `https:` only (blocks `javascript:` and scheme-less relative links). Restricting the host to `doc.lk` / `*.doc.lk` is optional (see "Open decisions").

---

### `booking-api/practitioners.test.js` (test, unit) - new

**Analog:** `booking-api/contact.test.js` L1-20. Flat top-level `test()`, a module-level fixture that is spread to vary one field, assertions on returned data:
```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { validateContact, rateLimiter } from './contact.js';

const ok = { name: ' Ana ', email: 'ana@x.lk', message: ' Hello ' };

test('missing message, bad email, wrong types and oversize fields are rejected', () => {
  assert.ok(validateContact({ ...ok, message: '  ' }).error);
  assert.ok(validateContact({ ...ok, email: 'nope' }).error);
  assert.ok(validateContact({ ...ok, name: ['x'] }).error);
  assert.ok(validateContact({ ...ok, message: 'x'.repeat(5001) }).error);
  assert.ok(validateContact(undefined).error);
});
```
Apply: one `const bookable = {...}` fixture (obviously fake values such as `cal@example.test`, as `testkit.js` does), then one `{ ...bookable, calendarId: 'REPLACE@group.calendar.google.com' }` style case per rule from V3, plus `missingOnline(undefined)` and `missingOnline({})` returning a list rather than throwing, flagged-placeholder entries, and `inPersonUrl` accepting `https://...`, rejecting `http://`, `javascript:`, scheme-less, empty and non-string. `package.json` already runs `*.test.js`.

---

### `booking-api/catalog.json` (config / data) - modify

**Analog:** itself, L3-10 (shape to keep; the personal address on the `nimethri` line is redacted here, see V10):
```json
  "professionals": {
    "nimethri": { "name": "Nimethri Gunasekara", "calendarId": "<personal test Gmail, redacted on purpose, see V10>",
      "hours": { "1": ["09:00","17:00"], "2": ["09:00","17:00"], ... },
      "bufferMin": 15, "minNoticeHours": 12,
      "sessions": { "mindfulness-60": { "label": "Online session (60 min)", "minutes": 60, "priceLKR": 4000 } } },
    "kavinda": { "name": "Dr. Kavinda De Silva", "calendarId": "REPLACE@group.calendar.google.com",
      "hours": { "1": ["09:00","17:00"] }, "bufferMin": 15, "minNoticeHours": 24,
      "sessions": { "consult-60": { "label": "Consultation (60 min)", "minutes": 60, "priceLKR": 4000 } } },
```
Conventions to keep: camelCase keys, practitioner id as object key (it is also the DB `pro` column and the `openBookingModal('<id>')` argument), weekday keys as strings `"0"`..`"6"` (Sunday = 0, `slots.js` L6), times `"HH:MM"` Colombo, `priceLKR` a number, dense one-line groups, 2-space indent.
- Add only optional `docUrl` (omit the key when unknown) and the placeholder flag. **Never invent real-looking values** (V12): keep `REPLACE@group.calendar.google.com` literal for unknown calendars; the rule already rejects it. Ask the user for real values (names, hours, session types, prices, calendar IDs, doc.lk URLs) during execution.
- Keep `sessions: {}` (not a missing key) for any profile-only entry (V4), and keep a fully valid practitioner first (V9).
- Update the `_note` on L2 as data becomes real.
- `professionals.html` L356 repeats a price in profile text (`<strong>Rate:</strong> LKR 4,000 per session.`, Ravindi) and L354 "60-minute sessions available"; keep them consistent with the catalog when Ravindi's real price arrives, or remove the line.

---

### `booking-api/server.js` (route, request-response) - modify

**Analog:** itself. Server style: semicolons, single quotes, `{ error: '<human message>' }` JSON, no stack traces to clients.

**Imports** (L1-13): add one line after `./contact.js`, same `./name.js` relative named-import style:
```js
import { validateContact, rateLimiter, EMAIL_RE } from './contact.js';
import { enqueuePostPayment, createHandlers, runSweep, startSweep } from './jobs.js';
```

**`GET /api/catalog` today** (L37-42), to extend with the availability flags:
```js
  app.get('/api/catalog', (_req, res) => {
    res.json(Object.entries(catalog).map(([id, p]) => ({
      id, name: p.name,
      sessions: Object.entries(p.sessions).map(([sid, s]) => ({ id: sid, label: s.label, minutes: s.minutes, priceLKR: s.priceLKR })),
    })));
  });
```
Today each entry is exactly `id, name, sessions` and each session `id, label, minutes, priceLKR` (verified). Add `online` (from `isOnlineBookable`), `inPerson` and the vetted `docUrl` (or `null`). Never add `calendarId`, `hours`, `bufferMin`, `minNoticeHours`. Suggested: emit `sessions: []` when not online so placeholder prices never reach a client; use `p.sessions ?? {}` (V4). All practitioners stay in the list, because the page needs them to decide which button to hide and the modal needs the in-person link.

**`openSlots` today** (L44-53), the single hook for both `GET /api/slots` and `POST /api/bookings`:
```js
  async function openSlots(proId, typeId, date) {
    const pro = catalog[proId], type = pro?.sessions[typeId];
    if (!type || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
    const from = toIso(date, '00:00'), to = new Date(from.getTime() + 24 * 3600e3);
    const busy = await calendar.freeBusy(pro.calendarId, from.toISOString(), to.toISOString());
```
Gate on the first line: `if (!pro || !isOnlineBookable(pro) ...) return null;` before any calendar call, and use `pro?.sessions?.[typeId]` (V4). One hook means both endpoints are gated with no duplicated check.

**Caller mapping to decide** (L58 and L72):
```js
      if (!r) return res.status(400).json({ error: 'Invalid request' });                       // GET /api/slots
      ...
      if (!r || !r.slots.includes(startIso)) return res.status(409).json({ error: 'That time is no longer available' }); // POST
```
For POST, a gated or unknown practitioner currently becomes 409 "no longer available" (V2). Splitting into `if (!r) return res.status(400).json({ error: ... })` and `if (!r.slots.includes(startIso)) return res.status(409)...` gives a truthful message; no existing test depends on the 409 for unknown pros (V2). Planner chooses the status/message (400 vs 404 vs 403) and applies it to both endpoints.

**Error handling to keep** (L59-60, L100-102): gated requests are expected, so return the JSON error without `console.error`; keep `catch (e) { console.error(e); res.status(502|500)... }` for genuinely unexpected failures.
**Optional:** a one-time `console.warn` at `createApp` listing non-bookable practitioners follows the repo's degrade-with-warn convention (`sendConfirmation` skips when `SMTP_URL` is unset). Note the entry-module test captures child stderr only for diagnostics, so extra warns are harmless there.
**Keep unchanged:** `createApp({ db, catalog = loadCatalog(), env, calendar, mailer, onWorkQueued })` signature (L24), `loadCatalog()` returning `.professionals` (L17-19, used by server.test.js L121), and no new env var.

---

### `booking-api/testkit.js` (test fixtures) - modify

**Analog:** itself. Fixture catalog (L5-14) and stubs (L31-57):
```js
// Self-contained catalog so tests never depend on catalog.json.
export const CATALOG = {
  nimethri: {
    name: 'Nimethri Gunasekara',
    calendarId: 'cal@example.test',
    hours: { 1: ['09:00', '17:00'] },
    bufferMin: 15,
    minNoticeHours: 0,
    sessions: { 'mindfulness-60': { label: 'Online session (60 min)', minutes: 60, priceLKR: 4000 } },
  },
};
...
  const calls = { createEvent: [], sendConfirmation: [], sendConflict: [], sendAdminAlert: [] };
  const record = (name, result) => async (arg) => {
    calls[name].push(arg);
    ...
  stubs.calendar = {
    freeBusy: async () => [],
```
Apply:
1. Add a second exported fixture catalog built by spreading `CATALOG.nimethri` (the repo's spread-to-vary convention, contact.test.js L15-18): placeholder calendar (`REPLACE@group.calendar.google.com`), empty `hours`, missing/zero price, `sessions: {}`, flagged placeholder, doc-only (`docUrl` set, online fields missing), and online plus `docUrl`. Keep the original `CATALOG` untouched; `jobs.test.js` (L10, L20, L175) and `server.test.js` (L16, L32) rely on it. Use obviously fake values (`example.test`).
2. Record `freeBusy` so a gate test can assert the calendar was never queried for a non-bookable practitioner. `record()` does `calls[name].push(arg)` (L36), so `calls` must pre-declare `freeBusy: []`, and it stores only the first argument (the calendar ID, which is what the assertion needs). Per-test overrides stay as in `server.test.js` L321 (`stubs.calendar.createEvent = async () => {...}`), e.g. return busy blocks from `freeBusy`.
3. Keep the file name non-`*.test.js` so the runner skips it (`01-PATTERNS.md` V5).

---

### `booking-api/server.test.js` (test, HTTP integration) - modify

**Analog:** itself. The harness (L28-40) builds a fresh app per test: in-memory DB, stubbed calendar and mail, ephemeral port, `t.after(() => server.close())`:
```js
async function start(t) {
  const db = openDb(':memory:');
  const stubs = makeStubs();
  const { app, sweep } = createApp({ db, catalog: CATALOG, env: ENV, calendar: stubs.calendar, mailer: stubs.mailer });
  const server = app.listen(0);
  await once(server, 'listening');
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  ...
  const get = (path) => fetch(base + path);
  return { db, sweep, stubs, notify, get };
}
```
Apply: make it `start(t, { catalog = CATALOG } = {})` (every existing call site is `start(t)`, so it is backward compatible), add a `post(path, body)` helper next to `get`, and append tests after the notify matrix. File is already 455 lines; if the planner prefers a new `bookings.test.js`, move `ENV`, `start` and the date helper into `testkit.js` first (each test file runs in its own process).

**Reuse these assertion idioms:**
- Whitelisted response keys, L306-316: `assert.deepEqual(Object.keys(await res.json()).sort(), ['meetLink', 'start', 'status']);` -> per catalog entry `Object.keys(entry).sort()`.
- No-leak check, L331: `assert.ok(!text.includes('SECRET-TOKEN-123'), 'a credential reached the logs');` -> `assert.ok(!JSON.stringify(body).includes('cal@example.test'))` for `calendarId`.
- Rows are null-prototype objects, copy before `deepEqual` (L42): `{ ...db.prepare(...).get(id) }`.
- `t.mock.method(console, 'error', () => {})` (L240) only for tests that deliberately hit a 502/500 path.

**Date helper (verified, no in-repo analog; mirrors `slots.js` L6 `weekday`):**
```js
// First Colombo calendar date on weekday `wd` (0 = Sunday) at least `minDaysAhead` days out.
function nextWeekday(wd, minDaysAhead = 8) {
  const d = new Date(Date.now() + minDaysAhead * 86400e3);
  for (let i = 0; i < 7; i += 1, d.setUTCDate(d.getUTCDate() + 1)) {
    const date = d.toLocaleDateString('en-CA', { timeZone: 'Asia/Colombo' });
    if (new Date(`${date}T12:00:00+05:30`).getUTCDay() === wd) return date;
  }
}
```
**Test list (the first nine recipes were prototyped green against current code; gate/flag tests need the new behaviour):**
1. `GET /api/catalog`: exact key set per entry, no `calendarId` anywhere in the body, `online`/`inPerson`/`docUrl` correct for each fixture, and `online === true` exactly when `GET /api/slots` for that practitioner's first session answers 200 (guards drift between flag and gate).
2. `GET /api/slots` bookable Monday: first slot `${monday}T09:00+05:30`, last `16:00`, 30-minute stepping, `stubs.calls.freeBusy` equals the practitioner's calendar ID.
3. `GET /api/slots` with a busy block (`stubs.calendar.freeBusy` override returning `{ start, end }` Dates): the busy hour plus the 15-minute buffer neighbours disappear.
4. `GET /api/slots` bad input (unknown pro, unknown type, `date=tomorrow`, no query) -> 400.
5. `GET /api/slots` gated practitioner -> chosen 4xx and `stubs.calls.freeBusy` stays empty (proves the Google call is skipped).
6. `POST /api/bookings` happy path: 200; `body.fields.amount === '4000.00'`; `body.fields.hash === checkoutHash({ merchantId: 'M1', orderId: body.id, amount: 4000, currency: 'LKR', secret: 'sec' })`; `action` is the sandbox URL; `return_url`/`notify_url` built from `ENV`; the row is `pending` with the right `pro`, `type`, `start`, `amount`; `hold_expires` within 10 minutes (`HOLD_MS`, server.js L15).
7. `POST /api/bookings` gated practitioner -> chosen 4xx and `SELECT COUNT(*) FROM bookings` is 0.
8. Same slot twice sequentially -> second is 409 `{ error: 'That time is no longer available' }`, one row. Same slot via `Promise.all([post, post])` -> statuses sorted `[200, 409]`, one row (25/25 runs).
9. A lapsed hold frees the slot: `addBooking(db, 'old', { start, holdExpires: Date.now() - 1000 })` then the slot list includes it and the old row is `expired` (lazy `releaseExpired`, server.js L34-35). Seed with `start = new Date(`${monday}T09:00:00+05:30`).toISOString()`.
10. `POST /api/bookings` validation (empty name, bad email, empty phone, garbage `start`, no body) -> 400 and zero rows; unknown practitioner -> the status chosen in V2.
- Do not assert on `stubs.calls.createEvent`: booking creation does not create the event, the notify sweep does (existing tests cover that).

---

### `js/booking.js` (browser component) - modify

**Analog:** itself. Browser style: no semicolons (only the leading `;(() => {`), double quotes, 2-space indent, arrow functions, everything inside one IIFE (V5).

**Scaffolding to reuse** (L1-18):
```js
;(() => {
  const API = "" // site and API share an origin (same container)
  const $ = (id) => document.getElementById(id)
  const form = $("booking-form-v2")
  if (!form) return

  let catalog = [], pro = null, slot = null

  const setError = (m) => { $("bk-error").textContent = m || "" }

  async function api(path, opts) {
    const r = await fetch(API + path, opts)
    const body = await r.json().catch(() => ({}))
    if (!r.ok) throw Object.assign(new Error(body.error || "Something went wrong"), { status: r.status })
    return body
  }
```

**Accessible radio pattern for the choice cards** (L38-47, built in `loadSlots`; D-01 says to follow it):
```js
const b = document.createElement("button")
b.type = "button"; b.setAttribute("role", "radio"); b.setAttribute("aria-checked", "false")
b.addEventListener("click", () => {
  box.querySelectorAll("button").forEach((x) => x.setAttribute("aria-checked", "false"))
  b.setAttribute("aria-checked", "true"); slot = iso
})
```
Real `<button type="button">` elements: Tab plus Enter/Space work natively; the repo does not implement arrow-key roving focus on its radiogroup, and D-01 only requires "keyboard operable". Two fixed cards are simplest as static markup in `professionals.html`, with JS only showing/hiding the card that applies and wiring clicks.

**Open flow to extend** (L53-67); the new choice step goes between catalog load and the form:
```js
  window.openBookingModal = async function (proId) {
    setError("")
    try { if (!catalog.length) catalog = await api("/api/catalog") }
    catch { alert("Online booking is temporarily unavailable. Please contact us."); return }
    pro = catalog.find((p) => p.id === proId)
    if (!pro) return
    $("modal-title").textContent = `Book a session with ${pro.name}`
    $("bk-type").innerHTML = pro.sessions.map((s) => `<option value="${s.id}">${s.label}</option>`).join("")
    form.reset(); $("bk-slots").innerHTML = '<p class="bk-hint">Choose a date to see available times.</p>'
    const tomorrow = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Colombo" })
    $("bk-date").min = tomorrow
    slot = null; showPrice()
    const m = $("booking-modal"); m.style.display = "block"; document.body.style.overflow = "hidden"
    $("bk-type").focus()
  }
```
Apply:
- Extract L61-64 into a reset function used by both open and "Back" (D-04). `form.reset()` also clears name, email, phone, notes and consent; D-04 only names session type, date and slot, so decide whether to reset those three selectively (see "Open decisions").
- Hoist the `if (!catalog.length) catalog = await api("/api/catalog")` line into one shared loader (it re-fetches until a load succeeds, which is the right failure behaviour) and reuse it for page-load button gating (BOOK-05) and for the open flow.
- Show the choice step on every open (state resets on open, V5); render the single-option note (D-03) with `textContent`; show only the cards the catalog flags allow; `$("bk-type").focus()` (L66) becomes "focus the first card", and focus moves to `#bk-type` when the online form appears and back to the first card on Back.
- Use `textContent`/`new Option()` for any catalog-derived string. L60 interpolates labels into `innerHTML` (`CONCERNS.md` L148 flags it); real human-typed names and labels arrive in this phase, so fix it while here.

**In-person hand-off (D-02).** The only in-repo example of new-tab links is `professionals.html` L487-488 (`target="_blank" rel="noopener"`); `window.open(url, "_blank", "noopener")` from the card's click handler is the equivalent for a `role="radio"` button. The URL is already in the cached catalog, so the call is synchronous inside the user gesture (popup blockers allow this; with `noopener` the return value is `null` by spec, so a blocked popup cannot be detected; browser behaviour, not run here). Then close the modal and restore scrolling: legacy `closeModal()` (script.js L306-313) does exactly `display = "none"` plus `body.style.overflow = "auto"` and is harmless to call (V5); otherwise replicate those two lines, because booking.js sets `overflow = "hidden"` on open (L65) and leaving it would freeze page scroll.

**Page-load gating (BOOK-05).** There is no in-repo analog (see "No Analog Found"). Hide with `style.display = "none"` (V6). Give each of the five buttons a hook attribute in the HTML (e.g. `data-book="<id>"`) so JS can map button to practitioner. On catalog failure, leave the buttons visible: a click then reaches the existing `alert(...)` at L56, which keeps "Book entry points working without JS errors". A direct `openBookingModal(id)` call for a practitioner with neither option must not open an empty modal.

**Error handling to copy** (L75-99): `setError(err.message)`, `if (err.status === 409) loadSlots()`; branch on `err.status` after the `api()` helper throws. `loadSlots` (L48-50) turns any `/api/slots` failure, including a new gated 4xx, into the 'Could not load times' hint, which is acceptable as long as the choice step never offers the online path for a practitioner whose `online` flag is false. Do not swallow errors silently here; the empty `catch {}` in `booking-status.js` L19 is a polling-only convention.

---

### `professionals.html` (page markup) - modify

**Analog:** itself.

**Book button, repeated at L170-176, L240-246, L297-303, L358-364, L407-413:**
```html
              <button
                class="btn btn-primary"
                onclick="openBookingModal('nimethri')"
              >
                <i class="fas fa-calendar-plus" aria-hidden="true"></i>
                Book Session
              </button>
```
Add the hook attribute; whether the inline `onclick` stays is the planner's call (it resolves `window.openBookingModal` at click time, so it keeps working).

**Radiogroup markup to mirror for the choice cards** (L461-466):
```html
          <div class="form-group">
            <span class="bk-label" id="bk-slots-label">Time (Sri Lanka time) *</span>
            <div id="bk-slots" class="bk-slots" role="radiogroup" aria-labelledby="bk-slots-label">
              <p class="bk-hint">Choose a date to see available times.</p>
            </div>
          </div>
```
**Modal skeleton** (L445-451, L497-499): `.modal` > `.modal-content` > `.modal-header` (`h2#modal-title`, `span.close onclick="closeModal()"`) > `form#booking-form-v2 novalidate` ... `form#bk-payhere hidden`. Put the choice step as a sibling before `#booking-form-v2` and the "Back" `<button type="button">` as the first child of the form (D-04). Heading text from the ROADMAP/REQUIREMENTS wording: "Online or in-person?".
**Icons already used on this site (Font Awesome 6.0.0 CDN, `aria-hidden="true"`):** `fa-video` (`index.html` L145) for Online, `fa-building` (`service-financial.html` L172) for In person, `fa-arrow-left` (`journal-instructions.html` L340) for Back. Icons outside this list are unverified for FA 6.0.0.
**Keep:** `<script src="js/script.min.js" defer>` then `<script src="js/booking.js" defer>` (L573-574) in this order (V5). New controls must be real `<button>`s; the existing close "x" is a `<span onclick>` (not keyboard reachable) and is a pre-existing gap, not part of this phase.

---

### `css/booking.css` (stylesheet) - modify

**Analog:** itself, L1-9 (compact one-line rules, `bk-` prefix; the checked and focus styles the cards should match):
```css
.bk-slots{display:flex;flex-wrap:wrap;gap:.5rem}
.bk-slots button{padding:.5rem .9rem;border:1px solid #cbd5d1;border-radius:8px;background:#fff;cursor:pointer;font:inherit}
.bk-slots button[aria-checked="true"]{background:#2f6f5e;color:#fff;border-color:#2f6f5e}
.bk-slots button:focus-visible{outline:2px solid #2f6f5e;outline-offset:2px}
.bk-hint{margin:0;color:#667}
```
**Card look to borrow** (`css/styles.css`): `.service-card` L1845-1856 (`background: var(--background-primary); border: 1px solid var(--border-color); border-radius: var(--radius-xl); padding: var(--space-2xl); transition: all var(--transition-normal); text-align: center`), icon circle L1864-1879 (80px, `var(--text-primary)` fill, `box-shadow: var(--shadow-md)`), and the responsive grid `.services-grid` L1838-1843 (`repeat(auto-fit, minmax(min(300px, 100%), 1fr))`; the modal is `min(90%, 600px)` wide, L1686-1695, so use a smaller minimum such as 220px so two cards sit side by side and stack on phones).
**Tokens** (`:root`, styles.css L2-51): `--space-*`, `--radius-lg/xl`, `--border-color`, `--text-primary/secondary/muted`, `--shadow-md/lg`, `--transition-fast/normal`. CLAUDE.md says to use tokens instead of literals, while booking.css itself uses literal hexes; CONTEXT says match both. Practical split: tokens for spacing, radius, border, shadow and transition; reuse `#2f6f5e` for the checked and focus accent so the cards match the slot buttons.
**Traps:** (V6) any rule giving the step container `display:grid/flex` needs a scoped `[hidden]{display:none}` if JS uses the `hidden` attribute. (V7) a `div` step needs `padding: var(--space-2xl)`. Reduced motion is already global (styles.css L2475-2482 zeroes transition and animation durations), and a global `button:focus` outline exists (L2500-2507), so no per-component motion handling is needed. Edit this file only; no minification.

---

### Per-practitioner missing-data checklist (document) - new

**Analog:** `.planning/phases/01-reliable-payments/COVERAGE.md` (a table document stored in a phase directory under a plain uppercase name with no phase prefix, which is the precedent for a `CHECKLIST.md`-style name) and the checkbox lines in `.planning/REQUIREMENTS.md` L10-14 (`- [ ] **BOOK-01**: ...`).
Shape: one row (or section) per practitioner (the five ids), columns for the DATA-01 fields: name, hours, session types, LKR prices, calendar ID (shared with the service account, LAUNCH-01), doc.lk URL (optional), plus the unmet names that `missingOnline()` reports, using `- [ ]` / `- [x]` boxes the owner can fill in. Generate or verify it from the same function as the gate (one-off `node -e` import of `practitioners.js` plus `loadCatalog()`, or the optional `check-catalog.js`), so it cannot disagree with what the server does.
**Hard constraint (V10):** field names and status only. No calendar IDs, emails, doc.lk URLs of private accounts or any secret, because `.planning/` and the repo root are publicly served by the current image. Keep the file out of the repo root.

### `booking-api/check-catalog.js` (CLI utility) - new, optional

**Analog (partial):** `server.js` L163-173, the run-only-when-executed guard, and `_partials/sync.py` L1-12 (a docstring header stating purpose and idempotence).
```js
const isEntry = import.meta.main ?? (process.argv[1] ? realpathSync(process.argv[1]) === fileURLToPath(import.meta.url) : false);
if (isEntry) { ... }
```
Prints the per-practitioner missing list from `loadCatalog()` + `missingOnline()`; useful again in Phase 5 (LAUNCH-01). Skip it if a generated static checklist is enough.

## Shared Patterns

### Server error responses
**Source:** `booking-api/server.js` L58-60, L72, L100-102; `.claude/CLAUDE.md` Error Handling.
**Apply to:** every new or changed route behaviour.
Responses are always `{ error: '<human message>' }`, 400 invalid, 409 slot taken, 502 upstream, 500 internal; `console.error(e)` only for unexpected failures; never leak stack traces or catalog internals.

### Code style
**Server (`booking-api/*.js`):** semicolons, single quotes, ES modules, one-line purpose comment at the top of each file, short comments for invariants. **Browser (`js/booking.js`):** no semicolons, double quotes, arrow functions, all code inside the existing IIFE, `Asia/Colombo` for date formatting.

### Test conventions
**Source:** `.planning/codebase/TESTING.md` L46-68 (that doc predates Phase 1; the HTTP harness in `server.test.js` supersedes its "routes are untested" notes), `server.test.js`.
`node:test` + `node:assert/strict`, flat top-level `test()`, no `describe`, inline fixtures spread to vary, injected stubs instead of module mocks, fresh in-memory DB per test, `listen(0)`, seed rows with `addBooking`, explicit `t.after` cleanup.

### Accessibility
**Source:** `professionals.html` L461-466, `css/booking.css` L4, `css/styles.css` L2475-2507.
Radiogroup with `aria-labelledby`, `role="radio"` + `aria-checked` on real buttons, `:focus-visible` outline, `aria-hidden="true"` on icons, `prefers-reduced-motion` already global. Keep `role="alert"` on `#bk-error` and use `aria-live="polite"` (as `#bk-price`, L455) for any status text that appears dynamically.

### Rendering catalog strings
Use `textContent` / `new Option()` / `anchor.href = url`, never `innerHTML` with catalog values (CONCERNS.md L148). `docUrl` is vetted server-side (`https:` only) and opened with `noopener`.

### Data hygiene
No invented real-looking data in the catalog or the checklist (CONTEXT). Test fixtures use obviously fake values (`cal@example.test`). Do not repeat private identifiers in any served file (V10).

## No Analog Found

| File / Concern | Role | Data Flow | Reason |
|----------------|------|-----------|--------|
| Page-load show/hide of existing DOM from an API response (BOOK-05) | browser | request-response then DOM mutation | No page fetches data on load to alter markup. Nearest: `booking.js` `api()` + catalog cache, and `booking-status.js` L9-23 for a fetch-on-load shape. Hide with `style.display` (V6). |
| Multi-step modal with Back (BOOK-01, D-04) | browser | DOM state | The v2 modal is a single form. The legacy wizard (`script.js` `showStep` L339-353, `.form-step` / `.form-step.active` in styles.css L1727-1733) is dead code scheduled for removal in Phase 4 (SITE-02); do not couple new markup to it. |
| New-tab hand-off from a `role="radio"` control (D-02) | browser | navigation | Only static anchors with `target="_blank" rel="noopener"` exist (`professionals.html` L487-488). |
| Date-relative test helper (`nextWeekday`) | test | transform | All existing tests use fixed dates or an injected `now`; the HTTP layer has no clock (V8). Helper above is verified. |

## Open decisions the planner owns (not settled by the codebase)

1. **Does `nimethri` stay bookable?** That entry's `calendarId` is a personal Gmail address used as the test calendar (CONTEXT). Flagging it as placeholder leaves zero online-bookable practitioners site-wide until real IDs arrive, which also removes the only local and Phase 5 smoke-test path for the online flow (`DEV_FAKE_CALENDAR` fakes Google only; unless a bypass is added, which DATA-02's wording does not call for, it will not lift the gate). CONTEXT allows either; whichever is chosen must be a one-line change.
2. **Gated-request status and message** (400 vs 404 vs 403) for `GET /api/slots` and `POST /api/bookings`, and whether to split the POST's merged `!r ||` check (V2).
3. **`/api/catalog` details:** whether non-online entries return `sessions: []`, and the final key names (`online`, `inPerson`, `docUrl`).
4. **Back behaviour:** reset only type, date, slot and price, or `form.reset()` (also clears name, email, phone, notes, consent).
5. **Page-load failure:** leave the buttons visible (recommended above) or hide them; and the brief flash of visible buttons before the catalog arrives.
6. **`docUrl` host restriction:** `https:` only, or also require `doc.lk` / `*.doc.lk`.
7. **Checklist form:** static document only, or document plus `check-catalog.js`; either way no private values (V10).
8. **Startup `console.warn`** listing non-bookable practitioners: include or skip.

## Cross-phase carry-forward (for the Phase 3-5 planners)

- **Phase 3 (SEC-04):** the served-tree probe (V10) shows `.planning/` and other dot-directories are reachable in the current image; the allowlist must also exclude them. `booking-api/catalog.json` is not served.
- **Phase 4 (SITE-02):** when the legacy wizard is removed from `script.js`, keep `closeModal`, `handleModalClick`, `handleKeyboardEvents`, the `modal` constant and their listeners (L11, L61-62): the v2 modal's x, backdrop and Esc depend on them (V5). Regenerate `script.min.js`. `faq.html` L126 tells visitors to select "Book a Session" while the button reads "Book Session", and practitioners with no Book button will need the contact route mentioned (copy work).
- **Phase 5 (LAUNCH-01/02):** the smoke test needs at least one online-bookable practitioner with a calendar shared with the service account; re-run the missing-data check before go-live; PayHere live switch is a checklist item.

## Metadata

**Analog search scope:** `booking-api/` (all modules and tests), `js/`, `css/booking.css`, `css/styles.css`, `professionals.html`, other root pages (grep for modal and Book CTAs), `Dockerfile`, `.dockerignore`, `_partials/sync.py`, `.planning/` (CONTEXT, ROADMAP, REQUIREMENTS, PROJECT, codebase maps, Phase 1 PATTERNS/COVERAGE/SKELETON).
**Files scanned:** about 45 (read in full or by targeted ranges); 5 scratch scripts run outside the repo.
**Pattern extraction date:** 2026-10-18

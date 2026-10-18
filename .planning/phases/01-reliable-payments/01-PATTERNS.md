# Phase 1: Reliable Payments - Pattern Map

**Mapped:** 2026-10-18
**Files analyzed:** 11 (6 modified, 5 new; `db.test.js` and `mailer.test.js` are conditional/optional)
**Analogs found:** 11 / 11 for the dominant pattern of each file; 6 sub-patterns have no in-repo analog (see "No Analog Found")

File list derived from `01-CONTEXT.md` (no RESEARCH.md) and checked against the code. Every path cited below is git-tracked (`git ls-files` verified; no gitignored mirrors involved). Statements marked **(verified)** were checked by running code in the session scratchpad against copies of the repo files; no repo file was modified.

## File Classification

| New/Modified File | Role | Data Flow | Covers | Closest Analog | Match Quality |
|-------------------|------|-----------|--------|----------------|---------------|
| `booking-api/server.js` (modify) | route + composition root | request-response (webhook) handing off to background work | TEST-01, PAY-01..03, D-01, D-04, D-09, D-10 | itself: notify handler L96-130; DI grain from `contact.js` `rateLimiter`, `db.js` `openDb(path)`, `payhere.js` `verifyNotify(body, secret)` | exact for handler; none for factory / entry guard |
| `booking-api/db.js` (modify) | model / schema | CRUD (SQLite) | D-01, D-02 | itself L3-12 | exact for table creation; none for migration |
| `booking-api/calendar.js` (modify) | integration service | request-response (Google Calendar write) | PAY-01, D-03 | itself `createEvent` L23-38 | exact (in place) |
| `booking-api/mailer.js` (modify) | integration service | request-response (SMTP send) | PAY-01..03, D-05..D-09 | `sendContact` L17-25 (alerts), `sendConfirmation` L6-15 (client mails) | exact |
| `booking-api/jobs.js` (new; name is discretionary) | service | batch: timer-driven sweep over a persisted queue | PAY-01..03, D-01, D-02, D-08 | `contact.js` (module shape + injected `now`), `server.js` `releaseExpired` L25-26 and claim txn L107-117 (SQL/txn style) | partial (no timer analog) |
| `booking-api/jobs.test.js` (new) | test | transform + SQLite, no HTTP | PAY-01..03, D-11 | `contact.test.js` L21-26 (injected time), `slots.test.js` | role-match |
| `booking-api/server.test.js` (new) | test | request-response (HTTP integration) | TEST-01, TEST-02, D-10, D-11 | `slots.test.js` L22-28 (signed notify body); harness verified in scratch | role-match (no HTTP-test analog) |
| `booking-api/db.test.js` (new, conditional) | test | CRUD (migration) | D-01 | `contact.test.js` style | role-match |
| `booking-api/mailer.test.js` (new, optional) | test | transform (email text builders) | D-05, D-09 | `contact.test.js` / `slots.test.js` pure-function style | role-match |
| `js/booking-status.js` (modify) | browser component | polling request-response | D-04 | itself L9-19 | exact |
| `booking-api/.env.example` (modify, comment only) | config | n/a | D-06 | itself L15-16 | exact |

**Dropped after verification (do not plan work for these):**
- A `.min.js` for `booking-status.js`: none exists. `booking-confirmed.html:185` loads `js/booking-status.js` directly, so do NOT run terser/csso for this phase (the min-regeneration rule in CLAUDE.md covers only `js/script.js` and `css/styles.css`).
- `booking-api/package.json`: `"test": "node --test"` auto-discovers new `*.test.js` files; no flag is needed if stubs use injection (V2).
- `Dockerfile` / `docker-compose.casaos.yml`: `COPY booking-api/ ./` (Dockerfile L6) ships any new module as-is; D-06 means no new env var.
- `booking-api/catalog.json`, `booking-confirmed.html`: unchanged (D-04 is a string change in the JS; `GET /api/bookings/:id` already returns `meetLink`, server.js L144-148).

**Dependency order (from imports):** `db.js` schema -> `jobs.js` -> (`mailer.js`, `calendar.js`, independent of each other) -> `server.js` -> tests. `booking-status.js` and `.env.example` are independent.

## Verified Facts That Shape the Plan

- **V1. `createEvent` is NOT idempotent per booking (answers the D-03 check in CONTEXT "Integration Points").** `events.insert` (calendar.js L28-31) sends no event `id`; `requestId: bookingId` (L30) only dedupes *conference creation* (`booking-api/node_modules/googleapis/build/src/apis/calendar/v3.d.ts` L457-461: "If an ID provided is the same as for the previous request, the request is ignored"), so a second `insert` makes a second event. Worse, the `catch` (L32-36) swallows ANY error (timeout, 5xx, 409) and inserts a plain event, so "first insert succeeded but the response was lost" + retry = duplicate event. Calendar accepts a client-chosen event `id` (base32hex: `a-v`, `0-9`, 5-1024 chars, same file L670-677); a UUID with dashes removed is 32 hex chars and is valid. Detect "already exists" with `e.status === 409`: gaxios 6.7.1 sets `status` from the HTTP response, while `code` only carries system codes like `ECONNRESET` (`booking-api/node_modules/gaxios/build/src/common.js` L79-83; only one gaxios copy is installed). The exact error Google returns when a personal-Gmail calendar rejects Meet creation was NOT verified (needs the live API); confirm in sandbox before narrowing the fallback.
- **V2. Stubs need an injection seam (D-10).** `mock.module` is `undefined` on Node 26.10 without flags; assigning to an ESM namespace throws `TypeError` (both verified); `mailer.js` caches its transport (`tx ??=`, L3-4); `DEV_FAKE_CALENDAR` can only simulate success, never failure. So `createEvent` and the mail senders must reach the server/sweep as parameters. `t.mock.method(console, 'error', ...)` works for asserting D-08 log lines (verified); `mock.method` cannot patch module exports either (verified: same `TypeError`).
- **V3. `server.js` has import-time side effects.** It reads env and opens `env.DB_PATH || './bookings.db'` (L12-16) and calls `app.listen` (L153), so importing it today creates `./bookings.db` in the cwd and binds a port. With singletons kept, a test must set `process.env.*` first and then `await import('./server.js')` (static imports hoist). `DB_PATH=':memory:'` works with the unchanged `openDb`: the WAL pragma just returns `memory` (verified).
- **V4. Shared-DB fixtures clash (hit in the scratch prototype).** The claim logic (L110-111) treats any overlapping `paid` booking as a clash, so a test that reuses one slot makes later "valid payment" tests return `conflict`. Give each fixture its own slot, or use a fresh DB per test (easy only with a factory, V2).
- **V5. Runner discovery.** `node --test` executes `test-*.js`, `*.test.js`, `*-test.js`, `*_test.js`, `test.js` as test files; a helper named `test-helpers.js` WAS executed by the runner, `testkit.js` was not (verified). Name any shared helper e.g. `testkit.js`. Each test file runs in its own process, so env changes and `listen(0)` ports do not leak between files.
- **V6. `sendConfirmation` warns and returns when `SMTP_URL` is unset (mailer.js L7).** A retry-tracked step would count that as success with nothing sent. Retry-tracked sends must throw when unconfigured, like `sendContact` (L19). Decide how local dev without SMTP should behave (it will now log errors and exhaust retries).
- **V7. One shared synchronous SQLite connection.** Never `await` between `BEGIN IMMEDIATE` and `COMMIT`: another handler running during the await shares the connection (verified: a second `BEGIN IMMEDIATE` throws "within a transaction", and a plain write by the other handler is rolled back together with the first transaction). Existing code obeys this (L67-78, L108-117). The sweep must update rows synchronously, `await` Google/SMTP outside any transaction, then write the result synchronously. `setInterval` ticks (and a "kick right after replying 200") can overlap while a call is in flight, which would break D-03: use an in-flight guard or a lease (push `next_attempt` out before the call). `unref()` the timer so it never holds the process or tests open.
- **V8. Entry guard.** `import.meta.main` is `true` only for the entry module, including when launched through a symlink (verified). The `process.argv[1] === fileURLToPath(import.meta.url)` form is `false` through a symlink (verified), so prefer `import.meta.main`. Per Node docs it exists from v24.2 / v22.18 (only Node 26.10 was available locally); the production image is `node:24-alpine`. On older Node it is `undefined`, so the server would silently never listen.
- **V9. No migration mechanism exists; the primitives work on `node:sqlite` (verified).** `PRAGMA table_info(bookings)` lists columns; `ALTER TABLE ... ADD COLUMN x TEXT DEFAULT 'v'` fills existing rows with the default; repeating the ALTER throws `duplicate column name`, so it must be guarded; `PRAGMA user_version` round-trips; `CREATE TABLE IF NOT EXISTS` (the db.js L6 style) needs no guard.
- **V10. Event step state already exists.** `event_id` / `meet_link` columns (db.js L9) are written today at server.js L127, so "event done" is `event_id IS NOT NULL`. Only the email and alert steps need new persisted state.

## Pattern Assignments

### `booking-api/server.js` (route + composition root, request-response then background hand-off)

**Analog:** itself. In-repo precedent for dependency handling: pure modules receive their inputs and only `server.js` reads `process.env` at load.

**Imports pattern** (lines 1-10; add the new `jobs.js` import here, same `./name.js` relative style):
```js
import express from 'express';
import cors from 'cors';
import crypto from 'node:crypto';
import { readFileSync } from 'node:fs';
import { openDb } from './db.js';
import { computeSlots, toIso } from './slots.js';
import { freeBusy, createEvent } from './calendar.js';
import { checkoutHash, checkoutUrl, fmtAmount, verifyNotify } from './payhere.js';
import { sendConfirmation, sendContact } from './mailer.js';
import { validateContact, rateLimiter, EMAIL_RE } from './contact.js';
```

**Import-time side effects to move behind the entry guard / factory (TEST-01, D-10)** (lines 12-23, 132, 150-153):
```js
const catalog = JSON.parse(readFileSync(new URL('./catalog.json', import.meta.url))).professionals;
const env = process.env;
const db = openDb(env.DB_PATH || './bookings.db');
const HOLD_MS = 10 * 60e3;
const sandbox = env.PAYHERE_SANDBOX !== 'false';

const app = express();
// Set TRUST_PROXY to the number of reverse proxies in front of the API so req.ip is the real client.
if (env.TRUST_PROXY) app.set('trust proxy', Number(env.TRUST_PROXY) || env.TRUST_PROXY);
app.use(cors({ origin: env.SITE_ORIGIN }));
app.use(express.json({ limit: '10kb' }));
app.use('/api/payhere/notify', express.urlencoded({ extended: false }));
...
const contactLimit = rateLimiter({ max: 5, windowMs: 10 * 60e3 });   // L132: another module-level singleton
...
// In the Docker image the static website is served from the same container/origin.
if (env.STATIC_DIR) app.use(express.static(env.STATIC_DIR, { maxAge: '1h' }));

app.listen(env.PORT || 3000, () => console.log('booking-api listening'));   // L153
```
Two workable shapes (planner's call, Claude's discretion in CONTEXT):
- **A. Factory (suggested):** `export function createApp({ db, catalog, env = process.env, createEvent, mailer })` returning `{ app, ... }`. Routes stay as they are inside; `contactLimit` moves inside so each app gets its own limiter. Tests pass `openDb(':memory:')` and stubs, so V2 and V4 disappear.
- **B. Singletons + exports:** `export { app, db }` plus an exported mutable `deps` object that tests overwrite. Smaller diff, but one shared DB per test file (V4) and env-before-import ordering (V3, verified approach).

Entry guard replacing L153 (V8). Start the sweep here (on boot), never at import:
```js
if (import.meta.main) {
  // open the real DB, start the sweep (keep the returned stop fn), then listen
  app.listen(env.PORT || 3000, () => console.log('booking-api listening'));
}
```
Docker `CMD ["node", "server.js"]` (Dockerfile L26) still runs `server.js` as the entry, so the guard is true there.

**Auth/guard + validation pattern for notify, keep verbatim** (lines 96-104): signature + merchant id + booking amount + currency all give a bare `400`; non-success `status_code` returns `200`.

**Core pattern to change: claim transaction then post-payment work** (lines 105-130):
```js
  // Claim the booking in one transaction (idempotent: only the first successful callback creates the
  // event). If the hold lapsed and someone else took the slot before this payment landed, flag it.
  let outcome;
  db.exec('BEGIN IMMEDIATE');
  try {
    const clash = db.prepare(`SELECT id FROM bookings WHERE pro=? AND id<>? AND start < ? AND end > ? AND (status='paid' OR (status='pending' AND hold_expires >= ?))`)
      .get(bk.pro, bk.id, bk.end, bk.start, Date.now());
    outcome = clash ? 'conflict' : 'paid';
    const claimed = db.prepare(`UPDATE bookings SET status=? WHERE id=? AND status IN ('pending','expired')`).run(outcome, bk.id).changes;
    db.exec('COMMIT');
    if (!claimed) outcome = null;
    else if (clash) console.error(`PAID BOOKING CONFLICT: ${bk.id} (${bk.email}) paid after its hold lapsed; slot taken by ${clash.id}. Rebook or refund manually.`);
  } catch (e) { db.exec('ROLLBACK'); console.error(e); return res.sendStatus(500); }
  res.sendStatus(200);
  if (outcome !== 'paid') return;
  try {
    const pro = catalog[bk.pro], type = pro.sessions[bk.type];
    const ev = await createEvent({
      calendarId: pro.calendarId, bookingId: bk.id, start: bk.start, end: bk.end,
      summary: `${type.label}: ${bk.name}`,
      description: `Client: ${bk.name}\nEmail: ${bk.email}\nPhone: ${bk.phone}\nNotes: ${bk.notes}`,
    });
    db.prepare('UPDATE bookings SET event_id=?, meet_link=? WHERE id=?').run(ev.eventId, ev.meetLink, bk.id);
    await sendConfirmation({ to: bk.email, name: bk.name, proName: pro.name, label: type.label, startIso: bk.start, meetLink: ev.meetLink });
  } catch (e) { console.error('post-payment step failed for', bk.id, e); }
});
```
How to extend while keeping the "claim, COMMIT, reply 200" ordering (CONTEXT "Established Patterns"):
- Enqueue inside the same transaction, right after `claimed` is known and BEFORE `db.exec('COMMIT')`. Claim and queued work then commit together, and a throw rolls back and returns 500 so PayHere re-sends the callback. Today `COMMIT` precedes the `claimed` check, so the statements need reordering:
  ```js
  const claimed = db.prepare(`UPDATE ... WHERE id=? AND status IN ('pending','expired')`).run(outcome, bk.id).changes;
  if (claimed) enqueuePostPayment(db, bk.id, outcome);   // NEW; outcome 'paid' -> event + confirmation; 'conflict' -> client conflict email + admin alert (D-09, D-07b)
  db.exec('COMMIT');
  ```
- A duplicate notify gets `claimed = 0` and enqueues nothing, which is the notify-level half of D-03 (the DB-level half is a unique key on the queue, see `db.js`).
- Keep the `PAID BOOKING CONFLICT:` log line (L116); operators already grep for it (CONCERNS "Known Bugs").
- Replace L119-129 (inline `createEvent` + `sendConfirmation`) with handlers that the sweep calls. The event summary/description construction (L123-125) moves into the event handler. Optionally kick one sweep right after `res.sendStatus(200)` so the first attempt keeps today's latency instead of waiting for the interval.
- The `description` string includes `Notes:` (existing behaviour, L125; CONCERNS flags notes as possibly sensitive). Admin alert fields per D-07 are id, name, email, phone, practitioner, session, start time; keep `notes` out of the alert.

**Error-handling / logging style to copy** (lines 138-141, contact route):
```js
  try {
    await sendContact(value);
    res.json({ ok: true });
  } catch (e) { console.error('contact email failed', e); res.status(502).json({ error: 'Could not send your message. Please email or call us instead.' }); }
```

---

### `booking-api/db.js` (model / schema, CRUD)

**Analog:** itself (lines 1-12, the whole file):
```js
import { DatabaseSync } from 'node:sqlite';

export function openDb(path) {
  const db = new DatabaseSync(path);
  db.exec('PRAGMA journal_mode = WAL');
  db.exec(`CREATE TABLE IF NOT EXISTS bookings (
    id TEXT PRIMARY KEY, pro TEXT, type TEXT, start TEXT, end TEXT,
    name TEXT, email TEXT, phone TEXT, notes TEXT,
    amount REAL, status TEXT, hold_expires INTEGER, event_id TEXT, meet_link TEXT, created INTEGER
  )`);
  return db;
}
```
Conventions to follow: snake_case columns; epoch-ms `INTEGER` for times (`hold_expires`, `created`); ISO strings as `TEXT` for slot times; schema lives only in `openDb`; `openDb(path)` already accepts `':memory:'` (V3), so tests need no change here.

Storage shape is Claude's discretion (CONTEXT). Both options, with what each costs:
- **Separate `jobs` table (lower migration risk):** `CREATE TABLE IF NOT EXISTS jobs (...)` in the same style as L6, no `ALTER` on the production `bookings` table, so pre-existing rows are untouched. A `UNIQUE (booking_id, kind)` key plus `INSERT OR IGNORE` makes double-enqueue impossible (D-03); one row per step (`calendar_event`, `confirmation_email`, `conflict_email`, `admin_alert`) gives D-02's "separate steps" and D-08's "alert retried on the same schedule" for free. Suggested columns: `id INTEGER PRIMARY KEY, booking_id TEXT NOT NULL, kind TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, next_attempt INTEGER NOT NULL, done INTEGER, last_error TEXT, created INTEGER`.
- **Columns on `bookings`:** needs the guarded `ALTER` (V9) for every new column, and a migration test (see `db.test.js`). Event-step state is already `event_id` (V10).

Decide a backfill policy for existing `paid` rows with `event_id IS NULL` (CONCERNS "Known Bugs" suggests scanning for them). Data so far is PayHere sandbox only; auto-creating events and emails for old test bookings on first boot is probably unwanted, so "new rows only" is the simplest default.

Guarded-ALTER form if columns are chosen (no in-repo analog; primitives verified, V9):
```js
const cols = db.prepare('PRAGMA table_info(bookings)').all().map((c) => c.name);
if (!cols.includes('mail_sent')) db.exec('ALTER TABLE bookings ADD COLUMN mail_sent INTEGER');
```

---

### `booking-api/calendar.js` (integration service, request-response)

**Analog:** itself (lines 23-38). Current code, annotated with the V1 problems:
```js
export async function createEvent({ calendarId, summary, description, start, end, bookingId }) {
  if (process.env.DEV_FAKE_CALENDAR) return { eventId: 'dev-' + bookingId, meetLink: 'https://meet.google.com/dev-fake' }
  const body = { summary, description, start: { dateTime: start }, end: { dateTime: end } };
  let r;
  try {
    r = await client().events.insert({
      calendarId, conferenceDataVersion: 1,
      requestBody: { ...body, conferenceData: { createRequest: { requestId: bookingId, conferenceSolutionKey: { type: 'hangoutsMeet' } } } },
    });                                   // no event id: a repeat call creates a second event
  } catch (e) {
    // Service accounts on personal Gmail calendars cannot create Meet links; still book the slot.
    console.warn('Meet link not created, creating plain event:', e.message);
    r = await client().events.insert({ calendarId, requestBody: body });   // falls back on ANY error, also timeouts/5xx/409
  }
  return { eventId: r.data.id, meetLink: r.data.hangoutLink ?? null };
}
```
Pattern to apply (no in-repo analog; facts in V1):
```js
const eventId = bookingId.replaceAll('-', '');       // deterministic per booking; UUID hex is valid base32hex
// 1) insert with requestBody: { id: eventId, ...body, conferenceData }  (and the same id on the plain-event fallback)
// 2) catch: if (e.status === 409) r = await client().events.get({ calendarId, eventId });   // an earlier attempt already created it
// 3)        else if it is the Meet-unsupported rejection -> plain insert with the same id
// 4)        else throw e;                           // transient: let the sweep retry (keeps Meet creation on the next attempt)
```
Keep the `DEV_FAKE_CALENDAR` short-circuit (already deterministic per booking). Semicolons: L16 and L24 omit them; add them on new lines (CLAUDE.md: prefer semicolons in new server code). Unit-testing the 409 path needs a seam such as `createEvent(args, cal = client())` because `client()` is a lazy module singleton (L3-13); this is optional since the sweep tests stub `createEvent` itself.

---

### `booking-api/mailer.js` (integration service, request-response)

**Analog:** itself. Alerts copy `sendContact`; client mails copy `sendConfirmation`. Whole file (lines 1-25):
```js
import nodemailer from 'nodemailer';

let tx;
const transport = () => (tx ??= nodemailer.createTransport(process.env.SMTP_URL));

export async function sendConfirmation({ to, name, proName, label, startIso, meetLink }) {
  if (!process.env.SMTP_URL) { console.warn('SMTP_URL not set; skipping email to', to); return; }
  const when = new Date(startIso).toLocaleString('en-GB', { timeZone: 'Asia/Colombo', dateStyle: 'full', timeStyle: 'short' });
  await transport().sendMail({
    from: process.env.MAIL_FROM, to,
    subject: `Your EMM session is confirmed: ${when}`,
    text: `Hi ${name},\n\nYour ${label} with ${proName} is confirmed for ${when} (Sri Lanka time).\n` +
      (meetLink ? `Join online: ${meetLink}\n` : '') + `\nNeed to reschedule? Please give at least 24 hours' notice.\n\nEMM`,
  });
}

// Unlike confirmations, contact messages must never be dropped silently: throw if mail is not configured.
export async function sendContact({ name, email, phone, subject, message }) {
  if (!process.env.SMTP_URL || !process.env.CONTACT_TO) throw new Error('SMTP_URL / CONTACT_TO not configured');
  await transport().sendMail({
    from: process.env.MAIL_FROM, to: process.env.CONTACT_TO, replyTo: email,
    subject: `Website enquiry${subject ? ` (${subject})` : ''}: ${name}`,
    text: `Name: ${name}\nEmail: ${email}\nPhone: ${phone || '-'}\nTopic: ${subject || '-'}\n\n${message}`,
  });
}
```
Changes and the analog to follow for each:
- **Admin alert (new `sendAdminAlert`, D-06/D-07/D-08):** copy `sendContact` exactly for the guard (`if (!process.env.SMTP_URL || !process.env.CONTACT_TO) throw ...`, L19) and the recipient (`to: process.env.CONTACT_TO`). Body as `Key: value` lines like L23 (booking id, name, email, phone, practitioner, session, start time, and for the incomplete case what is missing plus "create the event by hand"). It must throw on failure so the sweep can retry it (V6).
- **Client conflict email (new `sendConflict`, D-09):** same shape and tone as `sendConfirmation` (`Hi ${name},` ... `EMM` sign-off), saying the slot was taken while payment processed and EMM will contact them to rebook or refund. Throw when `SMTP_URL` is unset (V6).
- **`sendConfirmation` (D-05, V6):** with no `meetLink` the text today just omits the Join line (L13), so the client is not told anything about the link. Add a no-link branch saying EMM will send the Meet link separately. This also covers the existing plain-event fallback (calendar.js L35, `meetLink` null). Change the L7 warn-and-skip to a throw for retry-tracked sends (or add a flag), see V6.
- The `when` expression (L8) is needed by every new mail; extract one local `fmtWhen(startIso)` rather than pasting it three more times (same expression as `js/booking-status.js` L14).
- Keep the lazy cached `transport()` (L3-4) and call-time `process.env` reads. Optional: export the pure text builders so wording is unit-testable like `computeSlots` (`mailer.test.js`).

---

### `booking-api/jobs.js` (new; service, batch / timer-driven sweep)

**Analogs:** `booking-api/contact.js` for module shape and injected time; `server.js` L25-26 and L107-117 for SQL and transaction style.

**Module shape** (`contact.js` L1-3, L18-27, a small module with a one-line purpose comment first, UPPER_SNAKE constants, a pure/closure export taking `now`):
```js
// Fixed-window per-key limiter: allow `max` hits per `windowMs`.
export function rateLimiter({ max, windowMs }) {
  const hits = new Map();
  return (key, now = Date.now()) => {
    for (const [k, h] of hits) if (now - h.start >= windowMs) hits.delete(k);
    const h = hits.get(key) ?? { start: now, n: 0 };
    h.n++; hits.set(key, h);
    return h.n <= max;
  };
}
```
and `slots.js` L9: `export function computeSlots({ date, pro, minutes, busy, now = new Date() })`. Rule: time is a parameter with a default, so tests jump past backoff without timers (TESTING.md "Code is designed for injection"). `mock.timers` exists but is not needed (verified).

**SQL helper style** (`server.js` L25-26):
```js
const releaseExpired = () =>
  db.prepare(`UPDATE bookings SET status='expired' WHERE status='pending' AND hold_expires < ?`).run(Date.now());
```
The `UPDATE ... WHERE <state guard>` plus `.run(...).changes` check (L113) is the established idempotent-claim idiom; use it for "this job is due and not done".

**Error/logging convention** (CLAUDE.md + `server.js` L116, L129): log with a context id and an operator-greppable marker, never secrets or request bodies; `console.error('post-payment step failed for', bk.id, e)`. D-08's "clear ERROR line" is the same idea, e.g. a `POST-PAYMENT GAVE UP:` / `ADMIN ALERT FAILED:` marker plus booking id and kind. Persist only `e.message` in any `last_error` column.

**Suggested surface** (conventions only; the design is the planner's). ES module, semicolons, single quotes, dependencies by parameter. `~6 attempts over ~1 hour` (D-02) is satisfied e.g. by delays of 1, 5, 10, 15, 30 minutes (61 min total); numbers are discretionary:
```js
// Persisted post-payment work (calendar event, emails, admin alerts), retried by a sweep with backoff.
export const MAX_ATTEMPTS = 6;
const DELAYS_MS = [60e3, 5 * 60e3, 10 * 60e3, 15 * 60e3, 30 * 60e3];
export const retryDelay = (attempts) => (attempts >= MAX_ATTEMPTS ? null : DELAYS_MS[attempts - 1]);  // pure; null = give up
export function enqueue(db, bookingId, kind, now = Date.now()) { /* INSERT OR IGNORE; sync, safe inside the notify txn */ }
export async function runSweep({ db, handlers, now = Date.now() }) { /* due rows; guard against overlap (V7); await handler OUTSIDE any txn; mark done / bump attempts / give up -> alert */ }
export function startSweep(deps, { intervalMs = 30e3 } = {}) { /* setInterval(...).unref(); return a stop function */ }
```
Semantics from CONTEXT to encode: event and email are separate steps and a finished step is never redone (D-02); the confirmation email waits for the event step to succeed or give up, and after give-up it is sent without a Meet link (D-05); exhausting event or email raises exactly one admin alert saying what is missing (D-07a); every `conflict` raises a client email plus an admin alert (D-07b, D-09); a failing alert is retried on the same schedule with an ERROR line per failure (D-08).

---

### `booking-api/jobs.test.js` (new; test)

**Analogs:** `booking-api/contact.test.js` (injected-time rate limiter test, L21-26) and `booking-api/slots.test.js` (fixtures as module-level consts, L7-8).

**Header + fixtures style** (`slots.test.js` L1-8):
```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { computeSlots } from './slots.js';
...
const pro = { hours: { 1: ['09:00', '12:00'] }, bufferMin: 15, minNoticeHours: 0 };
const now = new Date('2026-01-01T00:00:00Z');
```
**Injected-time style to copy** (`contact.test.js` L21-26):
```js
test('rate limiter allows max hits per window then resets', () => {
  const hit = rateLimiter({ max: 2, windowMs: 1000 });
  assert.ok(hit('a', 0)); assert.ok(hit('a', 10)); assert.ok(!hit('a', 20));
  assert.ok(hit('b', 20));
  assert.ok(hit('a', 1000));
});
```
Conventions: flat top-level `test()` calls, no `describe`, inline literal fixtures varied with spread, `assert.equal` / `assert.deepEqual` / `assert.ok(!x)`, fixed dates with explicit `+05:30` or `Z`. Async tests are new here (all existing tests are sync); use `async () => {}`.

Cases implied by D-02/D-03/D-05/D-07/D-08/D-11 (stubs are closures that count calls and throw on demand, passed in as `handlers`/deps per V2):
- `retryDelay` schedule and the give-up `null` (pure, like the `computeSlots` tests).
- Enqueue twice leaves one job (unique key) on `openDb(':memory:')`.
- Calendar stub fails twice then succeeds: one event, one confirmation, by advancing the injected `now` (no real waiting).
- Event succeeds, email keeps failing: the event handler runs once (D-02).
- Limit reached on the event: link-less confirmation sent and exactly one admin alert naming what is missing (D-05, D-07a).
- `conflict`: client email plus admin alert (D-09, D-07b). Failing alert: retried and an ERROR line logged, asserted via `t.mock.method(console, 'error', () => {})` (verified, V2).
- Restart durability (D-01): use a file DB under `mkdtempSync(join(tmpdir(), 'emm-'))`, enqueue, `db.close()`, reopen with `openDb(path)`, sweep, and expect the work to complete.

---

### `booking-api/server.test.js` (new; test, HTTP integration)

**Analog:** `booking-api/slots.test.js` L22-28 for the signed notify body; there is no in-repo HTTP test. The harness below was **verified** (5/5 passing) against a scratch copy of the current handler with `app.listen` replaced by `export { app, db }`. It uses only `node:test`, global `fetch` and `node:events`, so no supertest dependency (the repo has no devDependencies and the image installs with `--omit=dev`).

Signed-body analog (`slots.test.js` L22-28) and the formula the helper must reproduce (`payhere.js` L15):
```js
test('notify signature verifies and rejects tampering', () => {
  const md5 = (s) => crypto.createHash('md5').update(s).digest('hex').toUpperCase();
  const body = { merchant_id: 'M', order_id: 'O', payhere_amount: '4000.00', payhere_currency: 'LKR', status_code: '2' };
  body.md5sig = md5('MO4000.00LKR2' + md5('sec'));
  assert.ok(verifyNotify(body, 'sec'));
  assert.ok(!verifyNotify({ ...body, payhere_amount: '1.00' }, 'sec'));
});
// payhere.js L15: md5sig = md5(merchant_id + order_id + payhere_amount + payhere_currency + status_code + md5(secret))
```
`payhere.js` does not export `md5`, and `checkoutHash` uses a different formula (no `status_code`), so keep a local `md5` helper as `slots.test.js` does.

Verified harness (singleton form; with a factory replace the dynamic import by `createApp({ db: openDb(':memory:'), ...stubs })` and V4 goes away):
```js
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { once } from 'node:events';

// server.js reads env and opens the DB at import time, and static imports hoist, so set env first and import dynamically.
process.env.DB_PATH = ':memory:';
process.env.PAYHERE_MERCHANT_ID = 'M1';
process.env.PAYHERE_MERCHANT_SECRET = 'sec';
const { app, db } = await import('./server.js');

const server = app.listen(0); // ephemeral port
await once(server, 'listening');
const base = `http://127.0.0.1:${server.address().port}`;
after(() => server.close());

const md5 = (s) => crypto.createHash('md5').update(s).digest('hex').toUpperCase();

function notify(overrides = {}) {
  const b = { merchant_id: 'M1', order_id: 'b1', payhere_amount: '4000.00', payhere_currency: 'LKR', status_code: '2', ...overrides };
  b.md5sig ??= md5(b.merchant_id + b.order_id + b.payhere_amount + b.payhere_currency + b.status_code + md5('sec'));
  return fetch(`${base}/api/payhere/notify`, { method: 'POST', body: new URLSearchParams(b) }); // urlencoded, as PayHere sends
}

let day = 0; // each fixture gets its own slot, otherwise an earlier paid booking makes later ones 'conflict' (V4)
function addBooking(id, { status = 'pending', holdExpires = Date.now() + 600e3, start, end } = {}) {
  const s = start ?? new Date(Date.UTC(2026, 11, 7 + day++, 4, 30)).toISOString();
  const e = end ?? new Date(new Date(s).getTime() + 3600e3).toISOString();
  db.prepare(`INSERT INTO bookings (id,pro,type,start,end,name,email,phone,notes,amount,status,hold_expires,created) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(id, 'nimethri', 'mindfulness-60', s, e, 'Ana', 'ana@x.lk', '0771234567', '', 4000, status, holdExpires, Date.now());
}
const row = (id) => ({ ...db.prepare('SELECT status FROM bookings WHERE id=?').get(id) });
```
D-11 cases, all verified green against the current handler:
```js
test('valid payment -> paid', async () => {
  addBooking('b1');
  assert.equal((await notify()).status, 200);
  assert.deepEqual(row('b1'), { status: 'paid' });
});
test('bad signature -> 400 and booking untouched', async () => {
  addBooking('b2');
  assert.equal((await notify({ order_id: 'b2', md5sig: 'DEADBEEF' })).status, 400);
  assert.equal(row('b2').status, 'pending');
});
test('wrong amount or currency (validly signed) -> 400', async () => {
  addBooking('b3');
  assert.equal((await notify({ order_id: 'b3', payhere_amount: '1.00' })).status, 400);
  assert.equal((await notify({ order_id: 'b3', payhere_currency: 'USD' })).status, 400);
  assert.equal(row('b3').status, 'pending');
});
test('hold lapsed and slot taken -> conflict', async () => {
  const S = '2026-12-30T04:30:00.000Z', E = '2026-12-30T05:30:00.000Z';
  addBooking('taken', { status: 'paid', start: S, end: E });
  addBooking('late', { holdExpires: Date.now() - 1000, start: S, end: E });
  assert.equal((await notify({ order_id: 'late' })).status, 200);
  assert.equal(row('late').status, 'conflict');
});
test('duplicate notify is idempotent', async () => {
  addBooking('dup');
  assert.equal((await notify({ order_id: 'dup' })).status, 200);
  assert.equal((await notify({ order_id: 'dup' })).status, 200);
  assert.equal(row('dup').status, 'paid');
});
```
Catalog fixture: the handler resolves `catalog[bk.pro].sessions[bk.type]` (server.js L121), so fixtures must use real ids from `catalog.json`: `nimethri` / `mindfulness-60` (price 4000, matching `amount` 4000 and `payhere_amount: '4000.00'`). The scratch run used `DEV_FAKE_CALENDAR=1` only because the unchanged handler still calls the real `createEvent`; once calendar/mailer are injected stubs, drop it. Phase additions on top of this harness: after a notify, run the sweep with stubs and assert one `createEvent` call / one confirmation (D-03), and that `conflict` produces the client email plus admin alert.

---

### `booking-api/db.test.js` (new, conditional) and `booking-api/mailer.test.js` (new, optional)

**Analog:** `booking-api/contact.test.js` (flat tests, pure assertions, inline fixtures).
- `db.test.js` only if the plan alters `bookings` or backfills (D-01 flags that migration as costly): create a file DB in `mkdtempSync(join(tmpdir(), 'emm-'))` using the legacy `CREATE TABLE` text from db.js L6-10, insert a `paid` row, call `openDb(path)` twice, assert the new column/table exists, the row is intact, and the second call does not throw (V9: re-running `ALTER` throws without the guard).
- `mailer.test.js` only if pure text builders are exported: assert the no-link wording (D-05), conflict wording (D-09) and that alert text contains the D-07 fields. Offline option for exercising the real senders: `SMTP_URL='smtp://localhost?jsonTransport=true'` makes nodemailer render without a network (verified), but `sendMail`'s result is discarded inside `mailer.js`, so builders or injection are simpler.

---

### `js/booking-status.js` (browser component, polling request-response)

**Analog:** itself. The only change is the `paid` copy at L15 (D-04); status flips to `paid` in the claim transaction before the event exists, so the page already shows "confirmed" immediately and needs no logic change. Current block (lines 9-19):
```js
  const poll = async () => {
    try {
      const r = await fetch(`${API}/api/bookings/${encodeURIComponent(id)}`)
      const b = await r.json()
      if (b.status === "paid") {
        const when = new Date(b.start).toLocaleString("en-GB", { timeZone: "Asia/Colombo", dateStyle: "full", timeStyle: "short" })
        return show("Booking confirmed", `Your session is booked for ${when} (Sri Lanka time). A confirmation email is on its way.`)
      }
      if (b.status === "conflict") return show("Time no longer available", "That time was taken while your payment was processing. We'll contact you to rebook or refund.")
      if (b.status === "failed") return show("Payment failed", "Your payment did not go through. Please try booking again.")
    } catch {}
```
Style (CLAUDE.md, browser JS): no semicolons, double quotes, 2-space indent, template literals, leading `;(() => {` IIFE. Replace the trailing sentence at L15 with wording that says the Meet link will arrive by email shortly. The `conflict` text at L17 already matches D-09 ("We'll contact you to rebook or refund"). Out of scope: the swallowed-error `catch {}` / 404 handling (CONCERNS lists it separately).

---

### `booking-api/.env.example` (config, comment only)

**Analog:** itself (lines 15-16):
```
# Inbox that receives contact-form messages
CONTACT_TO=
```
D-06 reuses `CONTACT_TO` for admin alerts and adds no new variable; update only the comment so the owner knows booking alerts also land there.

---

## Shared Patterns

### Throw-when-unconfigured for mail that must not be dropped
**Source:** `booking-api/mailer.js` L17-19 (`sendContact`); the opposite, warn-and-skip, is L7 (`sendConfirmation`).
**Apply to:** `sendAdminAlert`, `sendConflict`, and the confirmation send once it is retry-tracked (V6).
```js
// Unlike confirmations, contact messages must never be dropped silently: throw if mail is not configured.
export async function sendContact({ name, email, phone, subject, message }) {
  if (!process.env.SMTP_URL || !process.env.CONTACT_TO) throw new Error('SMTP_URL / CONTACT_TO not configured');
```

### Log failures with context ids and an operator-greppable marker
**Source:** `booking-api/server.js` L116 and L129; rule in CLAUDE.md "Logging" (no secrets, no request bodies).
**Apply to:** the sweep's give-up and alert-failure paths (D-08), the conflict path.
```js
console.error(`PAID BOOKING CONFLICT: ${bk.id} (${bk.email}) paid after its hold lapsed; slot taken by ${clash.id}. Rebook or refund manually.`);
...
catch (e) { console.error('post-payment step failed for', bk.id, e); }
```

### Short synchronous transactions, no `await` inside
**Source:** `booking-api/server.js` L108-117 (notify claim) and L67-78 (booking insert).
**Apply to:** the notify enqueue, any sweep state update (V7).
```js
db.exec('BEGIN IMMEDIATE');
try {
  ...
  db.exec('COMMIT');
} catch (e) { db.exec('ROLLBACK'); console.error(e); return res.sendStatus(500); }
```
`node:sqlite` is one synchronous connection shared by all requests. The L67-78 block is mis-indented with two `ROLLBACK` calls (CONCERNS "Fragile Areas"); copy the L108-117 shape, not that indentation.

### Idempotent state claim via guarded UPDATE + `.changes`
**Source:** `booking-api/server.js` L113.
**Apply to:** job claiming/completion in the sweep, and anything that must run once.
```js
const claimed = db.prepare(`UPDATE bookings SET status=? WHERE id=? AND status IN ('pending','expired')`).run(outcome, bk.id).changes;
```

### Time as a parameter with a default (testability)
**Source:** `booking-api/contact.js` L21 (`(key, now = Date.now())`), `booking-api/slots.js` L9 (`now = new Date()`).
**Apply to:** `runSweep`, `enqueue`, `retryDelay`. No timers in tests.

### Asia/Colombo date formatting in emails
**Source:** `booking-api/mailer.js` L8 (also `js/booking-status.js` L14).
**Apply to:** all new email bodies.
```js
const when = new Date(startIso).toLocaleString('en-GB', { timeZone: 'Asia/Colombo', dateStyle: 'full', timeStyle: 'short' });
```

### Code style
**Source:** CLAUDE.md "Code Style".
- Server JS (`booking-api/*.js`): ES modules, semicolons, single quotes, 2-space indent, one-line purpose comment as the first line of each file, UPPER_SNAKE module constants, camelCase verb-first functions, snake_case DB columns mapped to camelCase in JSON.
- Browser JS (`js/*.js`): no semicolons, double quotes, 2-space indent, arrow functions.

### Test conventions
**Source:** `booking-api/slots.test.js`, `booking-api/contact.test.js`, TESTING.md.
`import test from 'node:test'` + `import assert from 'node:assert/strict'`; flat `test()` calls; inline fixtures; co-located `<module>.test.js`; no new dependencies; helper files must not match the runner globs (V5).

### Env access
**Source:** `booking-api/mailer.js` and `calendar.js` read `process.env` at call time; `server.js` L13 holds `const env = process.env` (a live reference, so request-time reads see later changes) but evaluates `sandbox` (L16), the catalog and the DB at import (V3).
**Apply to:** new modules should take config/deps as parameters rather than reading env at import.

## No Analog Found

Files or sub-patterns with no close match in the codebase (planner should use the verified notes above, since there is no RESEARCH.md):

| File / Sub-pattern | Role | Data Flow | Reason |
|--------------------|------|-----------|--------|
| Timer-driven sweep (`setInterval`, `unref`, stop fn) in `jobs.js` | service | batch / timer | `grep` finds no `setInterval` / `setTimeout` / `setImmediate` anywhere in `booking-api/*.js`; see V7 for overlap and `unref` rules |
| App factory / `import.meta.main` entry guard in `server.js` | composition root | n/a | `server.js` has no exports; every other module is already parameter-driven (see V8 for guard semantics) |
| Schema migration in `db.js` | model | CRUD | `grep` finds no `ALTER TABLE`, `user_version` or `table_info`; primitives verified in V9 |
| HTTP integration test of an Express route | test | request-response | Only pure-function tests exist; harness verified above (no supertest) |
| Idempotent external create (deterministic id, 409 -> get) in `calendar.js` | integration | request-response | `createEvent` is the only calendar write and is not idempotent (V1) |
| Sweep/retry test with failing-then-succeeding stubs | test | transform | No stubs or async tests exist yet; closure counters + injected `now` per V2 |

## Metadata

**Analog search scope:** `booking-api/` (all `*.js`, `catalog.json`, `package.json`, `.env.example`), `js/booking-status.js`, `js/booking.js`, `booking-confirmed.html`, `Dockerfile`, `.dockerignore`, `.gitignore`, `docker-compose.casaos.yml`, `.planning/codebase/{ARCHITECTURE,CONCERNS,TESTING}.md`, `.planning/{REQUIREMENTS,ROADMAP,STATE}.md`, phase CONTEXT and DISCUSSION-LOG, `.planning/graphs/GRAPH_REPORT.md` (communities `server.js`, `openSlots`, `sendContact`, `slots.test.js` match what was read).
**Files scanned:** about 30 (9 booking-api JS modules/tests read in full)
**Scratch verification (session scratchpad, outside the repo):** `node:sqlite` migration primitives and `:memory:` + WAL; `import.meta.main` vs `argv[1]` incl. symlink; `mock.module` availability and ESM-namespace immutability; `node --test` file discovery; nodemailer `jsonTransport` via URL; `t.mock.method(console, ...)`; full notify harness (5/5 pass) against a copy of `server.js`; gaxios error fields and Calendar `Event.id` rules read from installed `node_modules`.
**Baseline:** `cd booking-api && npm test` = 8/8 passing on Node v26.10.0 before any change; production image is `node:24-alpine`.
**Pattern extraction date:** 2026-10-18

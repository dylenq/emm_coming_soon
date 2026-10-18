---
phase: 01-reliable-payments
plan: 01
subsystem: payments
tags: [payhere, sqlite, node-sqlite, job-queue, retry-backoff, express, node-test, idempotency]

# Dependency graph
requires: []
provides:
  - "jobs table (UNIQUE booking_id+kind) and jobs.js: persisted calendar_event and confirmation_email queue, lease-claimed runSweep with 6-attempt backoff, startSweep (unref'd timer, boot run, kick), createHandlers"
  - "createApp({ db, catalog, env, calendar, mailer, onWorkQueued }) returning { app, sweep }, loadCatalog, and an import.meta.main entry guard: importing server.js starts nothing"
  - "notify claim that queues the post-payment jobs in the same transaction and accepts pending, expired and failed bookings (D-12)"
  - "testkit.js (CATALOG, addBooking, makeStubs with failures and noMeetLink switches) and server.test.js: 19 tests including a process-level test of node server.js"
affects: [01-02 calendar idempotency and mailer, 01-03 alerts and retry-engine proof, phase 2 booking tests, phase 3 env fail-fast]

# Actuals (#2632): estimateTokens (chars/4) over the realized diff of the two task commits, booking-api/ only
actuals:
  tokens: 12305
  tasks: 2
  commits: 2
commits: 2
plan_head_before: 2fd0433a8409581e2f90a34ff39baa11cf0e2035
plan_head_after: c14730b7f93cb9288a701b6666ad72579f9105f0

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Dependencies by parameter, time as a defaulted now: createApp injects calendar and mailer, runSweep takes now, so tests never wait or mock modules"
    - "No await between BEGIN IMMEDIATE and COMMIT on the shared synchronous connection; external calls run in the sweep outside any transaction"
    - "Only error messages (cut to 500 chars) reach logs and jobs.last_error, never error objects"
    - "Process-level test: spawn node server.js with an explicit env object against a mkdtemp database"

key-files:
  created:
    - booking-api/jobs.js
    - booking-api/testkit.js
    - booking-api/server.test.js
  modified:
    - booking-api/db.js
    - booking-api/server.js

key-decisions:
  - "Post-payment work lives in a separate SQLite jobs table so existing bookings rows need no migration and existing paid rows are not backfilled (D-01)"
  - "A job is leased by a guarded UPDATE that bumps attempts at claim time and hides it for 10 minutes; 6 attempts at 0, 1, 6, 16, 31 and 61 minutes (D-02, T-01-03, T-01-05)"
  - "A verified success callback claims pending, expired and failed bookings; replays for paid or conflict bookings claim nothing (D-12, D-03)"
  - "server.js is importable: all state is created in createApp, and opening the database, starting the sweep and listening sit behind an import.meta.main guard with a realpath fallback (D-10, TEST-01)"

patterns-established:
  - "Test seam: createApp({ db: openDb(':memory:'), calendar, mailer }) plus sweep(now), one fresh app per test"
  - "Shared fixtures in booking-api/testkit.js, named so node --test does not run it as a test file"

requirements-completed: [TEST-01, TEST-02, PAY-01]

# Coverage metadata (#1602)
coverage:
  - id: D1
    description: "Importing server.js neither listens nor opens a database; all server state is created inside createApp"
    requirement: TEST-01
    verification:
      - kind: integration
        ref: "booking-api/server.test.js#importing server.js neither listens nor opens a database"
        status: pass
    human_judgment: true
    rationale: "Plan flagged assumption: TEST-01 was unclassified by the edge probe and is treated as testability (no listener or database file on import). A reviewer should confirm that importable does not also require exporting route handlers or HOLD_MS."
  - id: D2
    description: "A validly signed notify marks the booking paid and queues the event and confirmation jobs in the same transaction; one sweep creates one event and one confirmation"
    requirement: PAY-01
    verification:
      - kind: integration
        ref: "booking-api/server.test.js#valid payment -> paid, then one sweep creates one event and one confirmation"
        status: pass
    human_judgment: false
  - id: D3
    description: "node server.js as the entry module opens DB_PATH, resumes queued work on boot, listens, and kicks the sweep after a notify"
    requirement: TEST-01
    verification:
      - kind: e2e
        ref: "booking-api/server.test.js#entry module: node server.js opens DB_PATH, resumes queued work on boot, listens, and a notify kicks the sweep"
        status: pass
    human_judgment: false
  - id: D4
    description: "Notify rejects bad signature, other merchant, unknown order, wrong amount (exact two-decimal string) and wrong currency with 400 and leaves booking and jobs untouched; non-success codes never queue work"
    requirement: TEST-02
    verification:
      - kind: integration
        ref: "booking-api/server.test.js#bad signature -> 400, booking untouched, nothing queued"
        status: pass
      - kind: integration
        ref: "booking-api/server.test.js#wrong amount or currency (validly signed) -> 400"
        status: pass
      - kind: integration
        ref: "booking-api/server.test.js#status_code 0 keeps the booking pending and -2 marks it failed, nothing queued"
        status: pass
    human_judgment: false
  - id: D5
    description: "Lapsed holds in both the pending and expired forms become paid when the slot is free and conflict when it is taken, with exact overlap boundaries and the PAID BOOKING CONFLICT log line"
    requirement: TEST-02
    verification:
      - kind: integration
        ref: "booking-api/server.test.js#expired status (as written by the slot sweep) and slot taken -> conflict"
        status: pass
      - kind: integration
        ref: "booking-api/server.test.js#adjacent slot: a paid booking ending exactly when this one starts does not conflict"
        status: pass
    human_judgment: false
  - id: D6
    description: "A success callback after a failure callback is claimed (paid with the normal work, or conflict), never silently ignored; replays for paid or conflict bookings claim nothing"
    requirement: TEST-02
    verification:
      - kind: integration
        ref: "booking-api/server.test.js#success after a failure callback, slot taken -> conflict, never ignored (D-12)"
        status: pass
      - kind: integration
        ref: "booking-api/server.test.js#a replayed success callback for a conflict booking claims nothing (claim guard, D-03)"
        status: pass
    human_judgment: false
  - id: D7
    description: "Duplicate notifies leave exactly two jobs and never call createEvent or sendConfirmation twice; a failing calendar call logs its message only and never leaks request credentials; the public status route exposes only status, start and meetLink"
    requirement: PAY-01
    verification:
      - kind: integration
        ref: "booking-api/server.test.js#duplicate notify is idempotent"
        status: pass
      - kind: integration
        ref: "booking-api/server.test.js#a failing calendar call is logged by message only and never leaks request credentials"
        status: pass
      - kind: integration
        ref: "booking-api/server.test.js#booking status endpoint exposes only status, start and meetLink"
        status: pass
    human_judgment: false

# Metrics
duration: 12min
completed: 2026-10-18
status: complete
---

# Phase 01 Plan 01: Persisted Post-Payment Queue and Notify Test Matrix Summary

**SQLite-persisted post-payment queue (calendar event, then confirmation email) run by a lease-claimed sweep with 6-attempt backoff, an importable `createApp` factory behind an `import.meta.main` entry guard, and a 19-test PayHere notify suite including a process-level boot test and the D-12 failed-then-success claim**

## Performance

- **Duration:** 12 min
- **Started:** 2026-10-18T15:50:14Z
- **Completed:** 2026-10-18T16:02:21Z
- **Tasks:** 2
- **Files modified:** 5 (3 created, 2 modified)

## Accomplishments

- A signed notify now marks a booking `paid` and, in the same transaction, queues one `calendar_event` and one `confirmation_email` job. The 200 is sent before any external call, and a sweep then runs them, creating the event once and sending the confirmation once with the Meet link (PAY-01, D-01, D-02, D-03).
- `server.js` is importable. All state is created in `createApp`, and `node server.js` still opens `DB_PATH`, resumes work a previous process left queued, listens, and kicks the sweep right after a notify. A child-process test proves this against a temporary database with `DEV_FAKE_CALENDAR` and a `jsonTransport` SMTP URL, so nothing leaves the machine (TEST-01, D-10).
- The notify route is covered end to end: bad signature, other merchant, unknown order, wrong amount (exact two-decimal string) and currency, non-success codes, lapsed holds in both the `pending` and `expired` forms, adjacent and one-minute-overlap boundaries, duplicates and replays, and credential-safe failure logging (TEST-02, D-11).
- D-12: the claim now accepts `failed` bookings, so a success callback after a failure callback becomes `paid` or `conflict` instead of being ignored.
- No dependency was added; `booking-api/package.json` is unchanged.

## Task Commits

Each task was committed atomically:

1. **Task 1: Tracer - signed notify to paid booking to persisted job to sweep to event and confirmation** - `fb3e13f` (feat)
2. **Task 2: Notify test matrix (TEST-02, D-11, D-12)** - `c14730b` (test)

**Plan metadata:** the `docs(01-01)` commit that adds this file.

The tracer feedback gate ran after Task 1 (auto mode off, `human_verify_mode` end-of-phase, automated-only verify): all three `<verify>` commands were re-run on the committed state and passed, so expansion continued.

## Files Created/Modified

- `booking-api/jobs.js` - `MAX_ATTEMPTS`, `retryDelay`, `enqueue`, `enqueuePostPayment`, lease-claimed `runSweep`, `startSweep`, `createHandlers`; log markers `POST-PAYMENT STEP FAILED:`, `POST-PAYMENT GAVE UP:`, `ADMIN ALERT FAILED:`, `ADMIN ALERT GAVE UP:`, `SWEEP ERROR:`
- `booking-api/db.js` - `jobs` table and `jobs_due` index via `CREATE TABLE IF NOT EXISTS`; `bookings` untouched
- `booking-api/server.js` - `createApp`, `loadCatalog`, enqueue inside the claim transaction, claim guard widened to `pending, expired, failed`, listen and database open behind the entry guard
- `booking-api/testkit.js` - `CATALOG`, `addBooking`, `makeStubs` (`calls`, `failures`, `noMeetLink`)
- `booking-api/server.test.js` - 19 tests and the helpers `signed`, `start`, `freePort`, `until`

## Decisions Made

- `status(db, id)` in the test file returns the status string and `jobs(db, id)` returns `[{ kind, status }]`, which is the shape plan 01-03 already assumes.
- `createHandlers` throws `catalog entry missing for {pro}/{type}` instead of a bare `TypeError` when a booking's catalog entry was removed; it still fails, retries and gives up like any step, and the message is the only thing logged.
- `runSweep` tracks handler failure with an explicit flag, not the truthiness of the caught value, so a handler that throws a falsy value cannot be mistaken for success.
- `finish` receives `now` from its callers but does not use it yet; plan 01-03 needs it for the incomplete-booking alert, so the call shape is already final.
- The notify handler stays `async` as before; nothing in it awaits any more, but dropping the keyword would change how an unexpected synchronous throw surfaces and the plan did not ask for that.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing Critical] Added a test for the notify claim guard on replayed callbacks**
- **Found during:** Task 2 (mutation check of the planned matrix)
- **Issue:** Removing the status guard from the claim UPDATE left all 15 planned tests green, because `UNIQUE (booking_id, kind)` with `INSERT OR IGNORE` independently stops a double-queue. T-01-03's first mitigation (claim guarded by status and `.changes`) and the D-12 rule that only a replay for a paid or conflict booking claims nothing therefore had no test.
- **Fix:** Added `a replayed success callback for a conflict booking claims nothing (claim guard, D-03)`. It frees the blocking booking after the first claim so that only the guard keeps a replay from flipping `conflict` to `paid`, and asserts the status, unchanged jobs and exactly one `PAID BOOKING CONFLICT` log line. It asserts nothing about conflict jobs, so plan 01-03's conflict work does not break it.
- **Files modified:** booking-api/server.test.js
- **Verification:** with the guard removed in a scratch copy, only this test fails; the real suite is green (19 server tests, 27 in total).
- **Committed in:** c14730b (part of the Task 2 commit)

---

**Total deviations:** 1 auto-fixed (1 missing critical)
**Impact on plan:** Test-only addition that pins a threat-register mitigation. No production code changed beyond the plan, no scope creep.

## Issues Encountered

- **Red evidence for Task 1 was a load failure, not three assertion failures.** The new test file imports `jobs.js` and `createApp`, which did not exist, so the whole file failed to load. To show the import test itself detects the old behaviour, the original `server.js` was imported from a scratch directory: it kept the child alive until the timeout (status null) and created `bookings.db` plus WAL files. Task 2's red run was a clean assertion failure on exactly the two D-12 tests (`'failed' !== 'paid'`).
- **Mutation checks (scratch copies only).** Removing the kick wiring fails the entry-module test at its 8 s window, removing the boot sweep fails it at 15 s; dropping `expired` from the guard, a numeric amount comparison, logging the raw error object, an inclusive overlap comparison, a leaky status route, skipping the enqueue and removing the merchant check each fail exactly the tests the plan names for them.
- **Follow-up for plan 01-03 (not fixed here, outside this plan's must-haves): a process-killing job is never capped.** Give-up is only decided after a caught failure, so a handler that kills the process on every attempt is re-claimed after each 10-minute lease with `attempts` still rising. The lease throttles it to one crash per 10 minutes, but nothing ends it. A guard that gives up at claim time when `job.attempts >= MAX_ATTEMPTS` (reachable only after interrupted claims, since a normal sixth failure already gives up) would close it, and `finish` would let the incomplete-booking alert fire.
- **Real Google Calendar, SMTP and PayHere were not exercised.** Everything runs against stubs or the `DEV_FAKE_CALENDAR` and `jsonTransport` fakes. The `import.meta.main` fallback expression was checked in isolation (true as entry, false when imported or eval'd, true through a symlink), but only Node 26 was available locally, so the fallback itself never runs in the suite.
- Stub scan: no stubs that affect the plan goal. `onWorkQueued = () => {}` is an intentional default and `sendContact: async () => {}` is a test double.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- **Plan 01-02** can change `calendar.js` (deterministic event id, timeouts) and `mailer.js` (`sendConflict`, `sendAdminAlert`, no-link wording) independently. `createHandlers` reads `calendar.createEvent` and `mailer.sendConfirmation` at call time and calls them with `{ calendarId, bookingId, start, end, summary, description }` and `{ to, name, proName, label, startIso, meetLink }`. Until 01-02 lands, `sendConfirmation` still warns and returns when `SMTP_URL` is unset, so the confirmation job would count as done with nothing sent (PATTERNS V6); making retry-tracked sends throw when unconfigured is 01-02's job.
- **Plan 01-03** builds on `enqueuePostPayment` (non-`paid` outcomes queue nothing yet), `finish` (already a `BEGIN IMMEDIATE` transaction that can take a second statement), `testkit.noMeetLink` and `failures`, and the `start(t)`, `notify`, `status`, `jobs` helpers in `server.test.js`. Its conflict tests must not assert an empty job list for conflict bookings, which the tests here already avoid.
- The jobs table is new in production on first boot; existing paid rows are deliberately not backfilled because all data so far is PayHere sandbox.

## Self-Check: PASSED

- FOUND: booking-api/db.js, booking-api/jobs.js, booking-api/server.js, booking-api/testkit.js, booking-api/server.test.js
- FOUND commits: fb3e13f, c14730b (`git log --all --grep=01-01` returns both)
- Plan verification on committed HEAD c14730b: `npm --prefix booking-api test` exit 0 (27 tests, all passing); `npm --prefix booking-api test -- server.test.js` exit 0 (19 tests, all passing); dependency list unchanged (`cors,express,googleapis,nodemailer`)
- All `<acceptance_criteria>` for both tasks re-run and passing

---
*Phase: 01-reliable-payments*
*Completed: 2026-10-18*

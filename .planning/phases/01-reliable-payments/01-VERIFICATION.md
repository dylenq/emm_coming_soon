---
phase: 01-reliable-payments
verified: 2026-10-20T00:00:00Z
status: passed
score: 4/4 must-haves verified
covered_files: [.planning/phases/01-reliable-payments/01-01-PLAN.md, .planning/phases/01-reliable-payments/01-01-SUMMARY.md, .planning/phases/01-reliable-payments/01-02-PLAN.md, .planning/phases/01-reliable-payments/01-02-SUMMARY.md, .planning/phases/01-reliable-payments/01-03-PLAN.md, .planning/phases/01-reliable-payments/01-03-SUMMARY.md, booking-api/calendar.js, booking-api/db.js, booking-api/jobs.js, booking-api/mailer.js, booking-api/server.js, booking-api/testkit.js, js/booking-status.js]
covered_digest: "v2:sha256:7aa837908f023326c6feb7380ed18876d2e23a51872e5994d761dc37a431ca19"
behavior_unverified: 0
overrides_applied: 0
---

# Phase 1: Reliable Payments Verification Report

**Phase Goal:** A client who pays for an online session reliably ends up with a calendar event and confirmation email, and the owner is told when that cannot happen
**Status:** passed
**Re-verification:** Yes, twice. First after later phases (2, 3, 5) edited `booking-api/server.js`, then after the review fixes 218b73d..267d520. Every truth was re-checked against the current code.

## Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Tests import server.js without listening; cover notify valid / bad signature / wrong amount / expired-hold conflict | VERIFIED | `server.js` listens only inside `if (isEntry)`; `createApp` is exported. `npm test` (re-run 2026-10-20): 221 pass, 0 fail, including the named notify tests (server.test.js 216 bad signature, 224 other merchant/unknown order, 235 wrong amount, 258/357/389 conflict, 294 duplicate) (wrong amount, hold lapsed -> conflict, duplicate idempotent, adjacent slot, etc.) |
| 2 | Calendar/email failure after payment is retried to success or limit | VERIFIED | `jobs.js`: persisted jobs table, `retryDelay` backoff, `MAX_ATTEMPTS=6`, lease, `runSweep`, `startSweep` resumes on boot. Notify route enqueues in the same transaction as the status claim, then calls `onWorkQueued` to kick the sweep. Calendar outage test passes (server.test.js:431). Re-check after review fixes: `jobs.js` changed only by `settle()` (see below); backoff, `MAX_ATTEMPTS=6` and lease are intact. |
| 3 | Admin email when paid booking lacks event/email after retries | VERIFIED | `alertIfIncomplete` enqueues a single `admin_alert_incomplete` (UNIQUE booking+kind) when either step is `gave_up` or the event has no Meet link. The handler calls `mailer.sendAdminAlert`. Test "calendar outage ... one admin alert after retries" passes. |
| 4 | Admin email when a booking lands in conflict | VERIFIED | Notify enqueues `conflict_email` and `admin_alert_conflict` on conflict. Tests for late payment and expired/failed -> conflict confirm one client email and one alert. |

## Re-verification After Later Phases

| Change | Still holds? | Evidence |
|--------|--------------|----------|
| Phase 2: `payhereReady` guard and 503 on `POST /api/bookings` | Yes | `server.js:38,91`. When PayHere is configured the guard is a no-op. |
| Phase 2: notify answers 503 when PayHere is unset | Yes | `server.js:136`. This is only reached when no secret exists, so no md5('') acceptance. Test server.test.js:693 covers it. |
| Notify verifies signature when configured | Yes | `server.js:138` still calls `verifyNotify(b, secret)` and checks `merchant_id`, then amount and currency at line 140 (400 on any mismatch). |
| Notify -> paid/conflict claim -> jobs enqueued in the same `BEGIN IMMEDIATE` transaction -> `onWorkQueued` kicks the sweep | Yes | `server.js:149-165`. `enqueuePostPayment` is called inside the claim transaction. |
| Retry and admin-alert path | Yes | `jobs.js` retains `MAX_ATTEMPTS=6`, `admin_alert_incomplete`, `admin_alert_conflict`. jobs.test.js:236-377 and server.test.js:406,431,453 pass. |
| Phase 3: `checkEnv` fail-fast in the entry block | Yes | It runs before `openDb`/`listen` and only inside `if (isEntry)`, so `createApp` remains importable without listening. Test server.test.js:139 passes. |
| Phase 3: dotfiles deny and static allowlist | Yes | Both are mounted after all `/api` routes (`server.js:~178`), so they cannot shadow the notify route. |
| Phase 5: `GET /api/config` | Yes | It reports only `payments` state (`server.js:53`). No impact on the payment path. |

## Re-verification after review fixes (218b73d..267d520)

Re-checked against the current code; `npm test` 221/221 pass.

| Check | Holds? | Evidence |
|-------|--------|----------|
| WR-01: sweep continues after a `finish()` failure, no re-send | Yes | `jobs.js` `settle()` wraps `finish()`, logs `SWEEP FINISH FAILED`, falls back to a bare status UPDATE so a settled job is never re-leased. jobs.test.js:405-428 (finish and alertIfIncomplete throwing): the other job still runs, both end `done`, a later sweep sends nothing again. |
| WR-02: cancelled event behind a 409 -> retry, then alert | Yes | `calendar.js` `existing()` throws on `status === 'cancelled'`, on both the main and fallback 409 paths. The job fails, retries up to 6 times, goes `gave_up`, and `finish` enqueues `admin_alert_incomplete`. calendar.test.js:128,135. |
| WR-03: Meet re-read loop is bounded | Yes | `MEET_POLLS = 3`, `MEET_POLL_MS = 1500`, loop only while no `hangoutLink` and the request is pending. calendar.test.js:144-159 (late link found, stays pending -> stops, no polling when not pending). |
| WR-04: Meet-less fallback rethrows permanent errors, so the alert fires | Yes | The fallback runs only for `isConferenceRejection` (400 with `invalidConferenceType` or a conference message). Transient and every other error rethrow, fail the job, and reach the alert. calendar.test.js:97-125. |
| WR-05: validation and throttle do not break the paid path | Yes | Type and length checks and `bookingLimit` (10 per 10 min per IP) are in `POST /api/bookings` only. `/api/payhere/notify` is untouched. The limiter runs after validation and before any insert. Tests: server.test.js:749 plus the existing booking and notify tests. |
| WR-06: status page | Yes | `js/booking-status.js` handles 404 and `expired`, and retries on other non-OK responses. A paid status still renders. |
| IN-01: freeBusy timeout | Yes | `REQUEST_OPTIONS` passed to `freebusy.query`; the constants moved above their first use. |
| IN-02: `ACTIVE_HOLD` in slot, insert and notify queries | Yes | `server.js:22` defines `(status='paid' OR (status='pending' AND hold_expires >= ?))`. Slot query (:79) binds `proId, now, to, from`, insert clash (:124) binds `proId, now, endIso, startIso`, notify clash (:171) binds `pro, id, end, start, now`. Placeholder order matches in all three, and overlap logic is unchanged. Semantic change: the slot listing now ignores expired pending holds directly, not only via `releaseExpired()`. |

Residual (warning, not a goal failure): if `finish()` fails and the bare-UPDATE fallback is used for a step that gave up, `alertIfIncomplete` is skipped for that settle, so the admin alert for that booking is not queued. It needs a DB error twice in a row and is logged as `SWEEP FINISH FAILED` / `FALLBACK FAILED`. WR-01 through WR-06 are now fixed.

## Requirements Coverage

| Req | Plan | Status |
|-----|------|--------|
| TEST-01 | 01-01 | SATISFIED |
| TEST-02 | 01-01, 01-02 | SATISFIED |
| PAY-01 | 01-01, 01-02, 01-03 | SATISFIED |
| PAY-02 | 01-02, 01-03 | SATISFIED |
| PAY-03 | 01-02, 01-03 | SATISFIED |

All IDs are marked Complete in REQUIREMENTS.md. No orphaned requirements.

## Behavioral Spot-Checks

`cd booking-api && npm test`: 221 tests, 221 pass, 0 fail (originally 73; the growth comes from phases 2-5). The suite is run through the notify route with a fake calendar and mailer, and time is injected into the sweep.

## Review Warnings Weighed (01-REVIEW.md, 6 warnings; all fixed in 218b73d..267d520, assessment below is the pre-fix view)

| ID | Bears on goal? | Assessment |
|----|----------------|------------|
| WR-01 | Yes, partly | `finish()` is outside the handler try/catch, so a throw (SQLITE_BUSY) aborts the sweep. The job is re-run after the 10-minute lease and the confirmation email could be duplicated. It needs a rare DB error and fails safe (nothing is lost, only duplicated). Not a goal failure. Recommended hardening. |
| WR-02 | Yes, edge case | A 409 recovery can accept a `cancelled` event, so the job is "done" with no live event and no alert. This needs a previously deleted event with the same id. It only arises on 409 recovery. Warning, not a blocker. |
| WR-03 | Marginal | A delayed Meet link yields a false "incomplete" alert. Errs toward telling the owner. |
| WR-04 | Marginal | Fallback to a Meet-less event masks config errors. The owner is alerted when there is no link. |
| WR-05, WR-06 | No | Input hardening and status-page UX. Outside this phase goal. |

## Anti-Patterns

No TBD/FIXME/XXX markers found in the covered files (re-grepped after the fixes). No stubs.

## Gaps

None blocking. Nothing from the earlier must-haves has regressed. WR-01 and WR-02 are now fixed (see the re-verification note above).

## Human Verification

None required for this phase. Real Google Calendar and SMTP behavior (including the unverified Meet-fallback assumption in `calendar.js`) is covered by the later live-integration checklist.

_Verifier: Claude (gsd-verifier)_

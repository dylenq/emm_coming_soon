---
phase: 01-reliable-payments
verified: 2026-10-20T00:00:00Z
status: passed
score: 4/4 must-haves verified
covered_files: [.planning/phases/01-reliable-payments/01-01-PLAN.md, .planning/phases/01-reliable-payments/01-01-SUMMARY.md, .planning/phases/01-reliable-payments/01-02-PLAN.md, .planning/phases/01-reliable-payments/01-02-SUMMARY.md, .planning/phases/01-reliable-payments/01-03-PLAN.md, .planning/phases/01-reliable-payments/01-03-SUMMARY.md, booking-api/calendar.js, booking-api/db.js, booking-api/jobs.js, booking-api/mailer.js, booking-api/server.js, booking-api/testkit.js, js/booking-status.js]
covered_digest: "v2:sha256:737b0230a2e85ff9da9598fb73aea45741eda3639d5302363e6b4f530ebad84e"
behavior_unverified: 0
overrides_applied: 0
---

# Phase 1: Reliable Payments Verification Report

**Phase Goal:** A client who pays for an online session reliably ends up with a calendar event and confirmation email, and the owner is told when that cannot happen
**Status:** passed
**Re-verification:** Yes. The earlier report was stale because later phases (2, 3, 5) edited `booking-api/server.js`. Every truth was re-checked against the current code.

## Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Tests import server.js without listening; cover notify valid / bad signature / wrong amount / expired-hold conflict | VERIFIED | `server.js` listens only inside `if (isEntry)`; `createApp` is exported. `npm test` (re-run 2026-10-20): 210 pass, 0 fail, including the named notify tests (server.test.js 216 bad signature, 224 other merchant/unknown order, 235 wrong amount, 258/357/389 conflict, 294 duplicate) (wrong amount, hold lapsed -> conflict, duplicate idempotent, adjacent slot, etc.) |
| 2 | Calendar/email failure after payment is retried to success or limit | VERIFIED | `jobs.js`: persisted jobs table, `retryDelay` backoff, `MAX_ATTEMPTS=6`, lease, `runSweep`, `startSweep` resumes on boot. Notify route enqueues in the same transaction as the status claim, then calls `onWorkQueued` to kick the sweep. Calendar outage test passes (server.test.js:431). Re-check: `jobs.js` untouched since phase 1 commits. |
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

`cd booking-api && npm test`: 210 tests, 210 pass, 0 fail (originally 73; the growth comes from phases 2-5). The suite is run through the notify route with a fake calendar and mailer, and time is injected into the sweep.

## Review Warnings Weighed (01-REVIEW.md, 6 warnings, all still open)

| ID | Bears on goal? | Assessment |
|----|----------------|------------|
| WR-01 | Yes, partly | `finish()` is outside the handler try/catch, so a throw (SQLITE_BUSY) aborts the sweep. The job is re-run after the 10-minute lease and the confirmation email could be duplicated. It needs a rare DB error and fails safe (nothing is lost, only duplicated). Not a goal failure. Recommended hardening. |
| WR-02 | Yes, edge case | A 409 recovery can accept a `cancelled` event, so the job is "done" with no live event and no alert. This needs a previously deleted event with the same id. It only arises on 409 recovery. Warning, not a blocker. |
| WR-03 | Marginal | A delayed Meet link yields a false "incomplete" alert. Errs toward telling the owner. |
| WR-04 | Marginal | Fallback to a Meet-less event masks config errors. The owner is alerted when there is no link. |
| WR-05, WR-06 | No | Input hardening and status-page UX. Outside this phase goal. |

## Anti-Patterns

No TBD/FIXME/XXX markers found in the covered files (re-grepped). No stubs.

## Gaps

None blocking. Nothing from the earlier must-haves has regressed. Advisory (unchanged): address WR-01 and WR-02 before launch, because both can quietly violate "reliably" in rare edge cases. WR-01 means an extra email, and WR-02 means a booking with no live event and no alert.

## Human Verification

None required for this phase. Real Google Calendar and SMTP behavior (including the unverified Meet-fallback assumption in `calendar.js`) is covered by the later live-integration checklist.

_Verifier: Claude (gsd-verifier)_

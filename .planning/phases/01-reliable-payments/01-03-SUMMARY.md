---
phase: 01-reliable-payments
plan: 03
subsystem: payments
tags: [job-queue, retry-backoff, admin-alerts, conflict, node-test]
requires: ["01-01", "01-02"]
provides:
  - "Retry engine proof: schedule, boundaries, idempotency, overlap, lease, restart durability, legacy upgrade, startSweep"
  - "admin_alert_incomplete (one alert once both steps finish and one gave up or the event has no Meet link), conflict_email and admin_alert_conflict jobs"
  - "HTTP-level conflict (pending, expired, failed) and calendar-outage tests through POST /api/payhere/notify"
key-files:
  created: [booking-api/jobs.test.js]
  modified: [booking-api/jobs.js, booking-api/server.test.js]
key-decisions:
  - "A job whose attempts reached MAX_ATTEMPTS through interrupted claims is given up at claim time (poison-job guard)"
  - "The incomplete alert is queued inside the finish transaction and its missing list is computed when the handler runs"
requirements-completed: [PAY-01, PAY-02, PAY-03, TEST-02]
status: complete
actuals:
  tokens: 14000
  tasks: 3
  commits: 4
commits: 4
plan_head_before: 19f561d3508751b8f9c9745c9c78ba910243c1ec
plan_head_after: a41b62dd896d9c2c16eadcfe1ae46923b91b6e2d
completed: 2026-10-18
---

# Phase 01 Plan 03: Retry-engine proof, admin alerts and conflict handling Summary

Retry schedule (0, 1, 6, 16, 31, 61 minutes) proven at its boundaries, plus one admin alert per incomplete booking (given-up step or missing Meet link) and a client email plus admin alert for every conflict.

## Accomplishments

- 12 engine tests in `booking-api/jobs.test.js` cover exact delays, the 1 ms boundary, give-up on the sixth failure, idempotent enqueue, overlapping sweeps, lease after an interrupted call, file-backed restart, legacy database upgrade without backfill, and `startSweep` lifecycle (commit 0bb33bb).
- `alertIfIncomplete` runs inside `finish`'s transaction; handlers `conflict_email`, `admin_alert_conflict`, `admin_alert_incomplete`; `describe()` uses an explicit field list so notes never reach an alert (commit 4ad377a, after RED commit).
- Three notify-route tests: late payment on a lapsed pending booking, on expired and failed bookings, and a calendar outage ending in a link-less confirmation plus one alert (commit a41b62d).
- `npm test`: 73/73 pass; dependency list unchanged.

## Deviations from Plan

**1. [Rule 2 - Missing Critical] Poison-job guard at claim time** (from the 01-01 follow-up). A job whose attempts hit MAX_ATTEMPTS through claims that never reported back was re-run every lease. The sweep now gives it up with a loud log line. Extra test added. Files: booking-api/jobs.js, booking-api/jobs.test.js. Commit 0bb33bb.

**Total deviations:** 1 auto-fixed. Impact: small, within retry-engine scope.

## TDD

Task 2 followed RED (commit "test(01-03): add failing tests...", 9 assertion failures, the "everything succeeds" control passing) then GREEN (4ad377a). No refactor commit.

## Known Stubs

None.

## Issues Encountered

- Without the poison guard the new claim-time test hung the runner (the handler never settles); this was the RED state for that test.
- PAY-02 and PAY-03 are treated as "alert email reaches the mail transport"; delivery beyond SMTP acceptance is not proven (plan's flagged assumption).
- Real Google Calendar, SMTP and PayHere were not exercised; all stubs.

## Next Phase Readiness

Phase 01 plans complete; ready for phase verification.

## Self-Check: PASSED

- Files exist: booking-api/jobs.js, booking-api/jobs.test.js, booking-api/server.test.js
- Commits 0bb33bb, 4ad377a, a41b62d present; `npm --prefix booking-api test` 73/73; dependencies unchanged

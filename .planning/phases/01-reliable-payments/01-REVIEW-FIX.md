---
phase: 01-reliable-payments
fixed_at: 2026-10-20T00:00:00Z
review_path: .planning/phases/01-reliable-payments/01-REVIEW.md
iteration: 1
findings_in_scope: 8
fixed: 8
skipped: 0
status: all_fixed
---

# Phase 1: Code Review Fix Report

**Fixed at:** 2026-10-20
**Source review:** .planning/phases/01-reliable-payments/01-REVIEW.md
**Iteration:** 1

**Summary:**
- Findings in scope: 8
- Fixed: 8
- Skipped: 0

**Verification:** run in the main checkout (no worktree). `cd booking-api && npm test` passes 221/221 (was 210; 11 new tests). Logic-level fixes are marked for human verification.

## Fixed Issues

### WR-01: A throw from `finish()` aborts the whole sweep and causes a duplicate send

**Files modified:** `booking-api/jobs.js`, `booking-api/jobs.test.js`
**Commit:** 218b73d
**Applied fix:** New `settle()` wraps `finish()` per job. On a throw it logs `SWEEP FINISH FAILED` with the job id, then falls back to a bare status UPDATE (no alert decision) so a succeeded job is never left leased and re-run. The sweep continues. Two tests make `finish` (BEGIN IMMEDIATE) and `alertIfIncomplete` throw once and assert no abort, one email, and no re-run after the lease. Status: fixed: requires human verification (the fallback skips the alert decision when `alertIfIncomplete` is what failed; that is logged).
`PRAGMA busy_timeout` was not added.

### WR-02: A 409 recovery can return a cancelled or deleted event as success

**Files modified:** `booking-api/calendar.js`, `booking-api/calendar.test.js`
**Commit:** 16eaaaf
**Applied fix:** The 409 `events.get` recovery now throws when `status === 'cancelled'`, so the job retries and the alert path runs. Covers both the Meet insert and the plain-event fallback. Two calendar tests added. Status: fixed: requires human verification.

### WR-03: A Meet link that Google creates asynchronously is never re-fetched

**Files modified:** `booking-api/calendar.js`, `booking-api/calendar.test.js`
**Commit:** 2871706
**Applied fix:** When no `hangoutLink` is present and `conferenceData.createRequest.status` is pending, the event is re-read up to 3 times, 1.5 s apart (injectable `deps.sleep` for tests). It then returns `meetLink: null` as before. Three stub-only tests. `DEV_FAKE_CALENDAR` is untouched. Status: fixed: requires human verification (the pending-status shape is unverified against the live API; both string and `{ statusCode }` forms are handled).

### WR-04: The Meet-less fallback hides permanent configuration errors

**Files modified:** `booking-api/calendar.js`, `booking-api/calendar.test.js`
**Commit:** e54587c
**Applied fix:** The plain-event fallback now runs only for a 400 whose reason is `invalidConferenceType` or whose message mentions "conference". 401, 403 (non rate-limit), 404 and unrelated 400s are rethrown so the job fails and the admin alert fires. Existing tests were updated and a permanent-error test added. Status: fixed: requires human verification (the exact Google error for an unsupported Meet calendar is not verifiable without live access).

### WR-05: Weak input validation and no throttling on `POST /api/bookings`

**Files modified:** `booking-api/server.js`, `booking-api/server.test.js`
**Commit:** 30e8bca
**Applied fix:** Non-string `pro`, `type`, `start`, `name`, `email`, `phone` and `notes` return 400 `Invalid request`. Fields are trimmed and capped (name 200, email 200, phone 50, notes 2000) with 400 `Some details are too long`. The existing `EMAIL_RE` check is kept. A per-IP `rateLimiter` (default 10 per 10 minutes, injectable through the new `createApp` option `bookingRate`) returns 429 with JSON `{ error }`. Only requests that pass validation count against the limit. The inherited-key part of this finding (`Object.hasOwn`) was already fixed by earlier phases (`entry()` and `Object.hasOwn(pro.sessions, typeId)` in `openSlots`). New tests cover bad types and lengths, 429, and invalid requests not consuming the quota. Status: fixed: requires human verification.

### WR-06: The status page does not handle `expired` or non-OK responses

**Files modified:** `js/booking-status.js`
**Commit:** c6f4dbf
**Applied fix:** A 404 shows "Booking not found" and stops polling. An `expired` status shows a distinct "Booking expired" message (rebook, or contact us if charged) and stops polling. Other non-OK responses are treated as transient and retried within the existing bounded poll, after which the "Still confirming" message appears. The page loads the unminified file (checked `booking-confirmed.html`). No automated test exists for this file; it was syntax-checked with `node --check`.

### IN-01: Inconsistent style and no timeout on `freeBusy`

**Files modified:** `booking-api/calendar.js`, `booking-api/calendar.test.js`
**Commit:** b70e75e
**Applied fix:** `freebusy.query` now gets `REQUEST_OPTIONS`; the timeout constants were hoisted above first use; the missing semicolon was added. An optional `deps.cal` allows a stub test asserting the timeout.

### IN-02: Pending-with-expired-hold check duplicated across queries

**Files modified:** `booking-api/server.js`
**Commit:** 267d520
**Applied fix:** A single `ACTIVE_HOLD` SQL fragment (`paid` or `pending` with an unexpired hold) is now used by the slot query, the insert clash check and the notify clash check. The existing suite passes unchanged.

---

_Fixed: 2026-10-20_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_

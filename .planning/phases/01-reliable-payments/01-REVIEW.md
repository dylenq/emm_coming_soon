---
phase: 01-reliable-payments
reviewed: 2026-10-18T00:00:00Z
depth: standard
files_reviewed: 12
files_reviewed_list:
  - booking-api/.env.example
  - booking-api/calendar.js
  - booking-api/calendar.test.js
  - booking-api/db.js
  - booking-api/jobs.js
  - booking-api/jobs.test.js
  - booking-api/mailer.js
  - booking-api/mailer.test.js
  - booking-api/server.js
  - booking-api/server.test.js
  - booking-api/testkit.js
  - js/booking-status.js
findings:
  critical: 0
  warning: 6
  info: 2
  total: 8
status: issues_found
---

# Phase 1: Code Review Report

**Reviewed:** 2026-10-18
**Depth:** standard
**Files Reviewed:** 12
**Status:** issues_found

## Summary

The job queue, lease, backoff and notify-transaction design is largely sound. The retry arithmetic matches its comment (attempts at 0, 1, 6, 16, 31 and 61 minutes). Enqueue is idempotent through the UNIQUE constraint, and the claim runs in a transaction. I found no blockers. The warnings are about failure handling around the sweep and calendar edge cases, plus input hardening on the booking endpoint. I read the test files for reliability only and found nothing to flag.

## Warnings

### WR-01: A throw from `finish()` aborts the whole sweep and causes a duplicate send

**File:** `booking-api/jobs.js:86-100`
**Issue:** `finish()` runs outside the handler `try/catch`. If it throws (for example SQLITE_BUSY, or a failure in `alertIfIncomplete`), `runSweep` rejects and the remaining due jobs are skipped until the next tick. The job that just succeeded stays leased as `pending` and is re-run after 10 minutes. For `confirmation_email` and the alert jobs that means a duplicate email. The `calendar_event` job is protected by its `event_id` check. `startSweep` only logs the error.
**Fix:** Wrap each `finish` call in `try/catch` that logs and `continue`s, so one bad row cannot starve the others. Consider setting `PRAGMA busy_timeout` in `db.js`.

### WR-02: A 409 recovery can return a cancelled or deleted event as success

**File:** `booking-api/calendar.js:59,67`
**Issue:** Google answers 409 for an event id that was deleted earlier, and `events.get` then returns the event with `status: 'cancelled'`. The code accepts it, stores its `eventId`, and the job is marked done. The booking then has no live calendar event and no alert is raised.
**Fix:** After `existing()`, check `r.data.status === 'cancelled'`. Either call `events.update` or `events.patch` with `status: 'confirmed'`, or throw so the job retries and alerts.

### WR-03: A Meet link that Google creates asynchronously is never re-fetched

**File:** `booking-api/calendar.js:72`
**Issue:** `insert` with `conferenceData.createRequest` can return `conferenceData.createRequest.status = 'pending'` with no `hangoutLink` yet. The code stores `meetLink: null`, the step counts as done, and an "incomplete" admin alert is sent even though the link would exist moments later. The 409 recovery path via `events.get` has the same weakness.
**Fix:** When `hangoutLink` is missing and the create request status is `pending`, do one short re-`get` (or a brief poll) before returning null.

### WR-04: The Meet-less fallback hides permanent configuration errors

**File:** `booking-api/calendar.js:61-70`
**Issue:** Any non-transient error from the first insert (404 calendar not found, 403 forbidden, 400 bad body, 401) falls into the "create a plain event" branch. This is based on an assumption the comment itself calls unverified. For auth and permission errors the second insert fails the same way, so the cost is only a misleading warning plus a doubled call. For a 400 caused by the conference data, the client silently gets a Meet-less event.
**Fix:** Restrict the fallback to the specific reason Google returns for unsupported conference types (for example `invalidConferenceType`). Otherwise rethrow.

### WR-05: Weak input validation and no throttling on `POST /api/bookings`

**File:** `booking-api/server.js:65-88`
**Issue:**
- `name`, `phone` and `notes` are not type-checked. An object or array value reaches `.run()` and throws, so the client gets a 500 instead of a 400.
- Lengths are unbounded (up to the 10kb body limit) and are echoed into alert and calendar text.
- `catalog[proId]` and `pro?.sessions[typeId]` at line 45 accept inherited keys. `pro=constructor` or `pro=__proto__` gives `pro.sessions === undefined`, so `undefined[typeId]` throws, which is a 502 on `/api/slots` and a 500 on bookings.
- There is no rate limit. Any anonymous client can create a pending 10-minute hold on any slot repeatedly and so deny availability. `/api/contact` has a limiter and this endpoint does not.
**Fix:** Require `typeof === 'string'` and length caps for the text fields. Use `Object.hasOwn(catalog, proId)` and `pro.sessions?.[typeId]`. Reuse `rateLimiter` for bookings per IP.

### WR-06: The status page does not handle `expired` or non-OK responses

**File:** `js/booking-status.js:11-21`
**Issue:** `expired` is not handled. Because `releaseExpired` is only lazy, a user whose payment does not arrive sees "Still confirming" for about a minute and is then told to wait for an email, with no path to rebook. A 404 or 500 returns a non-JSON body, so `r.json()` throws into the empty catch. That is handled by retrying, but an unknown id is polled for 60 seconds instead of showing "Booking not found".
**Fix:** Check `r.status === 404` and show the not-found message. Treat `expired` as a distinct message that points to rebooking or contact, since a late success callback can still flip it.

## Info

### IN-01: Inconsistent style and no timeout on `freeBusy`

**File:** `booking-api/calendar.js:16`
**Issue:** `freeBusy` has no semicolon (the project convention prefers semicolons for server code) and does not use `REQUEST_OPTIONS`. A hung freebusy call therefore blocks `/api/slots` and `/api/bookings` for gaxios' default timeout, while only `createEvent` is bounded.
**Fix:** Pass `REQUEST_OPTIONS` as the second argument of `freebusy.query`, and hoist the constants above their first use.

### IN-02: Pending-with-expired-hold check duplicated across queries

**File:** `booking-api/server.js:50,79,124`
**Issue:** The "pending and not expired" logic is written three different ways across the slot, insert and notify queries. The slot query relies on `releaseExpired()` having just run. The other two filter on `hold_expires`. A future change to hold semantics can easily make them disagree.
**Fix:** Extract a shared SQL fragment or helper for "active hold".

---

_Reviewed: 2026-10-18_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_

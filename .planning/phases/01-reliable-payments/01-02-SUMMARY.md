---
phase: 01-reliable-payments
plan: 02
subsystem: payments
tags: [google-calendar, idempotency, nodemailer, smtp-timeouts, alerts]
requires: []
provides:
  - "createEvent idempotent per booking (deterministic event id, 409 via events.get, transient errors rethrown, 60s timeout)"
  - "confirmationMail, conflictMail, adminAlertMail builders and sendConfirmation, sendConflict, sendAdminAlert senders that throw when mail is unconfigured; smtpUrlWithTimeouts"
  - "Confirmation page copy saying the Meet link arrives by email shortly"
affects: [01-03 alerts wiring]
key-files:
  created: [booking-api/calendar.test.js, booking-api/mailer.test.js]
  modified: [booking-api/calendar.js, booking-api/mailer.js, js/booking-status.js, booking-api/.env.example]
key-decisions:
  - "Calendar 403 rate limits are treated as transient so they retry instead of degrading to a link-less event"
  - "SMTP timeouts (30/15/60s) added through the connection URL only where the operator has not set them"
requirements-completed: [PAY-01, PAY-02, PAY-03]
status: complete
actuals:
  tokens: 9000
  tasks: 3
  commits: 3
commits: 3
plan_head_before: 8359019ab374909885de0b064e54c322109b8e64
plan_head_after: 9b7e1b82694a829b26f9c8b04445e1d9439ef43e
completed: 2026-10-18
---

# Phase 1 Plan 2: Idempotent Calendar and Mail Builders Summary

Idempotent Google Calendar event creation (booking UUID as event id, 409 resolved via events.get, transient and 403 rate-limit errors rethrown) plus tested confirmation, conflict and admin-alert emails that throw when SMTP is unconfigured.

## Accomplishments

- createEvent is safe to retry; every Calendar call has a 60s timeout (commit 646d312).
- Mail builders and senders with explicit SMTP timeouts, no client text in subjects, no notes in alerts (commit 2c562c8).
- Paid-page copy and .env.example comments, no new variables (commit 9b7e1b8).

## Verification

`npm test` in booking-api: 48/48 pass (9 calendar, 12 mailer tests). Paid-copy and env-variable-list checks pass; dependency list unchanged (cors, express, googleapis, nodemailer).

## Deviations from Plan

1. [Rule 1 - Bug] Senders initially evaluated `transport()` before building the message, so an unconfigured SMTP_URL threw a TypeError instead of the guard error; fixed by building the message first (commit 2c562c8).
2. Conflict alert wording adjusted to "Please rebook the client" so the lowercase `rebook` assertion matches.

## Known Stubs

None.

## Human check outstanding

Live check not run (needs sandbox Google credentials): call createEvent twice with one bookingId against the nimethri calendar, confirm one event, and record whether Google created a Meet link or rejected it with a 4xx (status unverified).

## Self-Check: PASSED

Files exist, commits 646d312, 2c562c8 and 9b7e1b8 present.

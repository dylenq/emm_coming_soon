---
status: testing
phase: 05-launch
source: [05-VERIFICATION.md]
started: 2026-10-20T10:00:00Z
updated: 2026-10-23T12:00:00Z
---

## Current Test

number: 3
name: Follow docs/LAUNCH.md end to end on the real host
expected: |
  Every step can be followed and its check passes (at launch, after client data and the PayHere live switch).
awaiting: launch day

## Tests

### 1. Deployed sandbox booking through to Meet link and email (LAUNCH-02)
expected: The smoke script passes against the deployment, and a sandbox payment ends with a confirmed event, a video link and a confirmation email.
result: pass
evidence: |
  2026-10-21: `smoke.js https://emm.yeetserver.org --book --send-contact` gave 14 passed, 0 failed.
  First sandbox payment: paid, event and confirmation done, but Google rejected the Meet link because the gmail.com calendar allows no conference types for a service account (admin alert raised).
  Fixed by quick task 261023-wkj (Jitsi links, deployed 2026-10-23).
  Re-test 2026-10-23: paid booking has a meet.jit.si/EMM-... link; calendar_event and confirmation_email done on the first attempt with no admin alert; the Google event is confirmed with the link as location and in the description; the user confirmed the confirmation email.

### 2. In-person redirect and contact form delivery (LAUNCH-02)
expected: Choosing In person opens the practitioner's doc.lk page (needs a docUrl in the catalog). `smoke.js --send-contact` (or the site form) delivers a message to the CONTACT_TO inbox.
result: blocked
blocked_by: client data (no practitioner has a docUrl yet)
evidence: Contact delivery passed on 2026-10-21 (the user received the smoke-test email). The in-person redirect is still untestable on real data.

### 3. Follow docs/LAUNCH.md end to end on the real host (LAUNCH-01)
expected: Every step can be followed and its check passes.
result: [pending]

## Summary

total: 3
passed: 1
issues: 0
pending: 1
skipped: 0
blocked: 1

## Gaps

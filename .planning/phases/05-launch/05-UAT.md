---
status: testing
phase: 05-launch
source: [05-VERIFICATION.md]
started: 2026-10-20T10:00:00Z
updated: 2026-10-20T10:00:00Z
---

## Current Test

number: 1
name: Deployed sandbox booking through to Meet link and email
expected: |
  On the deployed container with PayHere sandbox credentials, `node booking-api/smoke.js <BASE_URL> --book` passes, and a sandbox payment completed in a browser produces a confirmed calendar event with a Meet link and a confirmation email.
awaiting: user response

## Tests

### 1. Deployed sandbox booking through to Meet link and email (LAUNCH-02)
expected: The smoke script passes against the deployment, and a sandbox payment ends with a confirmed event, a Meet link and a confirmation email.
result: [pending]

### 2. In-person redirect and contact form delivery (LAUNCH-02)
expected: Choosing In person opens the practitioner's doc.lk page (needs a docUrl in the catalog). `smoke.js --send-contact` (or the site form) delivers a message to the CONTACT_TO inbox.
result: [pending]

### 3. Follow docs/LAUNCH.md end to end on the real host (LAUNCH-01)
expected: Every step can be followed and its check passes.
result: [pending]

## Summary

total: 3
passed: 0
issues: 0
pending: 3
skipped: 0
blocked: 0

## Gaps

---
status: diagnosed
phase: 02-practitioners-booking-choice
source: [02-VERIFICATION.md]
started: 2026-10-19T03:01:24Z
updated: 2026-10-19T03:57:25Z
---

## Current Test

[testing complete]

## Tests

### 1. Modal layout on desktop and phone widths
expected: Choice step renders cleanly; cards readable; no overflow
result: pass

### 2. Keyboard use of the choice cards (Tab, focus ring, Enter, Space)
expected: Visible focus ring; Enter and Space select a card
result: pass

### 3. Choose Online, continue, then Back
expected: Session/date/slot flow appears; Back returns to the choice step with state reset
result: issue
reported: "it says could not start booking"
severity: major

### 4. Choose In person
expected: doc.lk page opens in a new tab with noopener; modal state sensible
result: blocked
blocked_by: other
reason: "says \"In-person sessions with Nimethri Gunasekara coming soon\" no button to chose in person" (no practitioner in catalog.json has a docUrl yet, so the In person card cannot appear; retest once a doc.lk link is added)

### 5. Practitioner with a single option (nimethri: online only)
expected: Only the Online card is shown, with the "coming soon" note for in-person
result: pass

### 6. Legacy close paths (x, backdrop, Escape) then reopen
expected: Modal reopens on the choice step with focus restored (see WR-03)
result: pass

### 7. Review warnings WR-01, WR-02, WR-03
expected: Owner decides to fix now or accept for launch (02-REVIEW-DISPOSITION.md)
result: pass

## Summary

total: 7
passed: 5
issues: 1
pending: 0
skipped: 0
blocked: 1

## Gaps

- gap_id: G-02-3
  truth: "Choosing Online and continuing shows the session/date/slot flow; Back returns to the choice step with state reset"
  status: failed
  reason: "User reported: it says could not start booking"
  severity: major
  test: 3
  root_cause: "POST /api/bookings throws in checkoutHash (md5(undefined)) because PAYHERE_MERCHANT_SECRET / PAYHERE_MERCHANT_ID are unset. The emm-local preview in .claude/launch.json does not load booking-api/.env (Docker loads it via compose env_file). The throw happens after the pending booking row is inserted, so each failed attempt also leaves a 10-minute hold blocking that slot. The choice step and session/date/slot steps worked (the request reached payment start); Back was not reached."
  artifacts:
    - path: "booking-api/server.js"
      issue: "Builds the PayHere checkout after inserting the pending row and never checks that PayHere config exists; a missing secret becomes a generic 500 plus an orphaned hold"
    - path: "booking-api/payhere.js"
      issue: "checkoutHash passes an undefined secret straight to crypto md5, which throws ERR_INVALID_ARG_TYPE"
    - path: ".claude/launch.json"
      issue: "emm-local runs node server.js without loading booking-api/.env, so local UAT has no PayHere sandbox credentials"
  missing:
    - "Check PAYHERE_MERCHANT_ID and PAYHERE_MERCHANT_SECRET before inserting the booking (or at startup, turning online payment off with a console.warn), and return a clear 503 instead of a generic 500"
    - "Make the local preview load booking-api/.env (e.g. node --env-file-if-exists=.env server.js) so the sandbox payment step can be tested locally"
    - "Server test covering missing PayHere config: no booking row inserted, clear error returned"
  debug_session: ""

---
status: testing
phase: 02-practitioners-booking-choice
source: [02-VERIFICATION.md]
started: 2026-10-19T03:01:24Z
updated: 2026-10-19T03:01:24Z
---

## Current Test

number: 1
name: Modal layout on desktop and phone widths
expected: |
  Choice step renders cleanly; cards readable; no overflow
awaiting: user response

## Tests

### 1. Modal layout on desktop and phone widths
expected: Choice step renders cleanly; cards readable; no overflow
result: [pending]

### 2. Keyboard use of the choice cards (Tab, focus ring, Enter, Space)
expected: Visible focus ring; Enter and Space select a card
result: [pending]

### 3. Choose Online, continue, then Back
expected: Session/date/slot flow appears; Back returns to the choice step with state reset
result: [pending]

### 4. Choose In person
expected: doc.lk page opens in a new tab with noopener; modal state sensible
result: [pending]

### 5. Practitioner with a single option (nimethri: online only)
expected: Only the Online card is shown, with the "coming soon" note for in-person
result: [pending]

### 6. Legacy close paths (x, backdrop, Escape) then reopen
expected: Modal reopens on the choice step with focus restored (see WR-03)
result: [pending]

### 7. Review warnings WR-01, WR-02, WR-03
expected: Owner decides to fix now or accept for launch (02-REVIEW-DISPOSITION.md)
result: [pending]

## Summary

total: 7
passed: 0
issues: 0
pending: 7
skipped: 0
blocked: 0

## Gaps

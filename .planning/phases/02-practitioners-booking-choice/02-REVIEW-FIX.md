---
phase: 02-practitioners-booking-choice
fixed_at: 2026-10-20T00:00:00Z
review_path: .planning/phases/02-practitioners-booking-choice/02-REVIEW.md
iteration: 1
findings_in_scope: 3
fixed: 3
skipped: 0
status: all_fixed
---

# Phase 02: Code Review Fix Report

**Fixed at:** 2026-10-20
**Source review:** .planning/phases/02-practitioners-booking-choice/02-REVIEW.md
**Iteration:** 1

**Summary:**
- Findings in scope: 3
- Fixed: 3
- Skipped: 0

Verification ran in the main checkout (worktree opt-out not needed; edits made directly). `cd booking-api && npm test`: 145/145 pass (142 before plus 3 new).

## Fixed Issues

### WR-01: `/api/payhere/notify` crashes the process when PayHere config is unset

**Files modified:** `booking-api/server.js`, `booking-api/server.test.js`
**Commit:** ed532a3
**Applied fix:** Notify handler returns `res.sendStatus(503)` when `payhereReady` is false and reads `req.body ?? {}`. Added a test per unset-config case (missing secret, missing merchant id, empty secret): notify returns 503, a follow-up request still succeeds, and the booking row and jobs are unchanged.

### WR-02: Empty or missing secret with a set merchant id lets notify signatures be forged

**Files modified:** `booking-api/server.js`, `booking-api/server.test.js`
**Commit:** ed532a3 (same change as WR-01)
**Applied fix:** The same `payhereReady` guard means signatures are never verified against an empty secret. The empty-secret case is covered by the new tests. Logic change: requires human verification of intent (503 vs 400 is acceptable to PayHere, which only needs non-200).

### WR-03: emm-local preview can load real `.env` secrets and live settings

**Files modified:** `.claude/launch.json`
**Commit:** d304844
**Applied fix:** Added inline `PAYHERE_SANDBOX=true SMTP_URL=` before `node`, so they win over `--env-file-if-exists=.env`. Server startup does not read SMTP_URL (mailer reads it lazily), so a blank value cannot throw at boot. Note: with it blank, confirmation mail builders throw `SMTP_URL not configured` and the job retry path runs, rather than skipping with a warning. No real email is sent. CONTACT_TO is still loaded from `.env` but is unusable without SMTP_URL. The JSON file parses.

---

_Fixed: 2026-10-20_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_

---
phase: 02-practitioners-booking-choice
plan: 05
subsystem: api
tags: [express, payhere, node-env-file, gap-closure, uat]
requires:
  - phase: 02-practitioners-booking-choice
    provides: booking choice modal and POST /api/bookings flow (plans 02-01..02-04)
provides:
  - PayHere config guard on POST /api/bookings (503 before any insert)
  - startup warning when PayHere config is missing
  - emm-local preview that loads booking-api/.env
affects: [phase-03-payments, local-uat]
actuals:
  tokens: 1100
  tasks: 3
  commits: 3
plan_head_before: a341a211f78a7c0ea585d5013ca0343b4daac674
plan_head_after: e2277ba4ea833c37e0c2454d1191c4d34dd9f4a8
tech-stack:
  added: []
  patterns: [fail early with 503 before side effects when an integration is unconfigured]
key-files:
  created: [.claude/launch.json]
  modified: [booking-api/server.js, booking-api/server.test.js]
key-decisions:
  - "Missing PayHere config returns 503 'Online payment is not available right now' before the pending row is inserted"
  - "Local preview loads booking-api/.env via node --env-file-if-exists; inline env overrides still win"
duration: UAT-gated (code work about 10 min)
completed: 2026-10-20
status: complete
---

# Phase 02 Plan 05: PayHere config gap closure Summary

**Missing PayHere credentials now give a clear 503 with no orphaned slot hold, and the local preview loads booking-api/.env so the sandbox payment step is reachable.**

## Accomplishments
- RED then GREEN: tests in `booking-api/server.test.js` assert 503, the user-safe error and no booking row when PayHere config is unset or empty. Full suite 142 pass, 0 fail.
- `booking-api/server.js` computes `payhereReady` once, logs a single startup `console.warn`, and returns 503 before `insert()` so `checkoutHash` never receives an undefined secret.
- `.claude/launch.json` emm-local runs `node --env-file-if-exists=.env server.js`; Node does not override variables already set inline, so DEV_FAKE_CALENDAR, STATIC_DIR, SITE_ORIGIN, API_BASE_URL, DB_PATH and PORT still win.

## Task Commits
1. Task 1 RED: 0b62d5d (test)
2. Task 1 GREEN: b0616f2 (fix)
3. Task 2: e2277ba (chore)
4. Task 3: UAT re-run (checkpoint, no code commit)

## UAT test 3 result (G-02-3 closed)
Evidence from the emm-local preview with PayHere unconfigured: Nimethri, Online, mindfulness-60, Mon 2026-10-26 09:00, Continue to payment showed "Online payment is not available right now" instead of "Could not start booking". `GET /api/slots` still listed all 15 slots including 09:00, so no hold was left. Back returned the modal to the Online/in-person choice step. The positive sandbox redirect was not exercised by automated evidence (no sandbox credentials present); the user approved the checkpoint.

## Deviations from Plan
None - plan executed as written.

## Known Stubs
None.

## Threat Flags
None.

## Issues / Follow-ups
- Sandbox redirect to PayHere was approved by the user but not independently exercised; confirm once sandbox credentials are in `booking-api/.env`.
- UAT test 4 (In person) remains blocked pending a doc.lk link in the catalog (outside this plan).

## Self-Check: PASSED
Commits 0b62d5d, b0616f2, e2277ba exist; `.claude/launch.json`, `booking-api/server.js`, `booking-api/server.test.js` present.

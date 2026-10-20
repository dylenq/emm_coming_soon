---
phase: 05-launch
plan: 01
subsystem: infra
tags: [smoke-test, node-test, payhere-sandbox, launch]
requires:
  - phase: 04-content
    provides: catalog API, canonical/sitemap, publicEntry shape
provides:
  - booking-api/smoke.js end-to-end smoke CLI and exported runSmoke()
  - booking-api/smoke.test.js (12 tests)
affects: [05-02 launch checklist]
actuals:
  tokens: 9000
  tasks: 3
  commits: 2
plan_head_before: 7ae727c157301a9dc2504eaaae4e997e0bb78135
plan_head_after: 24d9af8e435b735512e9aa83d3c993b32b329c04
commits: 2
tech-stack:
  added: []
  patterns: [injected log/fetchImpl for testable CLI, one PASS/FAIL line per check]
key-files:
  created: [booking-api/smoke.js, booking-api/smoke.test.js]
  modified: []
key-decisions:
  - "smoke.js POSTs only from one postJson helper reached solely via --book and --send-contact"
  - "--book refuses any checkout action other than the sandbox URL and skips later POSTs"
requirements-completed: [LAUNCH-02]
status: complete
---

# Phase 5 Plan 1: Smoke check Summary

Dependency-free `node booking-api/smoke.js <BASE_URL> [--book] [--send-contact] [--site-url <origin>]` that prints one PASS/FAIL/SKIP line per check, exits non-zero on failure, and never logs secrets.

## Accomplishments
- Read-only default run (GET only): home, professionals, sitemap, canonical tag vs. sitemap/`--site-url` domain, blocked `/.git/config` and `/.planning/ROADMAP.md`, catalog, open slot within 14 Colombo days, doc.lk link validity (SKIP when none).
- `--book`: warns about the 10-minute hold, posts one booking, requires action exactly `https://sandbox.payhere.lk/pay/checkout` plus the checkout field set, never submits the form; logs field names only.
- `--send-contact`: posts a "[SMOKE TEST - please ignore]" message with empty honeypot, requires 200 and `ok: true`, reminds that delivery is a manual inbox check.
- 12 node:test tests cover the above (GET-only recording, non-sandbox refusal with no further requests, 503, secret/hash/email never logged, CLI exit codes 0/1/2). Full suite: 196/196.

## Local proof run (read-only, free port, temp DB, DEV_FAKE_CALENDAR=1)
```
PASS home page
PASS professionals page
PASS sitemap
PASS canonical tag
PASS blocked /.git/config
PASS blocked /.planning/ROADMAP.md
PASS catalog
PASS open slots in 14 days
SKIP doc.lk links
9 passed, 0 failed   (exit 0)
```
doc.lk is SKIP because no practitioner has a docUrl yet (client data, not a script bug).

## Task commits
1. Task 1 (tracer): ae8a944
2. Task 2: 24d9af8
3. Task 3: proof run only, no file changes (no commit)

## Deviations from Plan

**1. [Rule 1 - Bug] Plan's Task 3 verify command leaks the server.** `( cd ... && node server.js & echo $! )` backgrounds the whole subshell, so `$!` is the subshell pid and `trap` did not kill node. Found during Task 3: the server stayed listening on the temp port. Fixed by killing the leaked process manually (verified none left, port 3000 preview untouched). Anyone re-running should use `cd booking-api; node server.js & SP=$!`. No repo files affected.

**Total deviations:** 1 (tooling note). **Impact:** none on deliverables.

## HUMAN_NEEDED
- Run `smoke.js` (with `--book`/`--send-contact`) against the deployed container.
- Complete a PayHere sandbox payment in a browser through to the Meet link and confirmation email. Needs client data, sandbox credentials, Docker and a deployment.

## Known Stubs
None.

## Threat Flags
None.

## Self-Check: PASSED
smoke.js and smoke.test.js exist; commits ae8a944 and 24d9af8 exist; `npm test` 196/196.

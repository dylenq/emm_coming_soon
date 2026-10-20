---
phase: 05-launch
plan: 02
subsystem: docs
tags: [launch, runbook, docs, node-test]
requires:
  - phase: 05-launch
    provides: smoke.js CLI (plan 01)
provides:
  - docs/LAUNCH.md 11-section operator runbook
  - booking-api/launch-doc.test.js (4 tests)
affects: [docs/CLIENT-ACTIONS.md]
actuals:
  tokens: 6000
  tasks: 2
  commits: 2
plan_head_before: a18369db1d788877fb25f9fa32893205e8ef17ea
plan_head_after: 7fce00e48662345b98c6fbff75de4c929b6e4acc
commits: 2
tech-stack:
  added: []
  patterns: [doc regression test reading markdown via import.meta.url]
key-files:
  created: [docs/LAUNCH.md, booking-api/launch-doc.test.js]
  modified: [docs/CLIENT-ACTIONS.md]
key-decisions:
  - "LAUNCH.md links to CLIENT-ACTIONS.md and refers to items by name; env table uses fake values only"
  - "Live switch-over orders PayHere approval, notify URL, live credentials, restart, then read-only smoke (no --book on live)"
requirements-completed: [LAUNCH-01]
status: complete
---

# Phase 5 Plan 2: Launch runbook Summary

Operator runbook `docs/LAUNCH.md` with 11 ordered sections (domain, production env table, host prep, calendar sharing, deploy, smoke test, sandbox-to-live, rollback), guarded by a structure and no-secret test.

## Accomplishments
- Section 9 documents the real smoke CLI: `node booking-api/smoke.js <BASE_URL> [--book] [--send-contact] [--site-url <origin>]`, exit codes 0/1/2.
- Env table covers all REQUIRED_ENV names plus the extras; test fails if one is dropped, if sections move, or if a service-account email, 32-hex secret, private key or personal email appears.
- CLIENT-ACTIONS.md intro now points at LAUNCH.md; items untouched (the two later client items kept).
- Full suite: 200/200.

## Task commits
1. Task 1 (tracer): e5ef5da
2. Task 2: 7fce00e

## Deviations from Plan

**1. [Rule 2 - Correctness] REQUIREMENTS.md LAUNCH-02 reset to pending.** Plan 01 had marked it complete, but the deployed run is human_needed. Set back to pending with note "(pending: deployed sandbox run)". LAUNCH-01 marked complete in the final docs commit.

**Total deviations:** 1. **Impact:** bookkeeping only.

## HUMAN_NEEDED
- Follow LAUNCH.md on the real host, including the deployed sandbox payment through to Meet link and email.

## Known Stubs
None.

## Threat Flags
None.

## Self-Check: PASSED
docs/LAUNCH.md and launch-doc.test.js exist; commits e5ef5da and 7fce00e exist; `npm test` 200/200.

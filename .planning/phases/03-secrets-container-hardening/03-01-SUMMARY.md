---
phase: 03-secrets-container-hardening
plan: 01
subsystem: api
tags: [config, startup-gate, security, node]
requires: []
provides:
  - "checkEnv(env, deps) in booking-api/config.js returning { errors, warnings }"
  - "entry-block config gate in booking-api/server.js (exit 1 in production before openDb/listen)"
affects: [03-02]
tech-stack:
  added: []
  patterns: ["names-only config messages", "pure checker called only from the entry block"]
key-files:
  created: [booking-api/config.js, booking-api/config.test.js]
  modified: [booking-api/server.js, booking-api/server.test.js, booking-api/.env.example, .planning/phases/02-practitioners-booking-choice/02-REVIEW-DISPOSITION.md]
decisions:
  - "checkEnv is never called from createApp, so injected-env tests are unaffected"
  - "Fake calendar truthiness matches calendar.js (Boolean), so '0' is refused in production"
  - "PayHere merchant variables stay outside checkEnv (degrade-only, Phase 2 behaviour)"
status: complete
commits: 5
plan_head_before: 81fdbc3cb668c2a11e5279f33cab98d7d02c9fd1
plan_head_after: f8cc4d26ecb82436e39b0da35402e3a8358180c8
actuals:
  tokens: 9000
  tasks: 3
  commits: 5
requirements-completed: [SEC-02, SEC-03]
completed: 2026-10-20
---

# Phase 3 Plan 01: Production env gate Summary

Production start now exits 1 with one names-only `config error:` line per problem (missing required env, fake calendar on, unreadable key file, malformed origins) before the database is opened or the port bound; outside production the same problems are `config warning:` lines and the server still starts.

## Commits
- 3 test/feat pairs: RED tracer tests, tracer GREEN (0f40471), RED full-rule tests, full checkEnv (a2069c9), and IN-01/.env.example (f8cc4d2).

## Deviations from Plan
None - plan executed as written. The emm-local-shaped dev spawn test (fake calendar, blank SMTP_URL, no NODE_ENV, free port) confirms the preview still starts.

## Notes for later plans
- `.env.example` says NODE_ENV=production is set by the Dockerfile; the Dockerfile does not set it yet (SEC-04 plan must add `ENV NODE_ENV=production`).
- Full suite: 160/160 pass.

## Known Stubs
None.

## Self-Check: PASSED

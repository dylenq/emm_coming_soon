---
phase: 03-secrets-container-hardening
plan: 02
subsystem: infra
tags: [docker, security, static-serving, secrets]
requires:
  - "03-01 checkEnv production gate"
provides:
  - "express.static dotfiles: 'deny'"
  - "non-root allowlisted Dockerfile with NODE_ENV=production"
  - "container.test.js (Docker-free assertions)"
  - "03-SECRET-EXPOSURE.md and docs/CLIENT-ACTIONS.md"
affects: [phase-04, phase-05]
tech-stack:
  added: []
  patterns: ["Dockerfile source assertions in node:test", "explicit COPY allowlist"]
key-files:
  created: [booking-api/container.test.js, docs/CLIENT-ACTIONS.md, .planning/phases/03-secrets-container-hardening/03-SECRET-EXPOSURE.md]
  modified: [booking-api/server.js, Dockerfile, .dockerignore, docker-compose.casaos.yml]
decisions:
  - "sitemap.xml is not copied yet; Phase 4 adds its COPY line (container.test.js fails if a non-glob source is missing)"
  - "Secret exposure documented without the value; no history rewrite; rotation is a client action"
status: complete
commits: 3
plan_head_before: 58fec50421cad284ff70da9c5e3ed05b088bad2d
plan_head_after: 5f2baf236d4554d7ca5f5293f10cfec64a1ddf17
actuals:
  tokens: 6000
  tasks: 3
  commits: 3
requirements-completed: [SEC-01, SEC-04]
completed: 2026-10-20
---

# Phase 3 Plan 02: Container hardening Summary

The image now runs as `node` with `NODE_ENV=production`, copies only an explicit site allowlist, and the static layer refuses dotfile paths; the leaked sandbox secret is documented (commit 9a91c72) with rotation on a client checklist.

## Commits
- f773333: dotfiles deny + container tests (static test; Dockerfile assertions were RED here)
- 774a930: Dockerfile, .dockerignore, compose header notes (GREEN)
- 5f2baf2: exposure record and client actions

## Verification
- Reverting to `dotfiles: 'allow'` made the static test fail (confirmed once, restored to `deny`).
- Full suite: 164/164 pass.

## human_needed
- SEC-01: PayHere sandbox secret rotation ("old value no longer works") cannot be verified by code.
- Docker is not installed here: `docker build`, `id -u` = 1000 and the `/app/public` content check were not run.

## Deviations from Plan
None - plan executed as written. Blanking commit was identified as 3de7667.

## Known Stubs
None.

## Self-Check: PASSED

---
phase: 03-secrets-container-hardening
fixed_at: 2026-10-20T00:00:00Z
review_path: .planning/phases/03-secrets-container-hardening/03-REVIEW.md
iteration: 1
findings_in_scope: 5
fixed: 4
skipped: 1
status: partial
---

# Phase 3: Code Review Fix Report

**Fixed at:** 2026-10-20
**Source review:** .planning/phases/03-secrets-container-hardening/03-REVIEW.md
**Iteration:** 1

**Summary:**
- Findings in scope: 5
- Fixed: 4
- Skipped: 1 (false positive)

**Verification:** `cd booking-api && npm test` ran in the main checkout (not an isolated worktree, because a worktree has no node_modules). Result: 168/168 pass (was 164). Docker is not installed, so no image build was attempted.

## Fixed Issues

### WR-01: Readability check passes for a directory

**Files modified:** `booking-api/config.js`, `booking-api/config.test.js`
**Commit:** d4145de
**Applied fix:** `checkEnv` now calls an injectable `deps.statSync` and requires `isFile()` before the `R_OK` check. A directory or a stat failure is a production error. Existing tests inject a file stub, and a new test covers the directory, regular-file and missing cases.

### WR-02: Production enforcement can be switched off by the env file

**Files modified:** `docker-compose.casaos.yml`, `booking-api/container.test.js`
**Commit:** 2ed7cf0
**Applied fix:** Pinned `NODE_ENV: production` under `environment:`, which takes precedence over `env_file`. `checkEnv` is unchanged (still exact `production` match, so local dev stays dev). Added a test asserting the pin.

### WR-03: DB_PATH not set by the image

**Files modified:** `Dockerfile`, `booking-api/container.test.js`
**Commit:** 5e9e7cd
**Applied fix:** Added `DB_PATH=/data/bookings.db` to the Dockerfile `ENV` line. The server default stays `./bookings.db` for local dev. Added a test asserting the ENV entry.

### WR-04: COPY ships tests, nested env files and keys

**Files modified:** `.dockerignore`, `booking-api/container.test.js`
**Commit:** b1fd5a4
**Applied fix:** Added `**/.env`, `**/.env.*`, `**/*.pem`, `**/google-sa*.json`, `booking-api/*.test.js`, `booking-api/testkit.js`, `**/.DS_Store` and `**/*.md`. Confirmed that every module `server.js` imports and `catalog.json` is still copied. `check-catalog.js` is not imported at runtime and stays in the image. `**/*.key` was not added because it was not in the requested list. The test asserts the new entries and that no runtime file is ignored.

## Skipped Issues

### WR-05: Notify path does not guard missing PayHere merchant variables

**File:** `booking-api/server.js:124`
**Reason:** False positive, per orchestrator. `server.js` already has `if (!payhereReady) return res.sendStatus(503);` at the top of the notify route and reads `req.body ?? {}`. Commit ed532a3 and its tests cover it. No code changed.
**Original issue:** `verifyNotify(b, undefined)` would throw a TypeError in the handler when the merchant secret is unset.

## Notes

- Work was done directly in the main checkout so the test suite could run with the installed node_modules. Only the files listed above were committed. The unrelated dirty files (`.planning/config.json`, `.gsd/`, `.planning/milestone.lock`, `.planning/state.json`) were left untouched.

---

_Fixed: 2026-10-20_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_

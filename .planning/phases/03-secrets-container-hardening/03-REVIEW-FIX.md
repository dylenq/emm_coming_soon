---
phase: 03-secrets-container-hardening
fixed_at: 2026-10-20T00:00:00Z
review_path: .planning/phases/03-secrets-container-hardening/03-REVIEW.md
iteration: 2
findings_in_scope: 3
fixed: 2
skipped: 1
status: partial
---

# Phase 3: Code Review Fix Report (iteration 2, Info findings)

**Summary (Info scope):** in scope 3, fixed 2, skipped 1. Verification ran in the main checkout (no worktree): `cd booking-api && npm test` 206/206 pass. No Docker is installed, so no image build was attempted.

## Fixed Issues

### IN-01: Doubled image layer from `chown -R /app`
**Files modified:** `Dockerfile`, `booking-api/container.test.js`
**Commit:** 3960625
**Applied fix:** Dropped `chown -R node:node /app`. package files are copied without chown and `npm ci` runs as root, so node_modules stays root-owned and readable. Application code and the static allowlist keep `COPY --chown`. Only `/data` is chowned (`mkdir -p /data && chown node:node /data`). Tests now assert the `/data` chown, no recursive chown of `/app`, and that `npm ci` precedes `USER node`.

### IN-02: Dev preview serves the whole repo root
**Files modified:** `booking-api/server.js`, `booking-api/container.test.js`
**Commit:** f72b2ac
**Applied fix:** `staticAllowlist` runs before `express.static` and mirrors the Dockerfile allowlist (root `*.html`, `/css/*`, `/js/*`, `/images/*`, `/favicon.svg`, `/robots.txt`, `/sitemap.xml`, `/`). The path is percent-decoded first, and `..` segments and backslashes get 404. API routes are mounted earlier and are unaffected. A new test with a temp STATIC_DIR fixture (fake files only) checks 200 for the allowed paths and 404 for `/booking-api/google-sa.json`, `/booking-api/server.js`, `/booking-api/bookings.db`, `/docs/LAUNCH.md`, `/_partials/nav.html`, `/site.config.json`, `/Dockerfile`, an encoded variant and an encoded traversal.
**Live check:** the dev preview on :3000 was not running, so the old process could not be probed. The exact emm-local command (STATIC_DIR=..) was started on port 3999 with the new code: `/booking-api/google-sa.json`, `/booking-api/server.js`, `/docs/LAUNCH.md`, `/Dockerfile` and `/site.config.json` gave 404; `/`, `/index.html`, `/css/styles.min.css` and `/robots.txt` gave 200; `/api/config` gave 200. The orchestrator must restart the :3000 preview to pick the change up.

## Skipped Issues

### IN-03: Tests do not cover the directory-key case or the NODE_ENV override
**File:** `booking-api/config.test.js`, `booking-api/container.test.js`
**Reason:** Already covered by the iteration-1 warning fixes. `config.test.js` has "production: a key path that is a directory is an error, a regular file is fine" (WR-01, d4145de); `container.test.js` has the compose `NODE_ENV: production` pin test (WR-02, 2ed7cf0), the DB_PATH test (WR-03) and the extra `.dockerignore` pattern test (WR-04, b1fd5a4). The remaining point (the textual Dockerfile checks cannot see the final image) needs a Docker build and is not unit-testable here.
**Original issue:** Tests missed the directory-key case, the NODE_ENV override and the WR-04 patterns.

## Previously fixed (iteration 1, warnings)

Condensed from the iteration-1 report; commits are unchanged.

**Fixed at:** 2026-10-20
**Source review:** .planning/phases/03-secrets-container-hardening/03-REVIEW.md
**Iteration:** 1

**Summary:**
- Findings in scope: 5
- Fixed: 4
- Skipped: 1 (false positive)

**Verification:** `cd booking-api && npm test` ran in the main checkout (not an isolated worktree, because a worktree has no node_modules). Result: 168/168 pass (was 164). Docker is not installed, so no image build was attempted.

### Fixed issues (iteration 1)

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

### Skipped Issues

### WR-05: Notify path does not guard missing PayHere merchant variables

**File:** `booking-api/server.js:124`
**Reason:** False positive, per orchestrator. `server.js` already has `if (!payhereReady) return res.sendStatus(503);` at the top of the notify route and reads `req.body ?? {}`. Commit ed532a3 and its tests cover it. No code changed.
**Original issue:** `verifyNotify(b, undefined)` would throw a TypeError in the handler when the merchant secret is unset.

### Notes

- Work was done directly in the main checkout so the test suite could run with the installed node_modules. Only the files listed above were committed. The unrelated dirty files (`.planning/config.json`, `.gsd/`, `.planning/milestone.lock`, `.planning/state.json`) were left untouched.

---

_Fixed: 2026-10-20_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 2_

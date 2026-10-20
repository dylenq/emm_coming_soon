---
phase: 03-secrets-container-hardening
reviewed: 2026-10-20T00:00:00Z
depth: standard
files_reviewed: 10
files_reviewed_list:
  - .dockerignore
  - Dockerfile
  - booking-api/.env.example
  - booking-api/config.js
  - booking-api/config.test.js
  - booking-api/container.test.js
  - booking-api/server.js
  - booking-api/server.test.js
  - docker-compose.casaos.yml
  - docs/CLIENT-ACTIONS.md
findings:
  critical: 0
  warning: 5
  info: 3
  total: 8
status: issues_found
---

# Phase 3: Code Review Report

**Reviewed:** 2026-10-20
**Depth:** standard
**Files Reviewed:** 10
**Status:** issues_found

## Summary

The core goals hold up under static review. The allowlisted static COPY ships no secrets: `booking-api/.env`, `google-sa.json` and `*.db*` are in `.dockerignore`, and the web root is only html/css/js/images. The `chown -R /app /data` step makes node_modules and /data usable as uid 1000. `checkEnv` never echoes values. The dev-mode launch (`emm-local`) only warns, and a test covers it. No blocker found. The warnings below are real gaps in the guarantees the phase claims.

## Warnings

### WR-01: Readability check passes for a directory (missing bind-mount source)

**File:** `booking-api/config.js:42-46`
**Issue:** `accessSync(key, R_OK)` succeeds on a directory. If `booking-api/google-sa.json` does not exist on the host when `docker compose up` runs, Docker creates a root-owned *directory* at the mount source. The container then passes the "key readable" check and starts, but every Google Calendar call fails at runtime. That is the silent failure the fail-fast check exists to prevent.
**Fix:** use `statSync` (injectable through `deps`) and require `isFile()` in addition to `R_OK`:
```js
const st = (deps.statSync ?? statSync)(key);
if (!st.isFile()) throw new Error('not a file');
(deps.accessSync ?? accessSync)(key, constants.R_OK);
```
Add a test for the directory case.

### WR-02: Production enforcement can be switched off by the operator's env file

**File:** `booking-api/config.js:20`, `docker-compose.casaos.yml` (`env_file`)
**Issue:** Compose `env_file` values override the image `ENV NODE_ENV=production`. A `NODE_ENV=development`, `NODE_ENV=Production` or `NODE_ENV=prod` line in `booking-api/.env` turns every error into a warning, including the `DEV_FAKE_CALENDAR` refusal, with only warnings in the log. The match is also an exact, case-sensitive string compare.
**Fix:** make the container force the mode (e.g. `environment: NODE_ENV=production` in compose, which takes precedence over env_file). Optionally treat any `NODE_ENV` other than an explicit `development`/`test`/unset as production. At minimum, warn when `NODE_ENV` is set to an unrecognised value.

### WR-03: DB_PATH is not set by the image or required in production, so bookings can land on the ephemeral layer

**File:** `Dockerfile:7`, `booking-api/server.js:190`, `booking-api/config.js:5`
**Issue:** The default is `./bookings.db`, which is `/app/bookings.db` inside the container, not the `/data` volume. `/app` is chowned to node, so it is writable and the server starts. Persistence depends on the operator's `.env` containing `DB_PATH=/data/bookings.db`. If that line is dropped, all paid bookings are lost on container recreate, and nothing warns. The fail-fast check covers many variables but not the one that causes data loss.
**Fix:** add `DB_PATH=/data/bookings.db` to the Dockerfile `ENV` line (the `.env` file can still override it). Alternatively add a production warning when `DB_PATH` is unset.

### WR-04: `COPY booking-api/ ./` ships tests, test kit, `.env.example` and any untracked `.env.*` / key files

**File:** `Dockerfile:11`, `.dockerignore`
**Issue:** The `.dockerignore` list names only `booking-api/.env` and `google-sa.json`. A `booking-api/.env.local`, `.env.production`, `*.pem`, or a differently named service-account key sitting in the directory is copied into `/app`. The `*.test.js`, `testkit.js`, `check-catalog.js` and `.env.example` files are also copied. None of this is web-reachable (the web root is `/app/public`, and dotfiles are denied), but it contradicts the "strict allowlist" claim, and `container.test.js` skips `booking-api/` sources in its check. `*.md` and `.git` entries are also root-anchored in `.dockerignore`, so they do not match in subdirectories (e.g. `booking-api/*.md`, `images/.DS_Store`).
**Fix:** add to `.dockerignore`:
```
**/.env
**/.env.*
!booking-api/.env.example
**/*.pem
**/*.key
**/google-sa*.json
booking-api/*.test.js
booking-api/testkit.js
**/.DS_Store
**/*.md
```
(or replace the directory COPY with explicit runtime files: `server.js config.js db.js ... catalog.json`).

### WR-05: Production allows PayHere merchant variables to be empty, and the notify path does not guard it

**File:** `booking-api/config.js` (deliberate omission), `booking-api/server.js:124`, `booking-api/payhere.js:17`
**Issue:** `config.test.js` asserts that missing `PAYHERE_MERCHANT_ID` and `PAYHERE_MERCHANT_SECRET` are never an error. With the secret undefined, `POST /api/bookings` answers 503, which is fine. But `POST /api/payhere/notify` calls `verifyNotify(b, undefined)`, and `md5(undefined)` throws a TypeError inside the handler (500 instead of a clean 400). With an empty-string secret, the md5sig is trivially computable by anyone. This matters if a pending booking already exists, for example after the secret is blanked on a running deployment.
**Fix:** in the notify route, return 400 early when `!payhereReady`. Consider a production warning (not an error, per the stated design) naming both variables when either is unset.

## Info

### IN-01: Doubled image layer from `chown -R /app` after `npm ci`

**File:** `Dockerfile:18`
**Issue:** `chown -R node:node /app` rewrites every node_modules file into a new layer, doubling its size. A chown of node_modules is only needed because `npm ci` ran as root.
**Fix:** run `npm ci` after `USER node` with a pre-owned workdir (`RUN mkdir /app && chown node:node /app` first), or use `COPY --chown` plus `npm ci` as node; then only `/data` needs the chown.

### IN-02: `emm-local` dev preview serves the whole repo root (`STATIC_DIR=..`)

**File:** `.claude/launch.json` (context), `booking-api/server.js:173`
**Issue:** `dotfiles: 'deny'` blocks `.env` and `.git`, but in dev `/booking-api/google-sa.json` and `/booking-api/*.db` would be served on localhost. `checkEnv` does not warn when `STATIC_DIR` is not a dedicated public directory. This is localhost-only, so it is low risk, and it predates the phase.
**Fix:** point the preview at a staging dir, or add a deny for non-web extensions. Optionally warn from `checkEnv` if `STATIC_DIR` resolves to a parent of `booking-api`.

### IN-03: Tests do not cover the directory-key case or the NODE_ENV override

**File:** `booking-api/config.test.js`, `booking-api/container.test.js`
**Issue:** The "valid production env" tests write an empty key file, so they can never catch WR-01. The Dockerfile tests are textual regex checks (they cannot detect that the final image contains stray files, e.g. WR-04), and the allowlist test skips every `booking-api/` source.
**Fix:** add the cases from WR-01 and WR-02, and assert that `.dockerignore` contains the extra patterns from WR-04.

---

_Reviewed: 2026-10-20_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_

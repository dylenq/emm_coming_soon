---
phase: 05-launch
fixed_at: 2026-10-20T00:00:00Z
review_path: .planning/phases/05-launch/05-REVIEW.md
iteration: 1
findings_in_scope: 4
fixed: 4
skipped: 0
status: all_fixed
---

# Phase 5: Code Review Fix Report

**Fixed at:** 2026-10-20
**Source review:** .planning/phases/05-launch/05-REVIEW.md
**Iteration:** 1

**Summary:**
- Findings in scope: 4
- Fixed: 4
- Skipped: 0

Verification ran in the main checkout (no worktree). `cd booking-api && npm test` passed 205/205. `node booking-api/smoke.js http://localhost:3000` against the dev preview exited 0 (12 passed, 0 failed).

## Fixed Issues

### WR-01: `--book` created a pending booking before refusing a live deployment

**Files modified:** `booking-api/server.js`, `booking-api/server.test.js`, `booking-api/smoke.js`, `booking-api/smoke.test.js`, `docs/LAUNCH.md`
**Commit:** 9f6fb31
**Applied fix:** Added `GET /api/config` returning only `{ payments: 'sandbox'|'live'|'off' }`, derived from `sandbox` and `payhereReady`. With `--book`, smoke.js reads it first and refuses with no POST unless the mode is `sandbox`. The checkout-URL guard stays as a second line of defence. Server tests cover all three modes and assert no credentials leak. Smoke tests cover the live and off refusals (zero POSTs) and the checkout-URL guard, and assert no request goes to payhere.lk. The old "503 on missing credentials" test now stubs a sandbox config and a 503 on the POST. LAUNCH.md section 9 is updated. The dev preview server on :3000 is probably an older process without `/api/config`, so `--book` there would refuse as "unknown". This was not exercised against it. Logic change, so human verification is recommended.

### WR-02: Canonical check used a string prefix match

**Files modified:** `booking-api/smoke.js`, `booking-api/smoke.test.js`
**Commit:** 84e8775
**Applied fix:** It now compares `new URL(href, baseUrl).origin === origin`. A test covers a look-alike host, a different port and a different scheme. Logic change, so human verification is recommended.

### WR-03: `--site-url` swallowed the next flag and was unvalidated

**Files modified:** `booking-api/smoke.js`, `booking-api/smoke.test.js`
**Commit:** 8032736
**Applied fix:** `parseArgs` returns usage (exit 2) when the value is missing, starts with `--`, is not a parseable URL, is not http(s), or is not a plain origin (a path or query is rejected, and a trailing slash is normalised away). Tests cover `parseArgs` and the CLI exit code 2.

### WR-04: Blocked-path checks passed on any non-200

**Files modified:** `booking-api/smoke.js`, `booking-api/smoke.test.js`
**Commit:** 27e8cb5
**Applied fix:** Blocked paths must now answer exactly 403 or 404, so 3xx and 5xx FAIL. Added probes for `/server.js`, `/.env` and `/bookings.db`. In the production image these live in `/app`, outside `STATIC_DIR=/app/public`, and must not be served. In the dev preview (STATIC_DIR is the repo root) they are also 404, because the real files sit under `booking-api/`. No SKIP was needed, and the local run passes. Tests cover 200, 301, 302, 500, 502, 403 and 404 for all five paths.

---

_Fixed: 2026-10-20_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_

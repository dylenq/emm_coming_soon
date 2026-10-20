---
phase: 05-launch
fixed_at: 2026-10-20T00:00:00Z
review_path: .planning/phases/05-launch/05-REVIEW.md
iteration: 2
findings_in_scope: 4
fixed: 4
skipped: 0
status: all_fixed
---

# Phase 5: Code Review Fix Report (iteration 2, Info findings)

**Summary (Info scope):** in scope 4, fixed 4, skipped 0. Verification ran in the main checkout. `cd booking-api && npm test` 210/210 pass; `python3 _partials/sync.py` run twice with no diff.

## Fixed Issues

### IN-01, IN-02, IN-03: LAUNCH.md corrections
**Files modified:** `docs/LAUNCH.md`, `booking-api/launch-doc.test.js`
**Commit:** d9d3de9 (one commit; all three edit the same file)
**Applied fix:**
- IN-01: the PAYHERE_SANDBOX row says only the exact lowercase `false` turns sandbox off; unset, `False`, `FALSE`, `0`, `no` and a trailing space all stay in sandbox.
- IN-02: section 9 now says: exit code 0 and no `FAIL` line; each check prints `PASS`, `SKIP` or `FAIL`; the run ends with `N passed, M failed`; `SKIP` is not a failure and is counted in `N passed`; `WARN` and `NOTE` are informational. smoke.js itself is unchanged.
- IN-03: section 8 gains a backup step (stop the app, copy `bookings.db*` into a timestamped `/data/backups/` folder, copy it off the volume) before the deploy command. Section 11 uses release tags and `git switch -c rollback-<date> <tag>` (or the previous image tag) instead of a detached checkout, then says how to return to the branch. It notes that a migrated schema may not suit older code and gives the restore-from-backup path.
- `launch-doc.test.js` gained three tests for these.

### IN-04: Test quality gaps
**Files modified:** `booking-api/smoke.test.js`
**Commit:** b140764
**Applied fix:** Already covered by the iteration-1 fixes: `parseArgs` bad `--site-url` (8032736), 5xx on blocked paths and the extra probes (27e8cb5), the look-alike canonical host (84e8775), and a payhere.lk check on the checkout-URL refusal test. Added the rest: `assert.ok(calls.every((c) => !c.url.includes('payhere.lk')))` on the passing `--book` run and on the live and off refusals, plus a check that no request left the target server; `parseArgs` cases (no URL, second URL, unknown flag, non-http base, trailing-slash normalisation); and a CLI test that `SKIP doc.lk links` is not a `FAIL` and the last line is `N passed, 0 failed`. The doc secret-shape check was not widened.

## Skipped Issues

None.

## Previously fixed (iteration 1, warnings)

Condensed from the iteration-1 report; commits are unchanged.

**Fixed at:** 2026-10-20
**Source review:** .planning/phases/05-launch/05-REVIEW.md
**Iteration:** 1

**Summary:**
- Findings in scope: 4
- Fixed: 4
- Skipped: 0

Verification ran in the main checkout (no worktree). `cd booking-api && npm test` passed 205/205. `node booking-api/smoke.js http://localhost:3000` against the dev preview exited 0 (12 passed, 0 failed).

### Fixed issues (iteration 1)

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
_Iteration: 2_

---
phase: 05-launch
reviewed: 2026-10-20T00:00:00Z
depth: standard
files_reviewed: 5
files_reviewed_list:
  - booking-api/smoke.js
  - booking-api/smoke.test.js
  - booking-api/launch-doc.test.js
  - docs/LAUNCH.md
  - docs/CLIENT-ACTIONS.md
findings:
  critical: 0
  warning: 4
  info: 4
  total: 8
status: issues_found
---

# Phase 5: Code Review Report

**Reviewed:** 2026-10-20
**Depth:** standard
**Files Reviewed:** 5
**Status:** issues_found

## Summary

smoke.js never submits the PayHere form and has no browser or form-posting code, so it cannot create a live checkout in the PayHere sense. All fetches carry `AbortSignal.timeout(10s)`, which also covers body reads, so a hung server cannot hang the run. Log lines hold only the check name, path, status codes and field names, with no bodies or secrets. LAUNCH.md and CLIENT-ACTIONS.md contain no real secrets, service-account email or personal data. The compose volume name (`emm-website_booking-data`), `NODE_ENV` pinning, `REQUIRED_ENV` list, `DEV_FAKE_CALENDAR` truthiness and the "no sandbox warning" check all match config.js, server.js and docker-compose.casaos.yml.

The weaknesses are the `--book` live-guard ordering, a canonical prefix-match hole, and a few weak or misleading checks and doc statements.

## Warnings

### WR-01: `--book` against a live deployment still creates a real pending booking before it refuses

**File:** `booking-api/smoke.js:112-121`
**Issue:** The sandbox guard runs after `POST /api/bookings`. Against a live-mode server the POST has already inserted a pending row, held a real practitioner slot for 10 minutes, and generated a live-secret checkout hash. The script then reports "refused", which suggests nothing happened. The doc says "refuses any other checkout URL" without saying a booking row is already written. A live-payment form is never submitted, so there is no charge, but there are side effects on production data.
**Fix:** Refuse `--book` up front unless the operator passes an explicit sandbox acknowledgement (for example `--i-know-this-is-sandbox`, or a check that `BASE_URL` is not the configured production domain). At minimum print `WARN` before the POST that a pending row will be created even if the check then refuses, and state it in LAUNCH.md section 9.

### WR-02: Canonical check is a string prefix match, so a look-alike host passes

**File:** `booking-api/smoke.js:73`
**Issue:** `href.startsWith(origin)` accepts `https://emm.yeetserver.org.evil.example/` or `https://emm.yeetserver.org:8443/` for origin `https://emm.yeetserver.org`. It also compares against the sitemap, which is self-referential: if both the sitemap and the canonical carry the same wrong or placeholder domain, the check passes. `--site-url` is the only independent source.
**Fix:** Parse and compare origins: `new URL(href, baseUrl).origin === origin`.

### WR-03: `--site-url` swallows the next flag or a missing value silently

**File:** `booking-api/smoke.js:15`
**Issue:** `smoke.js URL --site-url --book` sets `siteUrl='--book'` and drops `--book` without error. `--site-url` as the last argument sets `siteUrl` to undefined, which silently falls back to the sitemap. `siteUrl` is also not validated (an invalid value yields the misleading "no site domain" error).
**Fix:** Return `{ error: USAGE }` if `argv[i+1]` is missing or starts with `--`, and validate it as an http(s) URL.

### WR-04: "blocked path" checks pass on any non-200, including 5xx, and the image never contains those paths

**File:** `booking-api/smoke.js:75-80`
**Issue:** Only `status === 200` fails. A 500, 502 (proxy down) or a 3xx (`redirect: 'manual'`) is reported as PASS. In addition, the Dockerfile only copies an allowlist into `/app/public`, so `/.git/config` and `/.planning/ROADMAP.md` are always 404 and the check cannot detect a real regression in the container. This gives false assurance.
**Fix:** Require 403 or 404 explicitly, and add probes for paths that do exist in the image but must not be served (for example `/server.js`, `/.env`, `/catalog.json`, `/bookings.db`).

## Info

### IN-01: LAUNCH.md gives an incomplete PAYHERE_SANDBOX rule

**File:** `docs/LAUNCH.md:33`
**Issue:** The note says "Keep `true`; set `false` for live". server.js:28 treats only the exact lowercase string `false` as live. `False`, `0`, `no` or a trailing space stay sandbox, and unset also means sandbox. This is safe-fail, but the operator may think they went live.
**Fix:** Add "only the exact lowercase value `false` enables live; anything else, or unset, is sandbox".

### IN-02: Section 9 and 11 checks say "every line is PASS" but the output ends with a summary line, and `SKIP` lines are printed with the name appended

**File:** `docs/LAUNCH.md:80`, `booking-api/smoke.js:40`
**Issue:** The final `N passed, M failed` line is not PASS or SKIP. The WARN, NOTE and summary lines are also non-PASS lines. The wording is loose. The `SKIP` check counts as `ok` in `results`, so the "N passed" count includes skipped checks.
**Fix:** Reword to "no FAIL lines and exit code 0", and report skipped checks separately in the summary.

### IN-03: Rollback step leaves a detached HEAD and ignores DB schema migrations

**File:** `docs/LAUNCH.md:100`
**Issue:** `git checkout <previous-commit>` detaches HEAD, and a later `git pull` on the host will confuse the operator. If the newer image migrated the SQLite schema (db.js), the older code runs against a migrated database, and the doc claims "bookings survive" without noting this.
**Fix:** Suggest `git switch --detach <previous-commit>` with a note to switch back to the branch afterwards, and add "back up `/data/bookings.db` before deploy".

### IN-04: Test quality gaps

**File:** `booking-api/smoke.test.js:97-103`, `booking-api/launch-doc.test.js:62-67`
**Issue:** There is no test for `parseArgs` edge cases (WR-03), for a 5xx on blocked paths (WR-04), or for the canonical look-alike host (WR-02). The secret-shape test for the doc only covers 32-hex strings and a few free mail domains. The `--book` test asserts that the secret strings are absent from the log lines, which is valid, but it never asserts that the PayHere form is not posted to the checkout URL, such as a call whose URL contains `payhere.lk` (cheap to add).
**Fix:** Add those cases, and assert `calls.every(c => !c.url.includes('payhere.lk'))`.

---

_Reviewed: 2026-10-20_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_

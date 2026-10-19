---
phase: 02-practitioners-booking-choice
reviewed: 2026-10-20T00:00:00Z
depth: standard
files_reviewed: 3
files_reviewed_list:
  - .claude/launch.json
  - booking-api/server.js
  - booking-api/server.test.js
findings:
  critical: 0
  warning: 3
  info: 1
  total: 4
status: issues_found
---

# Phase 02: Code Review Report (incremental, plan 02-05)

**Reviewed:** 2026-10-20
**Depth:** standard
**Files Reviewed:** 3

This incremental review supersedes the earlier phase-02 report for these 3 files only (diff base b3c59c1). The prior report stays in git history at b3c59c1.

## Summary

The diff adds a `payhereReady` guard that returns 503 before any insert in `POST /api/bookings`. It also adds a startup `console.warn`, three tests, and `--env-file-if-exists=.env` in the emm-local preview. The guard itself is correct and sits before the insert. The tests cover missing secret, missing merchant id and empty secret, and they assert that no row is created and the slot stays open.

The guard only covers one of the two routes that read the PayHere config. The change makes "PayHere unconfigured" an officially supported runtime state, but the notify route is not protected against it.

## Warnings

### WR-01: `/api/payhere/notify` crashes the process when PayHere config is unset

**File:** `booking-api/server.js:119-121` (with `booking-api/payhere.js:17-20`)
**Issue:** The new state "PayHere unconfigured, server still starts" leaves `env.PAYHERE_MERCHANT_SECRET` as `undefined`. A POST to `/api/payhere/notify` with any `md5sig` reaches `verifyNotify`, which calls `md5(md5(secret))`. `crypto.createHash().update(undefined)` throws `ERR_INVALID_ARG_TYPE`. The handler is `async` on Express 4, so the throw becomes an unhandled promise rejection and the request hangs. On Node 24 the default `--unhandled-rejections=throw` turns that into a process crash. Any unauthenticated client can then take down the whole site and API (static files included) with one request. Before this plan the unset state was an accident. Now it is documented and warned about, so the route should be hardened with it.
**Fix:** Reuse `payhereReady` at the top of the notify handler, and wrap the handler in `try/catch`.
```js
app.post('/api/payhere/notify', async (req, res) => {
  if (!payhereReady) return res.sendStatus(503);
  const b = req.body ?? {};
  ...
```
Add a test: with `PAYHERE_MERCHANT_SECRET` unset, `POST /api/payhere/notify` with `md5sig=x` returns 503 or 400 and the server stays up.

### WR-02: Empty or missing secret with a set merchant id lets notify signatures be forged

**File:** `booking-api/server.js:28, 121`
**Issue:** `payhereReady` is true only when both values are truthy, so the booking route is safe. The notify route has no such check. If only `PAYHERE_MERCHANT_ID` is set and the secret is `''`, `md5('')` is a known constant. The merchant id is public, because it is posted in the checkout form. An attacker who also knows a booking id could forge a "paid" callback. That requires a UUID that existed before the config broke, so exposure is low but non-zero. The WR-01 guard closes this too.
**Fix:** Same as WR-01. Never verify signatures when `payhereReady` is false.

### WR-03: emm-local preview can load real `.env` secrets and live settings

**File:** `.claude/launch.json:8`
**Issue:** `--env-file-if-exists=.env` loads whatever is in `booking-api/.env`, which per the project notes holds the real `SMTP_URL`, `PAYHERE_*` and `GOOGLE_SERVICE_ACCOUNT_JSON` settings. Inline vars (`DEV_FAKE_CALENDAR`, `DB_PATH` and so on) take precedence, but anything not set inline comes from `.env`. A preview run can therefore send real confirmation emails through the production SMTP account. If `.env` sets `PAYHERE_SANDBOX=false`, the preview would build live-PayHere checkout forms. `SMTP_URL`, `PAYHERE_SANDBOX` and `CONTACT_TO` are not pinned inline.
**Fix:** Pin the safe values inline in the preview command, for example `PAYHERE_SANDBOX=true` and `SMTP_URL=` (blank, which also fits the "optional integrations degrade" convention), or use a separate `.env.local` for previews.

## Info

### IN-01: Test asserts on the warning only by a substring of the message

**File:** `booking-api/server.test.js:662-665`
**Issue:** The test filters warnings on the `PAYHERE_MERCHANT_SECRET` substring and expects exactly one. The "missing merchant id" case only passes because the single warning message names both variables. A future per-variable warning split would break it for an unrelated reason. No test covers the notify route in the unconfigured state (see WR-01).
**Fix:** Match on a stable prefix such as `'online payment is off'`. Add a notify-route case to the loop.

---

_Reviewed: 2026-10-20_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_

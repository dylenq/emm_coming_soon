---
last_mapped_commit: d5d83f6e7be2f53f061c4058db350d75a1ec1c2b
last_mapped_at: 2026-10-18
---
# Testing Patterns

**Analysis Date:** 2026-10-18

## Test Framework

**Runner:**
- Node built-in test runner (`node:test`), Node 26 locally (SQLite via `node:sqlite` requires a recent Node).
- Config: none. `booking-api/package.json` defines `"test": "node --test"`.

**Assertion Library:**
- `node:assert/strict`

**Run Commands:**

```bash
cd booking-api && npm test              # Run all tests (node --test)
cd booking-api && node --test --watch   # Watch mode
cd booking-api && node --test --experimental-test-coverage   # Coverage
```

## Test File Organization

**Location:**
- Co-located in `booking-api/`, next to the module under test.

**Naming:**
- `<module>.test.js`: `booking-api/contact.test.js`, `booking-api/slots.test.js`.

**Structure:**

```
booking-api/
├── slots.js          + slots.test.js   (also covers payhere.js)
├── contact.js        + contact.test.js
├── payhere.js        (tested from slots.test.js)
├── server.js, db.js, calendar.js, mailer.js   (untested)
```

Frontend (`js/*.js`, HTML, CSS) has no tests.

## Test Structure

**Suite Organization:** flat top-level `test()` calls, no `describe` blocks.

```javascript
import test from 'node:test';
import assert from 'node:assert/strict';
import { computeSlots } from './slots.js';

const pro = { hours: { 1: ['09:00', '12:00'] }, bufferMin: 15, minNoticeHours: 0 };
const now = new Date('2026-01-01T00:00:00Z');

test('Monday window yields 30-min stepped 60-min slots', () => {
  const s = computeSlots({ date: '2026-10-05', pro, minutes: 60, busy: [], now });
  assert.equal(s.length, 5);
});
```

**Patterns:**
- Shared fixtures as module-level consts (`ok`, `pro`, `now`).
- One `test()` may bundle several related assertions (`contact.test.js` rejection cases).
- Use `assert.equal`, `assert.deepEqual`, `assert.ok(!x)`.
- No setup/teardown hooks.

## Mocking

**Framework:** None. Code is designed for injection instead of mocks:
- Time passed as a parameter (`now`) to `computeSlots` and `rateLimiter` (`hit('a', 0)`).
- Busy periods passed as data (`busy: [{ start, end }]`) instead of calling Google Calendar.
- Env-based fakes in app code: `DEV_FAKE_CALENDAR` in `booking-api/calendar.js`.

**What to Mock:**
- If needed, use `node:test`'s `mock` for `fetch`/mailer/calendar; prefer keeping logic in pure functions and injecting inputs.

**What NOT to Mock:**
- Pure logic (slot calculation, validation, HMAC/md5 signatures): test directly with real values.

## Fixtures and Factories

**Test Data:** inline object literals; spread to vary (`{ ...ok, email: 'nope' }`). Signatures built in the test with `node:crypto` (see the `md5` helper in `booking-api/slots.test.js`).

**Location:** inline within each test file; no fixtures directory. Timestamps use explicit `+05:30` offsets and fixed dates (`2026-10-05` is a Monday).

## Coverage

**Requirements:** None enforced; no CI test step detected (`Dockerfile`, no `.github/`).

**View Coverage:**

```bash
cd booking-api && node --test --experimental-test-coverage
```

## Test Types

**Unit Tests:** Pure functions only: slot computation, contact validation, rate limiter, PayHere hash/notify verification (about 8 tests, all passing per `AUDIT.md`).

**Integration Tests:** None. Express routes, SQLite transactions, hold expiry, webhook idempotency in `booking-api/server.js` are untested.

**E2E Tests:** Not used. `.vscode/launch.json` only opens `index.html` in Chrome for manual checking.

## Common Patterns

**Async Testing:** Not yet present (all current tests are synchronous). For route tests use `async () => { ... await ... }` with `test()`.

**Error Testing:** Validators return `{ error }` rather than throw, so assert on the return:

```javascript
assert.ok(validateContact({ ...ok, message: '  ' }).error);
assert.ok(validateContact(undefined).error);
```

Tampering checks assert negation: `assert.ok(!verifyNotify({ ...body, payhere_amount: '1.00' }, 'sec'))`.

## Guidance for New Tests

- Put new API-logic tests in `booking-api/<module>.test.js`; extract logic from `server.js` into an exported pure function first so it is testable (server.js calls `app.listen` and opens the DB on import).
- Keep the 30-minute step, buffer and notice edge cases covered when changing `booking-api/slots.js`.
- Cover payment state transitions (`pending` to `paid`/`expired`/`conflict`/`failed`) if routes are refactored.

---

*Testing analysis: 2026-10-18*

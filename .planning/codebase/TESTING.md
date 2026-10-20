---
last_mapped_commit: 72d86767c83a5479a5dadf831ffa5cfa6eb20550
last_mapped_at: 2026-10-20
---
# Testing Patterns

**Analysis Date:** 2026-10-20

## Test Framework

**Runner:**
- Node built-in test runner (`node:test`). Node 26 locally; the Docker image is `node:24-alpine`. `node:sqlite` requires Node >= 22.5.
- Config: none. `booking-api/package.json` defines `"test": "node --test"`. No dev dependencies.

**Assertion Library:**
- `node:assert/strict`

**Run Commands:**

```bash
cd booking-api && npm test                                   # Run all tests (node --test)
cd booking-api && node --test --watch                        # Watch mode
cd booking-api && node --test --experimental-test-coverage   # Coverage
cd booking-api && node --test server.test.js                 # One file
```

Each `*.test.js` file runs in its own process, so module-level state never leaks between files. `python3` must be on PATH (`site.test.js` runs `_partials/sync.py`).

## Test File Organization

**Location:**
- Co-located in `booking-api/`, next to the module under test. No `test/` directory.

**Naming:**
- `<module>.test.js`. Files that are not suites must NOT end in `.test.js`: `booking-api/testkit.js` holds shared fixtures and stubs.

**Suite map (about 206 top-level tests across 16 files):**

```
booking-api/
├── slots.test.js          slots.js + payhere.js hash/notify (pure)
├── contact.test.js        contact.js validation + rate limiter (pure)
├── calendar.test.js       calendar.js, DEV_FAKE_CALENDAR and mocked console.warn
├── mailer.test.js         mailer.js with nodemailer jsonTransport
├── jobs.test.js           retry queue: schedule, idempotency, durability, alerts
├── config.test.js         checkEnv rules (pure, injected statSync/accessSync)
├── practitioners.test.js  missingOnline / publicEntry / catalogReport
├── catalog.test.js        real catalog.json shape and data invariants
├── check-catalog.test.js  renderers + real CLI run (spawnSync)
├── server.test.js         HTTP routes via createApp, plus real-entry startup (spawn/spawnSync)
├── container.test.js      static-serving denylist/allowlist; Dockerfile and .dockerignore text checks
├── booking-ui.test.js     real js/booking.js in a vm with a fake DOM against a real createApp server
├── smoke.test.js          smoke.js runSmoke + async-spawned CLI
├── site.test.js           canonical/og:url, sitemap, robots, sync.py idempotence and all-or-nothing
├── cleanup.test.js        regression: legacy wizard code and placeholder content are gone
└── launch-doc.test.js     docs/LAUNCH.md section order, env table, no secret-shaped strings
```

Frontend behaviour is covered only through `booking-ui.test.js`, `cleanup.test.js` and `site.test.js` (no browser or E2E runner).

## Test Structure

**Suite Organization:** flat top-level `test()` calls, no `describe` blocks. Test names are full sentences stating the behaviour.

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
- Shared fixtures as module-level consts (`PROD`, `ENV`, `BOOKING`, `T0`).
- Cleanup with `t.after(() => ...)` inside the test (removing temp dirs, closing servers, restoring mocks). Do not use global hooks.
- Add an assertion message naming the case when looping: `assert.equal(canon.length, 1, `${p} canonical count`)`.
- Use `assert.equal`, `assert.deepEqual`, `assert.match` / `assert.doesNotMatch`, `assert.ok(!x)`.

## Mocking

**Framework:** `node:test` `mock` (`t.mock.method(console, 'warn', () => {})`, or `mock.method` plus `t.after(() => mock.restoreAll())`). Prefer injection and hand-written stubs over module mocking.

**Patterns:**

Stubs from `booking-api/testkit.js` (`makeStubs()`), built from closure counters only:

```javascript
const stubs = makeStubs();
const { app } = createApp({ db: openDb(':memory:'), catalog: CATALOG, env, calendar: stubs.calendar, mailer: stubs.mailer });
stubs.failures.createEvent = 2;          // next 2 calls throw, then succeed (Infinity = always)
stubs.busy = [{ start: new Date(...), end: new Date(...) }];
assert.equal(stubs.calls.sendConfirmation.length, 1);
```

Dependency injection of filesystem checks (`booking-api/config.test.js`):

```javascript
const FILE = () => ({ isFile: () => true });
const check = (patch = {}, accessSync = () => {}) => checkEnv({ ...PROD, ...patch }, { accessSync, statSync: FILE });
```

Silence expected logs: `const quiet = (t) => t.mock.method(console, 'error', () => {});` (`booking-api/jobs.test.js`); inspect with `spy.mock.calls.map((c) => String(c.arguments[0]))`.

**What to Mock:**
- Google Calendar and SMTP (use `makeStubs()`), `console.warn`/`console.error` when the code under test logs on purpose.
- Mail transport: set `SMTP_URL=smtp://localhost?jsonTransport=true` so nodemailer renders the message and sends nothing.

**What NOT to Mock:**
- Pure logic (slots, validation, MD5 signatures): use real values.
- SQLite: use a real `openDb(':memory:')` (or a temp file for durability tests), never a fake.
- Express: start a real `app.listen(0)` and use `fetch`.

## Fixtures and Factories

**Test Data:** `booking-api/testkit.js` exports:
- `CATALOG` (one practitioner `nimethri`, Monday 09:00-17:00, `priceLKR: 4000`) so tests never depend on `booking-api/catalog.json`.
- `MIXED_CATALOG` (six practitioners: `both`, `online-only`, `in-person-only`, `neither`, `flagged`, `no-sessions`) for the online / in-person choice logic. All values are fake (`example.test`, `doc.lk/fixture/...`).
- `nextWeekday(wd, minDaysAhead = 8)`: next Asia/Colombo date on a weekday. Use it for HTTP-level tests because the server has no injectable clock; a hard-coded date goes stale.
- `addBooking(db, id, opts)`: inserts a `bookings` row (default pending, live hold, start `2026-12-07T04:30:00.000Z`).
- `makeStubs()`: described above.

Vary fixtures by spreading: `{ ...ok, email: 'nope' }`, `{ ...PROD, SITE_ORIGIN: undefined }`. Keep each file's `ENV` constant local to the file. Timestamps use explicit `+05:30` offsets or fixed UTC dates; `2026-10-05` is a Monday. Secrets in fixtures are obvious canaries (`smtp-canary`, `key-canary`) so tests can assert they never appear in output.

## Temp Fixtures and Real Processes

**Temp STATIC_DIR fixtures:** build a throwaway site in `mkdtempSync(join(tmpdir(), 'emm-static-'))`, write only the files needed, pass `env: { STATIC_DIR: dir }`, and remove it in `t.after`:

```javascript
const dir = mkdtempSync(join(tmpdir(), 'emm-static-'));
t.after(() => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, 'index.html'), '<h1>ok</h1>');
```

Use this to prove the static layer never serves dotfiles (`/.git/config`, `/.env`, `/%2egit/config`) and only serves the Dockerfile allowlist even when `STATIC_DIR` is a whole repo checkout (`booking-api/container.test.js`).

**Startup tests spawn the real entry** (`booking-api/server.test.js`): run `node booking-api/server.js` as a child process with an explicit env, a free port, and a temp `cwd` and `DB_PATH`.
- Never spread `process.env` into the child env, so no real SMTP or Google credential leaks in.
- Get a port with a `freePort()` helper (listen on 0, read the port, close).
- Use `spawn` with `stdio: ['ignore', 'ignore', 'pipe']` for long-running servers; poll `/api/catalog` with an `until(fn, ms, note)` helper; collect stderr and assert on `config error:` / `config warning:`.
- Use `spawnSync` for entries that must exit (bad production config exits 1; assert `res.status` and `res.stderr`).
- Kill in `t.after`, but only wait for `exit` when the child is still alive (`child.exitCode === null && child.signalCode === null`).
- Importing `server.js` must not listen or create a DB: test via `spawnSync(process.execPath, ['--input-type=module', '-e', code])` in an empty temp dir and assert the dir stays empty. `status === null` means the module kept the process alive.

**Async spawn for the CLI under test** (`booking-api/smoke.test.js`): when the app under test runs in the test process, use async `spawn`, never `spawnSync`, which would block the app's event loop and deadlock:

```javascript
function cli(args) {
  const child = spawn(process.execPath, [SMOKE, ...args]);
  let out = '';
  child.stdout.on('data', (d) => { out += d; });
  child.stderr.on('data', (d) => { out += d; });
  return new Promise((resolve) => child.on('close', (code) => resolve({ code, out })));
}
```

CLIs that need no live server use `spawnSync` (`booking-api/check-catalog.test.js`); assert exit 0 and that no catalog value is printed.

**Fake DOM against real code** (`booking-api/booking-ui.test.js`): read `js/booking.js` as text, run it in `node:vm` with a minimal DOM and a real `createApp` server on an ephemeral port. Derive the element ids to provide from the script itself (`LOOKED_UP_IDS`) so a renamed id fails the test. Poll with the local `until` helper instead of fixed sleeps.

**Build artifacts under test** (`booking-api/site.test.js`): copy pages, `robots.txt`, `site.config.json` and `_partials/` into a temp dir with `cpSync`, then `spawnSync('python3', [join(tmp, '_partials', 'sync.py')], { cwd: tmp, env: { ...process.env, SITE_URL } })`. Assert:
- idempotence (second run changes no bytes);
- `SITE_URL` override propagates to canonical, `og:url`, sitemap and robots;
- invalid origins are rejected (non-zero exit, no writes);
- all-or-nothing (one page with a broken nav/footer block means no page is written).

## Regression and Doc Tests

Plain-text checks guard things that are easy to break silently:
- `booking-api/cleanup.test.js`: removed symbols (legacy wizard) stay absent from `js/script.js` and `js/script.min.js`; kept functions stay present; scripts still parse.
- `booking-api/launch-doc.test.js`: `docs/LAUNCH.md` has the 11 numbered sections in order, covers every name in `REQUIRED_ENV` (imported from `booking-api/config.js`), and contains no secret-shaped strings.
- `booking-api/container.test.js`: Dockerfile stays allowlisted and non-root; `.dockerignore` keeps secrets out.
- `booking-api/catalog.test.js`: real `booking-api/catalog.json` stays valid with partial data.

When adding a doc or config file that must stay consistent with code, import the constant from code in the test rather than duplicating it.

## Coverage

**Requirements:** None enforced. No CI config exists (no `.github/`); run `npm test` before every commit.

**View Coverage:**

```bash
cd booking-api && node --test --experimental-test-coverage
```

## Test Types

**Unit Tests:** Pure modules: `slots.js`, `payhere.js`, `contact.js`, `config.js`, `practitioners.js`, `check-catalog.js` renderers, `jobs.js` retry schedule.

**Integration Tests:** `booking-api/server.test.js` drives routes over real HTTP with an in-memory SQLite and stubbed calendar and mail: hold creation, slot conflict, PayHere notify (valid, tampered, replayed), hold expiry, post-payment retries, rate limiting. `booking-api/jobs.test.js` covers durability across reopen of a temp DB file.

**E2E Tests:** Not used. `.vscode/launch.json` only opens `index.html` for manual checks. Live PayHere and Google paths are checked manually via `booking-api/smoke.js` and the sandbox checklist in `docs/LAUNCH.md`.

## Common Patterns

**Async Testing:**

```javascript
test('serves the catalog', async (t) => {
  const server = app.listen(0);
  await once(server, 'listening');
  t.after(() => server.close());
  const res = await fetch(`http://127.0.0.1:${server.address().port}/api/catalog`);
  assert.equal(res.status, 200);
});
```

**Error Testing:** Validators return `{ error }` rather than throw, so assert on the return; tampering checks assert negation:

```javascript
assert.ok(validateContact({ ...ok, message: '  ' }).error);
assert.ok(!verifyNotify({ ...body, payhere_amount: '1.00' }, 'sec'));
```

Config checks assert exact counts and that values never leak: one error per missing variable, and no message contains a canary value.

**Time:** pass `now` into pure functions (`runSweep({ db, handlers, now })`, `enqueue(db, id, kind, T0)`); use `nextWeekday()` at the HTTP layer.

## Guidance for New Tests

- Put tests in `booking-api/<module>.test.js` beside the module; put reusable fixtures in `booking-api/testkit.js`.
- Extract logic from `server.js` into an exported function that takes its dependencies as arguments, then test it directly; use `createApp` with stubs for route tests.
- Always use `openDb(':memory:')`, an ephemeral port (`listen(0)`), and temp dirs removed in `t.after`.
- Never read `booking-api/.env` or `booking-api/google-sa.json` from a test; pass explicit env objects.
- Keep slot step, buffer and notice edge cases covered when changing `booking-api/slots.js`; keep payment state transitions (`pending` to `paid`/`expired`/`conflict`/`failed`) covered when changing routes.
- After changing `js/script.js`, regenerate `js/script.min.js` before running `cleanup.test.js`, which checks both.

---

*Testing analysis: 2026-10-20*

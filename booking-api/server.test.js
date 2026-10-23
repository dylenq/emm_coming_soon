import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import net from 'node:net';
import { once } from 'node:events';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inspect } from 'node:util';
import { DatabaseSync } from 'node:sqlite';
import { openDb } from './db.js';
import { createApp, loadCatalog } from './server.js';
import { enqueuePostPayment } from './jobs.js';
import { checkoutHash } from './payhere.js';
import { CATALOG, MIXED_CATALOG, addBooking, makeStubs, nextWeekday } from './testkit.js';

const md5 = (s) => crypto.createHash('md5').update(s).digest('hex').toUpperCase();
const ENV = { PAYHERE_MERCHANT_ID: 'M1', PAYHERE_MERCHANT_SECRET: 'sec', SITE_ORIGIN: 'http://site.test', API_BASE_URL: 'http://api.test' };

// A PayHere notify body for booking b1 (4000.00 LKR, success), signed with the test secret unless md5sig is overridden.
function signed(overrides = {}) {
  const f = { merchant_id: 'M1', order_id: 'b1', payhere_amount: '4000.00', payhere_currency: 'LKR', status_code: '2', ...overrides };
  f.md5sig ??= md5(f.merchant_id + f.order_id + f.payhere_amount + f.payhere_currency + f.status_code + md5('sec'));
  return f;
}

// A fresh app per test: in-memory database, stubbed calendar and mail, listening on an ephemeral port.
// Pass { catalog } to serve a different catalog than CATALOG.
async function start(t, { catalog = CATALOG, env = ENV, bookingRate } = {}) {
  const db = openDb(':memory:');
  const stubs = makeStubs();
  const { app, sweep } = createApp({ db, catalog, env, calendar: stubs.calendar, mailer: stubs.mailer, ...(bookingRate && { bookingRate }) });
  const server = app.listen(0);
  await once(server, 'listening');
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  const notify = (overrides = {}) => fetch(`${base}/api/payhere/notify`, { method: 'POST', body: new URLSearchParams(signed(overrides)) }); // urlencoded, as PayHere sends
  const get = (path) => fetch(base + path);
  const post = (path, body) => fetch(base + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { db, sweep, stubs, notify, get, post };
}

// node:sqlite rows have a null prototype, so copy them into plain objects before deepEqual.
const status = (db, id) => db.prepare('SELECT status FROM bookings WHERE id=?').get(id)?.status;
const jobs = (db, id) => db.prepare('SELECT kind, status FROM jobs WHERE booking_id=? ORDER BY id').all(id).map((r) => ({ ...r }));
const jobCount = (db) => db.prepare('SELECT COUNT(*) AS n FROM jobs').get().n;
const PENDING_PAIR = [{ kind: 'calendar_event', status: 'pending' }, { kind: 'confirmation_email', status: 'pending' }];

// Default slot is 04:30-05:30Z; OVERLAP shares 30 minutes with it. Each test builds its own app and database.
const SLOT = { start: '2026-12-07T04:30:00.000Z', end: '2026-12-07T05:30:00.000Z' };
const OVERLAP = { start: '2026-12-07T05:00:00.000Z', end: '2026-12-07T06:00:00.000Z' };
const lapsed = () => Date.now() - 1000;
// True when some console.error call logged text containing `text` as its first argument.
const logged = (spy, text) => spy.mock.calls.some((c) => String(c.arguments[0]).includes(text));

// Resolves with a port that was free a moment ago (bind to 0, read it, release it).
function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

// Polls fn (sync or async) every 50 ms until it is truthy; throws once ms have passed, with note() in the message.
async function until(fn, ms, note = () => '') {
  const deadline = Date.now() + ms;
  for (;;) {
    if (await fn()) return;
    if (Date.now() >= deadline) throw new Error(`condition not met within ${ms} ms: ${note()}`);
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

// Helpers for the slot, booking and gate tests (TEST-03). Dates are computed, never hard-coded: the HTTP layer has no
// clock, so a fixed date silently returns no slots once it is in the past. MONDAY is fixed once per run so one test
// cannot straddle midnight and see two different Mondays.
const MONDAY = nextWeekday(1);
const monday = () => MONDAY;
const iso = (date, hhmm) => new Date(`${date}T${hhmm}:00+05:30`).toISOString();
const GOOD = { name: 'Ana Perera', email: 'ana@x.lk', phone: '0771234567' };
const book = (post, over = {}) => post('/api/bookings', { pro: 'nimethri', type: 'mindfulness-60', start: iso(monday(), '09:00'), ...GOOD, ...over });
const bookingCount = (db) => db.prepare('SELECT COUNT(*) AS n FROM bookings').get().n;
const GATED = 'Online booking is not available for this practitioner';
// The session id to ask for: the practitioner's first one, or a plausible one when it has none.
const firstType = (pro) => Object.keys(pro.sessions)[0] ?? 'mindfulness-60';

test('importing server.js neither listens nor opens a database', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'emm-import-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const href = new URL('./server.js', import.meta.url).href;
  const code = `await import(${JSON.stringify(href)}); console.log('imported');`;
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', code], {
    cwd, timeout: 10000, encoding: 'utf8', env: { ...process.env, PORT: '0' },
  });
  // A module that listens keeps the child alive until the timeout kills it, which makes status null.
  assert.equal(result.status, 0, `child exited with ${result.status} (${result.signal}): ${result.stderr}`);
  assert.ok(result.stdout.includes('imported'));
  assert.deepEqual(readdirSync(cwd), []); // no bookings.db was created in the working directory
});

test('valid payment -> paid, then one sweep creates one event and one confirmation', async (t) => {
  const { db, sweep, stubs, notify } = await start(t);
  addBooking(db, 'b1');
  assert.equal((await notify()).status, 200);
  assert.equal(status(db, 'b1'), 'paid');
  // the work is queued before any external call
  assert.deepEqual(jobs(db, 'b1'), [
    { kind: 'calendar_event', status: 'pending' },
    { kind: 'confirmation_email', status: 'pending' },
  ]);
  assert.equal(stubs.calls.createEvent.length, 0);
  assert.equal(stubs.calls.sendConfirmation.length, 0);

  await sweep();
  assert.equal(stubs.calls.createEvent.length, 1);
  assert.equal(stubs.calls.createEvent[0].calendarId, 'cal@example.test');
  assert.equal(stubs.calls.createEvent[0].bookingId, 'b1');
  assert.equal(stubs.calls.sendConfirmation.length, 1);
  assert.equal(stubs.calls.sendConfirmation[0].to, 'ana@x.lk');
  assert.equal(stubs.calls.sendConfirmation[0].meetLink, 'https://meet.example/b1');
  assert.deepEqual(jobs(db, 'b1'), [
    { kind: 'calendar_event', status: 'done' },
    { kind: 'confirmation_email', status: 'done' },
  ]);
  const row = { ...db.prepare('SELECT event_id, meet_link FROM bookings WHERE id=?').get('b1') };
  assert.deepEqual(row, { event_id: 'ev-b1', meet_link: 'https://meet.example/b1' });
});

test('entry module: node server.js opens DB_PATH, resumes queued work on boot, listens, and a notify kicks the sweep', async (t) => {
  // Fixtures come from the real catalog so this test survives the Phase 2 catalog edits.
  const real = loadCatalog();
  const proId = Object.keys(real)[0];
  const typeId = Object.keys(real[proId].sessions)[0];
  const price = real[proId].sessions[typeId].priceLKR;

  const dir = mkdtempSync(join(tmpdir(), 'emm-entry-'));
  const dbPath = join(dir, 'boot.db');
  // Leave due work behind exactly as a previous process would, plus a pending booking for the notify.
  const seed = openDb(dbPath);
  addBooking(seed, 'boot1', { status: 'paid', pro: proId, type: typeId, amount: price });
  enqueuePostPayment(seed, 'boot1', 'paid');
  addBooking(seed, 'kick1', { pro: proId, type: typeId, amount: price, start: '2026-12-14T04:30:00.000Z' }); // its own slot, else paid boot1 makes it conflict
  seed.close();

  const port = await freePort();
  // Explicit env, never a spread of process.env, so no real SMTP or Google credential can leak in.
  const child = spawn(process.execPath, [fileURLToPath(new URL('./server.js', import.meta.url))], {
    cwd: dir,
    stdio: ['ignore', 'ignore', 'pipe'],
    env: {
      DB_PATH: dbPath, PORT: String(port), DEV_FAKE_CALENDAR: '1',
      SMTP_URL: 'smtp://localhost?jsonTransport=true', // nodemailer renders the message and sends nothing
      MAIL_FROM: 'EMM <test@example.test>', CONTACT_TO: 'owner@example.test',
      PAYHERE_MERCHANT_ID: 'M1', PAYHERE_MERCHANT_SECRET: 'sec',
      SITE_ORIGIN: 'http://site.test', API_BASE_URL: 'http://api.test',
    },
  });
  let stderr = '';
  child.stderr.on('data', (chunk) => { stderr += chunk; });
  t.after(async () => {
    // An already exited child never emits 'exit' again, so only wait for a live one.
    if (child.exitCode === null && child.signalCode === null) {
      const exited = once(child, 'exit');
      child.kill();
      await exited;
    }
    rmSync(dir, { recursive: true, force: true });
  });

  const base = `http://127.0.0.1:${port}`;
  // true only for exactly two jobs, both done; errors (a transient lock) just mean "retry"
  const done = (id) => {
    let handle;
    try {
      handle = new DatabaseSync(dbPath);
      const rows = handle.prepare('SELECT status FROM jobs WHERE booking_id=?').all(id);
      return rows.length === 2 && rows.every((r) => r.status === 'done');
    } catch {
      return false;
    } finally {
      handle?.close();
    }
  };
  const listening = async () => {
    try { return (await fetch(base + '/api/catalog')).ok; } catch { return false; }
  };

  await until(listening, 15000, () => stderr);
  await until(() => done('boot1'), 15000, () => stderr); // the boot sweep resumed the seeded work (D-01)
  const boot = await (await fetch(base + '/api/bookings/boot1')).json();
  assert.match(boot.meetLink, /^https:\/\/meet\.jit\.si\/EMM-[A-Z2-7]{20}$/);

  const res = await fetch(base + '/api/payhere/notify', {
    method: 'POST',
    body: new URLSearchParams(signed({ order_id: 'kick1', payhere_amount: price.toFixed(2) })),
  });
  assert.equal(res.status, 200);
  // Shorter than the 30 s sweep interval, so only the kick wired through onWorkQueued can satisfy it.
  await until(() => done('kick1'), 8000, () => stderr);
  const kicked = await (await fetch(base + '/api/bookings/kick1')).json();
  assert.equal(kicked.status, 'paid');
});

// ---- PayHere notify matrix (TEST-02, D-11, D-12) ----

test('bad signature -> 400, booking untouched, nothing queued', async (t) => {
  const { db, notify } = await start(t);
  addBooking(db, 'b2');
  assert.equal((await notify({ order_id: 'b2', md5sig: 'DEADBEEF' })).status, 400);
  assert.equal(status(db, 'b2'), 'pending');
  assert.deepEqual(jobs(db, 'b2'), []);
});

test('validly signed notify for another merchant or an unknown order -> 400', async (t) => {
  const { db, notify } = await start(t);
  addBooking(db, 'b1');
  // signed() signs with the overridden values, so only the merchant check and the booking lookup can reject these
  assert.equal((await notify({ merchant_id: 'M2' })).status, 400);
  assert.equal((await notify({ order_id: 'nope' })).status, 400);
  assert.equal(status(db, 'b1'), 'pending');
  assert.deepEqual(jobs(db, 'b1'), []);
  assert.equal(jobCount(db), 0);
});

test('wrong amount or currency (validly signed) -> 400', async (t) => {
  const { db, notify } = await start(t);
  addBooking(db, 'b1');
  // Precision contract: payhere_amount must equal Number(amount).toFixed(2) as an exact string.
  const wrong = [{ payhere_amount: '1.00' }, { payhere_amount: '3999.99' }, { payhere_amount: '4000.0' }, { payhere_currency: 'USD' }];
  for (const overrides of wrong) {
    const label = JSON.stringify(overrides);
    assert.equal((await notify(overrides)).status, 400, label);
    assert.equal(status(db, 'b1'), 'pending', label);
    assert.deepEqual(jobs(db, 'b1'), [], label);
  }
});

test('status_code 0 keeps the booking pending and -2 marks it failed, nothing queued', async (t) => {
  const { db, notify } = await start(t);
  addBooking(db, 'b1');
  assert.equal((await notify({ status_code: '0' })).status, 200);
  assert.equal(status(db, 'b1'), 'pending');
  assert.equal((await notify({ status_code: '-2' })).status, 200);
  assert.equal(status(db, 'b1'), 'failed');
  assert.deepEqual(jobs(db, 'b1'), []);
});

test('hold lapsed and slot taken by a paid booking -> conflict', async (t) => {
  const { db, notify, get } = await start(t);
  const spy = t.mock.method(console, 'error', () => {});
  addBooking(db, 'taken', { status: 'paid', ...SLOT });
  addBooking(db, 'late', { holdExpires: lapsed(), ...OVERLAP }); // 30 minutes of overlap
  assert.equal((await notify({ order_id: 'late' })).status, 200);
  assert.equal(status(db, 'late'), 'conflict');
  assert.ok(logged(spy, 'PAID BOOKING CONFLICT: late'));
  assert.equal((await (await get('/api/bookings/late')).json()).status, 'conflict');
});

test('hold lapsed but slot still free -> paid', async (t) => {
  const { db, notify } = await start(t);
  addBooking(db, 'b1', { holdExpires: lapsed() });
  assert.equal((await notify()).status, 200);
  assert.equal(status(db, 'b1'), 'paid');
  assert.deepEqual(jobs(db, 'b1'), PENDING_PAIR);
});

test('adjacent slot: a paid booking ending exactly when this one starts does not conflict', async (t) => {
  const { db, notify } = await start(t);
  addBooking(db, 'taken', { status: 'paid', ...SLOT });
  addBooking(db, 'next', { holdExpires: lapsed(), start: '2026-12-07T05:30:00.000Z', end: '2026-12-07T06:30:00.000Z' });
  assert.equal((await notify({ order_id: 'next' })).status, 200);
  assert.equal(status(db, 'next'), 'paid');
});

test('one minute of overlap -> conflict', async (t) => {
  const { db, notify } = await start(t);
  t.mock.method(console, 'error', () => {});
  addBooking(db, 'taken', { status: 'paid', ...SLOT });
  addBooking(db, 'late', { holdExpires: lapsed(), start: '2026-12-07T05:29:00.000Z', end: '2026-12-07T06:29:00.000Z' });
  assert.equal((await notify({ order_id: 'late' })).status, 200);
  assert.equal(status(db, 'late'), 'conflict');
});

test('duplicate notify is idempotent', async (t) => {
  const { db, sweep, stubs, notify } = await start(t);
  addBooking(db, 'b1');
  assert.equal((await notify()).status, 200);
  assert.equal((await notify()).status, 200);
  assert.equal(status(db, 'b1'), 'paid');
  assert.deepEqual(jobs(db, 'b1'), PENDING_PAIR); // exactly the two original rows
  await sweep();
  assert.equal((await notify()).status, 200);
  await sweep();
  assert.equal(stubs.calls.createEvent.length, 1);
  assert.equal(stubs.calls.sendConfirmation.length, 1);
  assert.equal(jobCount(db), 2);
});

test('a replayed success callback for a conflict booking claims nothing (claim guard, D-03)', async (t) => {
  const { db, notify } = await start(t);
  const spy = t.mock.method(console, 'error', () => {});
  addBooking(db, 'taken', { status: 'paid', ...SLOT });
  addBooking(db, 'late', { holdExpires: lapsed(), ...OVERLAP });
  assert.equal((await notify({ order_id: 'late' })).status, 200);
  assert.equal(status(db, 'late'), 'conflict');
  const queued = jobs(db, 'late');
  // Even once the blocking booking is gone, a replay must not re-decide the outcome: only the status guard
  // on the claim stops it (the unique job key alone would still hide a double-queue).
  db.prepare(`UPDATE bookings SET status='failed' WHERE id='taken'`).run();
  assert.equal((await notify({ order_id: 'late' })).status, 200);
  assert.equal(status(db, 'late'), 'conflict');
  assert.deepEqual(jobs(db, 'late'), queued);
  assert.equal(spy.mock.calls.filter((c) => String(c.arguments[0]).includes('PAID BOOKING CONFLICT: late')).length, 1);
});

test('booking status endpoint exposes only status, start and meetLink', async (t) => {
  const { db, sweep, notify, get } = await start(t);
  addBooking(db, 'b1');
  assert.equal((await notify()).status, 200);
  await sweep();
  const res = await get('/api/bookings/b1');
  assert.equal(res.status, 200);
  // job internals, attempt counts and error text must never leak through this public route
  assert.deepEqual(Object.keys(await res.json()).sort(), ['meetLink', 'start', 'status']);
  assert.equal((await get('/api/bookings/unknown')).status, 404);
});

test('a failing calendar call is logged by message only and never leaks request credentials', async (t) => {
  const { db, sweep, stubs, notify } = await start(t);
  // googleapis and gaxios errors carry request config that can include credentials (T-01-04)
  stubs.calendar.createEvent = async () => {
    throw Object.assign(new Error('calendar down'), { config: { headers: { Authorization: 'Bearer SECRET-TOKEN-123' } } });
  };
  const spy = t.mock.method(console, 'error', () => {});
  addBooking(db, 'b1');
  assert.equal((await notify()).status, 200);
  await sweep();
  const text = spy.mock.calls.map((c) => c.arguments.map((a) => inspect(a, { depth: 6 })).join(' ')).join('\n');
  assert.ok(text.includes('POST-PAYMENT STEP FAILED: calendar_event booking b1'), text);
  assert.ok(text.includes('calendar down'), text);
  assert.ok(!text.includes('SECRET-TOKEN-123'), 'a credential reached the logs');
  const job = { ...db.prepare(`SELECT attempts, status, last_error FROM jobs WHERE booking_id='b1' AND kind='calendar_event'`).get() };
  assert.deepEqual(job, { attempts: 1, status: 'pending', last_error: 'calendar down' });
  assert.equal(stubs.calls.sendConfirmation.length, 0); // the confirmation waits for the event step
});

test('expired status (as written by the slot sweep) and slot taken -> conflict', async (t) => {
  const { db, notify } = await start(t);
  const spy = t.mock.method(console, 'error', () => {});
  addBooking(db, 'taken', { status: 'paid', ...SLOT });
  addBooking(db, 'late', { status: 'expired', holdExpires: lapsed(), ...OVERLAP });
  assert.equal((await notify({ order_id: 'late' })).status, 200);
  assert.equal(status(db, 'late'), 'conflict');
  assert.ok(logged(spy, 'PAID BOOKING CONFLICT: late'));
});

test('expired status and slot still free -> paid', async (t) => {
  const { db, notify } = await start(t);
  addBooking(db, 'b1', { status: 'expired', holdExpires: lapsed() });
  assert.equal((await notify()).status, 200);
  assert.equal(status(db, 'b1'), 'paid');
  assert.deepEqual(jobs(db, 'b1'), PENDING_PAIR);
});

test('success after a failure callback, slot free -> paid with the normal work (D-12)', async (t) => {
  const { db, sweep, stubs, notify } = await start(t);
  addBooking(db, 'b1');
  assert.equal((await notify({ status_code: '-2' })).status, 200);
  assert.equal(status(db, 'b1'), 'failed');
  assert.deepEqual(jobs(db, 'b1'), []);
  assert.equal((await notify()).status, 200);
  assert.equal(status(db, 'b1'), 'paid');
  assert.deepEqual(jobs(db, 'b1'), PENDING_PAIR);
  await sweep();
  assert.equal(stubs.calls.createEvent.length, 1);
  assert.equal(stubs.calls.sendConfirmation.length, 1);
});

test('success after a failure callback, slot taken -> conflict, never ignored (D-12)', async (t) => {
  const { db, notify, get } = await start(t);
  const spy = t.mock.method(console, 'error', () => {});
  addBooking(db, 'taken', { status: 'paid', ...SLOT });
  addBooking(db, 'late', { ...OVERLAP }); // live hold
  assert.equal((await notify({ order_id: 'late', status_code: '-2' })).status, 200);
  assert.equal(status(db, 'late'), 'failed');
  assert.equal((await notify({ order_id: 'late' })).status, 200);
  assert.equal(status(db, 'late'), 'conflict');
  assert.ok(logged(spy, 'PAID BOOKING CONFLICT: late'));
  assert.equal((await (await get('/api/bookings/late')).json()).status, 'conflict');
});

// ---- Conflict and outage paths through the real notify route (plan 01-03) ----

const CONFLICT_PAIR = [{ kind: 'conflict_email', status: 'pending' }, { kind: 'admin_alert_conflict', status: 'pending' }];

test('late payment through the notify route -> conflict -> sweep sends the client email and the admin alert once', async (t) => {
  const { db, sweep, stubs, notify } = await start(t);
  const spy = t.mock.method(console, 'error', () => {});
  addBooking(db, 'taken', { status: 'paid', ...SLOT });
  addBooking(db, 'late', { holdExpires: lapsed(), ...OVERLAP });
  assert.equal((await notify({ order_id: 'late' })).status, 200);
  assert.equal(status(db, 'late'), 'conflict');
  assert.deepEqual(jobs(db, 'late'), CONFLICT_PAIR);
  assert.equal(stubs.calls.sendConflict.length + stubs.calls.sendAdminAlert.length, 0);
  assert.ok(logged(spy, 'PAID BOOKING CONFLICT: late'));
  await sweep();
  assert.equal(stubs.calls.sendConflict.length, 1);
  assert.equal(stubs.calls.sendConflict[0].to, 'ana@x.lk');
  assert.equal(stubs.calls.sendAdminAlert.length, 1);
  assert.equal(stubs.calls.sendAdminAlert[0].reason, 'conflict');
  assert.equal(stubs.calls.sendAdminAlert[0].booking.id, 'late');
  assert.equal(stubs.calls.createEvent.length, 0);
  assert.equal(stubs.calls.sendConfirmation.length, 0);
  assert.deepEqual(jobs(db, 'late'), [{ kind: 'conflict_email', status: 'done' }, { kind: 'admin_alert_conflict', status: 'done' }]);
  assert.equal((await notify({ order_id: 'late' })).status, 200);
  await sweep();
  assert.equal(stubs.calls.sendConflict.length, 1);
  assert.equal(stubs.calls.sendAdminAlert.length, 1);
});

test('calendar outage through the notify route -> confirmation still carries the Jitsi link and one admin alert after retries', async (t) => {
  const { db, sweep, stubs, notify } = await start(t);
  t.mock.method(console, 'error', () => {});
  stubs.failures.createEvent = Infinity;
  addBooking(db, 'b1');
  assert.equal((await notify()).status, 200);
  assert.equal(status(db, 'b1'), 'paid');
  const base = Date.now();
  for (let m = 0; m <= 180; m += 1) await sweep(base + m * 60e3);
  assert.equal(stubs.calls.createEvent.length, 6);
  assert.equal(stubs.calls.sendConfirmation.length, 1);
  assert.match(stubs.calls.sendConfirmation[0].meetLink, /^https:\/\/meet\.jit\.si\/EMM-[A-Z2-7]{20}$/);
  assert.equal(stubs.calls.sendAdminAlert.length, 1);
  assert.equal(stubs.calls.sendAdminAlert[0].reason, 'incomplete');
  assert.deepEqual(stubs.calls.sendAdminAlert[0].missing, ['calendar_event']);
  assert.deepEqual(jobs(db, 'b1'), [
    { kind: 'calendar_event', status: 'gave_up' },
    { kind: 'confirmation_email', status: 'done' },
    { kind: 'admin_alert_incomplete', status: 'done' },
  ]);
});

test('late payment on an expired or a previously failed booking -> conflict -> one client email and one admin alert each (D-12)', async (t) => {
  t.mock.method(console, 'error', () => {});
  for (const variant of ['expired', 'failed']) {
    const { db, sweep, stubs, notify } = await start(t);
    addBooking(db, 'taken', { status: 'paid', ...SLOT });
    addBooking(db, 'late', { status: variant, holdExpires: lapsed(), ...OVERLAP });
    assert.equal((await notify({ order_id: 'late' })).status, 200, variant);
    assert.equal(status(db, 'late'), 'conflict', variant);
    assert.deepEqual(jobs(db, 'late'), CONFLICT_PAIR, variant);
    await sweep();
    assert.equal(stubs.calls.sendConflict.length, 1, variant);
    assert.equal(stubs.calls.sendConflict[0].to, 'ana@x.lk', variant);
    assert.equal(stubs.calls.sendAdminAlert.length, 1, variant);
    assert.equal(stubs.calls.sendAdminAlert[0].reason, 'conflict', variant);
    assert.equal(stubs.calls.sendAdminAlert[0].booking.id, 'late', variant);
    assert.equal(stubs.calls.createEvent.length, 0, variant);
    assert.equal(stubs.calls.sendConfirmation.length, 0, variant);
    assert.equal((await notify({ order_id: 'late' })).status, 200, variant);
    await sweep();
    assert.equal(stubs.calls.sendConflict.length + stubs.calls.sendAdminAlert.length, 2, variant);
  }
});

// ---- GET /api/config: the non-secret payment mode ----

test('GET /api/config reports sandbox, live or off and nothing else', async (t) => {
  const cases = [
    [ENV, 'sandbox'],
    [{ ...ENV, PAYHERE_SANDBOX: 'false' }, 'live'],
    [{ SITE_ORIGIN: ENV.SITE_ORIGIN, API_BASE_URL: ENV.API_BASE_URL }, 'off'],
  ];
  for (const [env, want] of cases) {
    const { get } = await start(t, { env });
    const res = await get('/api/config');
    assert.equal(res.status, 200);
    const text = await res.text();
    assert.deepEqual(JSON.parse(text), { payments: want });
    assert.ok(!text.includes('M1') && !text.includes('sec'), 'leaked a credential');
  }
});

// ---- GET /api/catalog: the public shape (plan 02-01, DATA-02, BOOK-04, BOOK-05) ----

test('GET /api/catalog lists every practitioner with the public keys only and the right flags', async (t) => {
  const { get } = await start(t, { catalog: MIXED_CATALOG });
  const res = await get('/api/catalog');
  assert.equal(res.status, 200);
  const entries = await res.json();
  assert.deepEqual(entries.map((e) => e.id), Object.keys(MIXED_CATALOG));
  for (const e of entries) assert.deepEqual(Object.keys(e).sort(), ['docUrl', 'id', 'inPerson', 'name', 'online', 'sessions'], e.id);
  const flags = Object.fromEntries(entries.map((e) => [e.id, [e.online, e.inPerson]]));
  assert.deepEqual(flags, {
    both: [true, true], 'online-only': [true, false], 'in-person-only': [false, true],
    neither: [false, false], flagged: [false, false], 'no-sessions': [false, false],
  });
  const by = Object.fromEntries(entries.map((e) => [e.id, e]));
  assert.equal(by.both.docUrl, 'https://doc.lk/fixture/both');
  assert.equal(by['online-only'].docUrl, null);
  assert.equal(by['in-person-only'].docUrl, 'https://www.doc.lk/fixture/in-person');
  assert.equal(by.neither.docUrl, null);
  for (const e of entries) {
    if (e.online) assert.deepEqual(e.sessions, [{ id: 'mindfulness-60', label: 'Online session (60 min)', minutes: 60, priceLKR: 4000 }], e.id);
    else assert.deepEqual(e.sessions, [], e.id);
  }
});

test('GET /api/catalog never contains calendar IDs, hours, buffer or notice settings', async (t) => {
  const { get } = await start(t, { catalog: MIXED_CATALOG });
  const text = await (await get('/api/catalog')).text();
  for (const secret of ['example.test', 'REPLACE', 'bufferMin', 'minNoticeHours', '"hours"', 'calendarId', 'placeholder']) {
    assert.ok(!text.includes(secret), `the public catalog contains ${secret}`);
  }
});

test('GET /api/catalog keeps catalog order, passes non-ASCII names through and answers [] for an empty catalog', async (t) => {
  const base = CATALOG.nimethri;
  const two = {
    zed: { ...base, name: 'Zed', sessions: { 'zeta-30': { label: 'Short (30 min)', minutes: 30, priceLKR: 2000 }, 'alpha-60': base.sessions['mindfulness-60'] } },
    abe: { ...base, name: 'Dr. José ගුණසේකර' },
  };
  const first = await start(t, { catalog: two });
  const entries = await (await first.get('/api/catalog')).json();
  assert.deepEqual(entries.map((e) => e.id), ['zed', 'abe']); // catalog order, not alphabetical
  assert.deepEqual(entries[0].sessions.map((s) => s.id), ['zeta-30', 'alpha-60']); // and each practitioner's session order
  assert.equal(entries[1].name, 'Dr. José ගුණසේකර');
  const empty = await start(t, { catalog: {} });
  const res = await empty.get('/api/catalog');
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), []);
});

test('online flag matches the slots gate for every fixture practitioner', async (t) => {
  const { get } = await start(t, { catalog: MIXED_CATALOG });
  const entries = await (await get('/api/catalog')).json();
  for (const e of entries) {
    const res = await get(`/api/slots?pro=${e.id}&type=${firstType(MIXED_CATALOG[e.id])}&date=${monday()}`);
    assert.equal(res.status, e.online ? 200 : 403, e.id);
  }
});

// ---- GET /api/slots (TEST-03) ----

test('GET /api/slots for a bookable Monday returns 30-minute steps from opening to the last start that fits', async (t) => {
  const { get, stubs } = await start(t);
  const day = monday();
  const res = await get(`/api/slots?pro=nimethri&type=mindfulness-60&date=${day}`);
  assert.equal(res.status, 200);
  const { slots } = await res.json();
  assert.equal(slots.length, 15);
  assert.equal(slots[0], iso(day, '09:00'));
  assert.equal(slots.at(-1), iso(day, '16:00')); // a 60-minute session starting at 16:00 ends exactly at the 17:00 close
  for (let i = 1; i < slots.length; i += 1) assert.equal(new Date(slots[i]) - new Date(slots[i - 1]), 30 * 60e3, `slot ${i}`);
  assert.deepEqual(stubs.calls.freeBusy, ['cal@example.test']);
});

test('GET /api/slots removes busy blocks plus the buffer around them', async (t) => {
  const { get, stubs } = await start(t);
  const day = monday();
  stubs.busy = [{ start: new Date(iso(day, '10:00')), end: new Date(iso(day, '11:00')) }];
  const { slots } = await (await get(`/api/slots?pro=nimethri&type=mindfulness-60&date=${day}`)).json();
  // 09:00, 09:30, 10:00, 10:30 and 11:00 are gone because of the 15-minute buffer on both sides
  assert.equal(slots.length, 10);
  assert.equal(slots[0], iso(day, '11:30'));
  assert.equal(slots.at(-1), iso(day, '16:00'));
});

test('GET /api/slots hides a held slot and releases a lapsed hold', async (t) => {
  const { db, get } = await start(t);
  const day = monday();
  const url = `/api/slots?pro=nimethri&type=mindfulness-60&date=${day}`;
  addBooking(db, 'held', { start: iso(day, '09:00') }); // a live hold on 09:00-10:00
  let { slots } = await (await get(url)).json();
  for (const hhmm of ['09:00', '09:30', '10:00']) assert.ok(!slots.includes(iso(day, hhmm)), `${hhmm} is still offered`);
  assert.ok(slots.includes(iso(day, '10:30')));
  addBooking(db, 'old', { start: iso(day, '13:00'), holdExpires: Date.now() - 1000 });
  ({ slots } = await (await get(url)).json());
  assert.ok(slots.includes(iso(day, '13:00')), 'a lapsed hold still hides its slot');
  assert.equal(status(db, 'old'), 'expired'); // the slot query releases lapsed holds lazily
  assert.equal(status(db, 'held'), 'pending');
});

test('GET /api/slots rejects bad input and inherited property names with 400', async (t) => {
  const { get } = await start(t);
  const spy = t.mock.method(console, 'error'); // records without silencing: a 502 would log here
  const day = monday();
  const q = (pro, type, date) => `/api/slots?pro=${pro}&type=${type}&date=${date}`;
  const urls = [
    q('nobody', 'mindfulness-60', day), q('nimethri', 'nope', day), q('nimethri', 'mindfulness-60', 'tomorrow'), '/api/slots',
    q('__proto__', 'mindfulness-60', day), q('constructor', 'mindfulness-60', day), q('toString', 'mindfulness-60', day),
    q('nimethri', 'constructor', day), q('nimethri', '__proto__', day),
  ];
  for (const url of urls) {
    const res = await get(url);
    assert.equal(res.status, 400, url);
    assert.deepEqual(await res.json(), { error: 'Invalid request' }, url);
  }
  assert.equal(spy.mock.calls.length, 0, 'a bad request reached console.error');
});

test('GET /api/slots for a practitioner without real online data answers 403 and never queries the calendar', async (t) => {
  const { get, stubs } = await start(t, { catalog: MIXED_CATALOG });
  for (const id of ['in-person-only', 'neither', 'flagged', 'no-sessions']) {
    const res = await get(`/api/slots?pro=${id}&type=mindfulness-60&date=${monday()}`);
    assert.equal(res.status, 403, id);
    assert.deepEqual(await res.json(), { error: GATED }, id);
  }
  assert.deepEqual(stubs.calls.freeBusy, []);
});

test('GET /api/slots answers 502 when the calendar is down', async (t) => {
  const { get, stubs } = await start(t);
  t.mock.method(console, 'error', () => {});
  stubs.failures.freeBusy = Infinity;
  const res = await get(`/api/slots?pro=nimethri&type=mindfulness-60&date=${monday()}`);
  assert.equal(res.status, 502);
  assert.deepEqual(await res.json(), { error: 'Calendar unavailable' });
});

// ---- POST /api/bookings (TEST-03) ----

test('POST /api/bookings creates a pending booking and returns the PayHere checkout form', async (t) => {
  const { db, post } = await start(t);
  const day = monday();
  const res = await book(post);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.deepEqual(Object.keys(body).sort(), ['action', 'fields', 'id']);
  assert.equal(body.action, 'https://sandbox.payhere.lk/pay/checkout');
  const f = body.fields;
  assert.equal(f.amount, '4000.00');
  assert.equal(f.currency, 'LKR');
  assert.equal(f.merchant_id, 'M1');
  assert.equal(f.order_id, body.id);
  assert.equal(f.items, 'Online session (60 min) with Nimethri Gunasekara');
  assert.equal(f.first_name, 'Ana');
  assert.equal(f.last_name, 'Perera');
  assert.equal(f.email, 'ana@x.lk');
  assert.equal(f.phone, '0771234567');
  assert.equal(f.return_url, `http://site.test/booking-confirmed.html?id=${body.id}`);
  assert.equal(f.cancel_url, 'http://site.test/booking-cancelled.html');
  assert.equal(f.notify_url, 'http://api.test/api/payhere/notify');
  assert.equal(f.hash, checkoutHash({ merchantId: 'M1', orderId: body.id, amount: 4000, currency: 'LKR', secret: 'sec' }));
  const rows = db.prepare('SELECT * FROM bookings').all().map((r) => ({ ...r }));
  assert.equal(rows.length, 1);
  const [row] = rows;
  assert.equal(row.id, body.id);
  assert.equal(row.pro, 'nimethri');
  assert.equal(row.type, 'mindfulness-60');
  assert.equal(row.start, iso(day, '09:00'));
  assert.equal(row.end, iso(day, '10:00'));
  assert.equal(row.name, 'Ana Perera');
  assert.equal(row.email, 'ana@x.lk');
  assert.equal(row.phone, '0771234567');
  assert.equal(row.amount, 4000);
  assert.equal(row.status, 'pending');
  assert.ok(row.hold_expires > Date.now(), 'the hold is already over');
  assert.ok(row.hold_expires <= Date.now() + 10 * 60e3, 'the hold is longer than 10 minutes');
});

for (const [label, patch] of [
  ['missing secret', { PAYHERE_MERCHANT_SECRET: undefined }],
  ['missing merchant id', { PAYHERE_MERCHANT_ID: undefined }],
  ['empty secret', { PAYHERE_MERCHANT_SECRET: '' }],
]) {
  test(`POST /api/bookings with PayHere config unset (${label}) -> 503, no row, slot stays open`, async (t) => {
    const warn = t.mock.method(console, 'warn', () => {});
    const { db, post, get } = await start(t, { env: { ...ENV, ...patch } });
    const warned = warn.mock.calls.filter((c) => String(c.arguments[0]).startsWith('PAYHERE_MERCHANT_ID or PAYHERE_MERCHANT_SECRET is not set'));
    assert.equal(warned.length, 1);
    for (let i = 0; i < 2; i++) {
      const res = await book(post);
      assert.equal(res.status, 503);
      assert.deepEqual(await res.json(), { error: 'Online payment is not available right now' });
      assert.equal(bookingCount(db), 0);
    }
    const day = monday();
    const { slots } = await (await get(`/api/slots?pro=nimethri&type=mindfulness-60&date=${day}`)).json();
    assert.ok(slots.includes(iso(day, '09:00')), 'the slot is no longer offered');
  });

  test(`POST /api/payhere/notify with PayHere config unset (${label}) -> 503, app survives, booking untouched`, async (t) => {
    t.mock.method(console, 'warn', () => {});
    const { db, notify, get } = await start(t, { env: { ...ENV, ...patch } });
    addBooking(db, 'b1');
    // A validly signed body (against the old secret) and a junk signature must both be refused.
    for (const overrides of [{}, { md5sig: 'ABC' }]) {
      assert.equal((await notify(overrides)).status, 503);
    }
    assert.equal(status(db, 'b1'), 'pending');
    assert.deepEqual(jobs(db, 'b1'), []);
    assert.equal((await get('/api/catalog')).status, 200, 'the app stopped answering');
  });
}

test('POST /api/bookings takes the price from the catalog and ignores client-supplied amounts', async (t) => {
  const { db, post } = await start(t);
  const day = monday();
  const res = await book(post, { amount: 1, priceLKR: 1, end: '2000-01-01T00:00:00.000Z', minutes: 5 });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.fields.amount, '4000.00');
  const row = { ...db.prepare('SELECT amount, start, end FROM bookings WHERE id=?').get(body.id) };
  assert.deepEqual(row, { amount: 4000, start: iso(day, '09:00'), end: iso(day, '10:00') });
});

test('POST /api/bookings rejects missing details, a bad email and an invalid time with 400 and creates nothing', async (t) => {
  const { db, post } = await start(t);
  const missing = { 'an empty object': await post('/api/bookings', {}), 'no body at all': await post('/api/bookings') };
  const overrides = { 'a missing name': { name: undefined }, 'a bad email': { email: 'nope' }, 'a missing phone': { phone: undefined }, 'a missing start': { start: undefined } };
  for (const [label, over] of Object.entries(overrides)) missing[label] = await book(post, over);
  for (const [label, res] of Object.entries(missing)) {
    assert.equal(res.status, 400, label);
    assert.deepEqual(await res.json(), { error: 'Missing details' }, label);
  }
  const invalid = await book(post, { start: 'not-a-date' });
  assert.equal(invalid.status, 400);
  assert.deepEqual(await invalid.json(), { error: 'Invalid time' });
  assert.equal(bookingCount(db), 0);
});

test('POST /api/bookings rejects non-string and oversized fields with 400, never 500, and creates nothing', async (t) => {
  const { db, post } = await start(t);
  const spy = t.mock.method(console, 'error');
  const bad = [
    { name: { a: 1 } }, { name: ['x'] }, { phone: 771234567 }, { email: ['ana@x.lk'] }, { notes: { x: 1 } }, { start: { x: 1 } },
    { name: 'x'.repeat(201) }, { email: 'a'.repeat(200) + '@x.lk' }, { phone: '7'.repeat(51) }, { notes: 'n'.repeat(2001) },
  ];
  for (const over of bad) {
    const res = await book(post, over);
    assert.equal(res.status, 400, JSON.stringify(over).slice(0, 40));
    assert.ok(typeof (await res.json()).error === 'string');
  }
  assert.equal(bookingCount(db), 0);
  assert.equal(spy.mock.calls.length, 0, 'a bad request reached console.error');
});

test('POST /api/bookings is throttled per client with 429 and a JSON error', async (t) => {
  const { db, post } = await start(t, { bookingRate: { max: 2, windowMs: 60e3 } });
  const times = ['09:00', '11:00', '13:00'];
  const statuses = [];
  for (const hhmm of times) statuses.push((await book(post, { start: iso(monday(), hhmm) })).status);
  assert.deepEqual(statuses, [200, 200, 429]);
  const res = await book(post, { start: iso(monday(), '15:00') });
  assert.equal(res.status, 429);
  assert.equal(typeof (await res.json()).error, 'string');
  assert.equal(bookingCount(db), 2);
});

test('invalid bookings do not use up the booking throttle', async (t) => {
  const { post } = await start(t, { bookingRate: { max: 1, windowMs: 60e3 } });
  for (let i = 0; i < 3; i += 1) assert.equal((await book(post, { email: 'nope' })).status, 400);
  assert.equal((await book(post)).status, 200);
});

test('POST /api/bookings rejects unknown practitioners, session types and inherited property names with 400', async (t) => {
  const { db, post } = await start(t);
  const spy = t.mock.method(console, 'error'); // records without silencing: a 500 would log here
  for (const over of [{ pro: 'nobody' }, { type: 'nope' }, { pro: '__proto__' }, { pro: 'constructor' }, { pro: 'toString' }, { type: 'constructor' }, { type: '__proto__' }]) {
    const res = await book(post, over);
    assert.equal(res.status, 400, JSON.stringify(over));
    assert.deepEqual(await res.json(), { error: 'Invalid request' }, JSON.stringify(over));
  }
  assert.equal(bookingCount(db), 0);
  assert.equal(spy.mock.calls.length, 0, 'a bad request reached console.error');
});

test('POST /api/bookings rejects times that are not open slots with 409', async (t) => {
  const { db, post } = await start(t);
  const day = monday(), sunday = nextWeekday(0);
  const times = {
    'before opening': iso(day, '08:00'),
    'off the 30-minute grid': iso(day, '09:10'),
    'a session that would end after closing': iso(day, '16:30'),
    'a day without hours': iso(sunday, '09:00'),
  };
  for (const [label, startIso] of Object.entries(times)) {
    const res = await book(post, { start: startIso });
    assert.equal(res.status, 409, label);
    assert.deepEqual(await res.json(), { error: 'That time is no longer available' }, label);
  }
  assert.equal(bookingCount(db), 0);
});

test('POST /api/bookings for a practitioner without real online data answers 403 and creates nothing', async (t) => {
  const { db, stubs, post } = await start(t, { catalog: MIXED_CATALOG });
  for (const id of ['in-person-only', 'neither', 'flagged', 'no-sessions']) {
    const res = await book(post, { pro: id, type: firstType(MIXED_CATALOG[id]) });
    assert.equal(res.status, 403, id);
    assert.deepEqual(await res.json(), { error: GATED }, id); // exactly this: no PayHere action or fields
  }
  assert.equal(bookingCount(db), 0);
  assert.deepEqual(stubs.calls.freeBusy, []);
});

test('the same slot cannot be booked twice, sequentially or concurrently', async (t) => {
  const { db, post } = await start(t);
  assert.equal((await book(post)).status, 200);
  const again = await book(post);
  assert.equal(again.status, 409);
  assert.deepEqual(await again.json(), { error: 'That time is no longer available' });
  assert.equal(bookingCount(db), 1);
  // a fresh app: two simultaneous requests for one slot, exactly one wins
  const fresh = await start(t);
  const statuses = (await Promise.all([book(fresh.post), book(fresh.post)])).map((r) => r.status).sort();
  assert.deepEqual(statuses, [200, 409]);
  assert.equal(bookingCount(fresh.db), 1);
});

test('a lapsed hold frees the slot for a new booking', async (t) => {
  const { db, post } = await start(t);
  addBooking(db, 'old', { start: iso(monday(), '09:00'), holdExpires: Date.now() - 1000 });
  const res = await book(post);
  assert.equal(res.status, 200);
  assert.equal(status(db, 'old'), 'expired');
  assert.equal(bookingCount(db), 2);
});

test('POST /api/bookings answers 500 when the calendar is down', async (t) => {
  const { db, stubs, post } = await start(t);
  t.mock.method(console, 'error', () => {});
  stubs.failures.freeBusy = Infinity;
  const res = await book(post);
  assert.equal(res.status, 500);
  assert.deepEqual(await res.json(), { error: 'Could not start booking' });
  assert.equal(bookingCount(db), 0);
});

// ---- The gate lives in the slot and booking path only ----

test('a booking paid before its practitioner was gated still gets its event and confirmation', async (t) => {
  const { db, sweep, stubs, notify } = await start(t, { catalog: MIXED_CATALOG });
  addBooking(db, 'b1', { pro: 'flagged', type: 'mindfulness-60' }); // flagged is gated today, but this client already paid
  assert.equal((await notify()).status, 200);
  assert.equal(status(db, 'b1'), 'paid');
  await sweep();
  assert.equal(stubs.calls.createEvent.length, 1);
  assert.equal(stubs.calls.createEvent[0].calendarId, 'flagged@example.test');
  assert.equal(stubs.calls.sendConfirmation.length, 1);
  assert.equal(stubs.calls.sendConfirmation[0].to, 'ana@x.lk');
});

const PROD_ENV = {
  NODE_ENV: 'production', SITE_ORIGIN: 'https://site.test', API_BASE_URL: 'https://site.test',
  SMTP_URL: 'smtp://localhost?jsonTransport=true', MAIL_FROM: 'EMM <a@site.test>', CONTACT_TO: 'owner@site.test', PAYHERE_SANDBOX: 'false',
};

// Runs the real entry to completion with an explicit env (never a spread of process.env) in an empty temp dir.
function runEntry(env) {
  const dir = mkdtempSync(join(tmpdir(), 'emm-cfg-'));
  const res = spawnSync(process.execPath, [fileURLToPath(new URL('./server.js', import.meta.url))], { cwd: dir, timeout: 10000, encoding: 'utf8', env });
  const files = readdirSync(dir);
  rmSync(dir, { recursive: true, force: true });
  return { ...res, files };
}

test('production start with every required variable missing exits 1 naming each one, before any database exists', () => {
  const res = runEntry({ NODE_ENV: 'production', PORT: '0' });
  assert.equal(res.status, 1);
  assert.match(res.stderr, /config error/);
  for (const name of ['SITE_ORIGIN', 'API_BASE_URL', 'SMTP_URL', 'MAIL_FROM', 'CONTACT_TO', 'GOOGLE_SERVICE_ACCOUNT_JSON']) {
    assert.ok(res.stderr.split('\n').some((l) => l.startsWith('config error') && l.includes(name)), `no config error line for ${name}`);
  }
  assert.deepEqual(res.files, [], 'a database file was created before the config check');
});

test('production start never echoes a variable value', () => {
  const res = runEntry({ NODE_ENV: 'production', PORT: '0', SMTP_URL: 'smtp://user:leak-canary@host' });
  assert.equal(res.status, 1);
  assert.ok(!res.stderr.includes('leak-canary'));
  assert.ok(!res.stdout.includes('leak-canary'));
});

test('production with the fake calendar on (even \'0\') refuses to start naming DEV_FAKE_CALENDAR', () => {
  const dir = mkdtempSync(join(tmpdir(), 'emm-key-'));
  const key = join(dir, 'key.json');
  writeFileSync(key, '');
  const res = runEntry({ ...PROD_ENV, GOOGLE_SERVICE_ACCOUNT_JSON: key, DEV_FAKE_CALENDAR: '0' });
  rmSync(dir, { recursive: true, force: true });
  assert.equal(res.status, 1);
  assert.match(res.stderr, /config error: DEV_FAKE_CALENDAR/);
});

// Starts the real entry, waits for /api/catalog, and returns { stderr, status } of that request. Kills the child after.
async function startEntry(t, env) {
  const dir = mkdtempSync(join(tmpdir(), 'emm-run-'));
  const port = await freePort();
  const child = spawn(process.execPath, [fileURLToPath(new URL('./server.js', import.meta.url))], {
    cwd: dir, stdio: ['ignore', 'ignore', 'pipe'], env: { ...env, PORT: String(port), DB_PATH: join(dir, 'run.db') },
  });
  let stderr = '';
  child.stderr.on('data', (chunk) => { stderr += chunk; });
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) {
      const exited = once(child, 'exit');
      child.kill();
      await exited;
    }
    rmSync(dir, { recursive: true, force: true });
  });
  const base = `http://127.0.0.1:${port}`;
  await until(async () => { try { return (await fetch(base + '/api/catalog')).ok; } catch { return false; } }, 15000, () => stderr);
  const res = await fetch(base + '/api/catalog');
  return { status: res.status, stderr: () => stderr };
}

test('dev preview shaped like emm-local (fake calendar, blank SMTP_URL) starts and only warns', async (t) => {
  const run = await startEntry(t, {
    DEV_FAKE_CALENDAR: '1', SMTP_URL: '', SITE_ORIGIN: 'http://localhost:3000', API_BASE_URL: 'http://localhost:3000', PAYHERE_SANDBOX: 'true',
  });
  assert.equal(run.status, 200);
  assert.match(run.stderr(), /config warning/);
  assert.doesNotMatch(run.stderr(), /config error/);
});

test('a valid production env starts and answers /api/catalog', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'emm-key-'));
  const key = join(dir, 'key.json');
  writeFileSync(key, '');
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const run = await startEntry(t, { ...PROD_ENV, GOOGLE_SERVICE_ACCOUNT_JSON: key });
  assert.equal(run.status, 200);
  assert.doesNotMatch(run.stderr(), /config error/);
});

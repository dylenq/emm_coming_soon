import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import net from 'node:net';
import { once } from 'node:events';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inspect } from 'node:util';
import { DatabaseSync } from 'node:sqlite';
import { openDb } from './db.js';
import { createApp, loadCatalog } from './server.js';
import { enqueuePostPayment } from './jobs.js';
import { CATALOG, addBooking, makeStubs } from './testkit.js';

const md5 = (s) => crypto.createHash('md5').update(s).digest('hex').toUpperCase();
const ENV = { PAYHERE_MERCHANT_ID: 'M1', PAYHERE_MERCHANT_SECRET: 'sec', SITE_ORIGIN: 'http://site.test', API_BASE_URL: 'http://api.test' };

// A PayHere notify body for booking b1 (4000.00 LKR, success), signed with the test secret unless md5sig is overridden.
function signed(overrides = {}) {
  const f = { merchant_id: 'M1', order_id: 'b1', payhere_amount: '4000.00', payhere_currency: 'LKR', status_code: '2', ...overrides };
  f.md5sig ??= md5(f.merchant_id + f.order_id + f.payhere_amount + f.payhere_currency + f.status_code + md5('sec'));
  return f;
}

// A fresh app per test: in-memory database, stubbed calendar and mail, listening on an ephemeral port.
async function start(t) {
  const db = openDb(':memory:');
  const stubs = makeStubs();
  const { app, sweep } = createApp({ db, catalog: CATALOG, env: ENV, calendar: stubs.calendar, mailer: stubs.mailer });
  const server = app.listen(0);
  await once(server, 'listening');
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  const notify = (overrides = {}) => fetch(`${base}/api/payhere/notify`, { method: 'POST', body: new URLSearchParams(signed(overrides)) }); // urlencoded, as PayHere sends
  const get = (path) => fetch(base + path);
  return { db, sweep, stubs, notify, get };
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
  assert.equal(boot.meetLink, 'https://meet.google.com/dev-fake');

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

test('calendar outage through the notify route -> link-less confirmation and one admin alert after retries', async (t) => {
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
  assert.equal(stubs.calls.sendConfirmation[0].meetLink, null);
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

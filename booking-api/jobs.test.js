// Retry-engine proof: schedule, boundaries, idempotency, concurrency, durability, and alert behaviour.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { openDb } from './db.js';
import { MAX_ATTEMPTS, retryDelay, enqueue, enqueuePostPayment, runSweep, startSweep, createHandlers } from './jobs.js';
import { CATALOG, addBooking, makeStubs } from './testkit.js';

// Existing tests assert the Meet-era behaviour; the Jitsi tests below switch the provider per test.
process.env.VIDEO_PROVIDER = 'meet';
const jitsi = (t) => { process.env.VIDEO_PROVIDER = 'jitsi'; t.after(() => { process.env.VIDEO_PROVIDER = 'meet'; }); };

const T0 = Date.UTC(2026, 11, 1);
const MIN = 60e3;
const DAY = 24 * 60 * MIN;
const BOOKING = { id: 'b1', name: 'Ana', email: 'ana@x.lk', phone: '0771234567', proName: 'Nimethri Gunasekara', label: 'Online session (60 min)', startIso: '2026-12-07T04:30:00.000Z' };

function setup() {
  const db = openDb(':memory:');
  const stubs = makeStubs();
  const handlers = createHandlers({ db, catalog: CATALOG, calendar: stubs.calendar, mailer: stubs.mailer });
  const sweep = (now) => runSweep({ db, handlers, now });
  return { db, stubs, handlers, sweep };
}

function queue(db, id = 'b1', opts = {}) {
  addBooking(db, id, { status: 'paid', ...opts });
  enqueuePostPayment(db, id, 'paid', T0);
}

// node:sqlite rows have a null prototype, so copy them into plain objects.
const rows = (db, id) => db.prepare(`SELECT kind, status, attempts FROM jobs WHERE booking_id = ? AND kind IN ('calendar_event','confirmation_email') ORDER BY id`).all(id).map((r) => ({ ...r }));
const allJobs = (db, id) => db.prepare('SELECT kind, status, attempts FROM jobs WHERE booking_id = ? ORDER BY id').all(id).map((r) => ({ ...r }));
const jobOf = (db, id, kind) => ({ ...db.prepare('SELECT kind, status, attempts FROM jobs WHERE booking_id = ? AND kind = ?').get(id, kind) });
const drain = async (sweep, minutes = 180) => { for (let m = 0; m <= minutes; m += 1) await sweep(T0 + m * MIN); };
const quiet = (t) => t.mock.method(console, 'error', () => {});
const errorLines = (spy) => spy.mock.calls.map((c) => String(c.arguments[0]));

test('retryDelay: exact schedule and give-up', () => {
  const delays = [1, 2, 3, 4, 5].map(retryDelay);
  assert.deepEqual(delays, [60000, 300000, 600000, 900000, 1800000]);
  assert.equal(retryDelay(6), null);
  assert.equal(retryDelay(7), null);
  assert.equal(MAX_ATTEMPTS, 6);
  assert.equal(delays.reduce((a, b) => a + b, 0), 3660000);
  assert.ok(delays.every(Number.isInteger));
});

test('enqueue is idempotent per booking and kind', () => {
  const { db } = setup();
  addBooking(db, 'b1', { status: 'paid' });
  assert.equal(enqueue(db, 'b1', 'calendar_event', T0), true);
  assert.equal(enqueue(db, 'b1', 'calendar_event', T0), false);
  assert.equal(allJobs(db, 'b1').length, 1);
  assert.equal(enqueuePostPayment(db, 'b1', 'paid', T0), 1);
  assert.equal(enqueuePostPayment(db, 'b1', 'paid', T0), 0);
  assert.equal(allJobs(db, 'b1').length, 2);
});

test('a job is not retried before next_attempt and is retried exactly at it', async (t) => {
  quiet(t);
  const { db, stubs, sweep } = setup();
  queue(db);
  stubs.failures.createEvent = Infinity;
  assert.equal(await sweep(T0), 1);
  assert.equal(stubs.calls.createEvent.length, 1);
  assert.equal(await sweep(T0 + MIN - 1), 0);
  assert.equal(stubs.calls.createEvent.length, 1);
  assert.equal(await sweep(T0 + MIN), 1);
  assert.equal(stubs.calls.createEvent.length, 2);
});

test('five failures leave the job pending, the sixth gives up', async (t) => {
  quiet(t);
  const { db, stubs, sweep } = setup();
  queue(db);
  stubs.failures.createEvent = Infinity;
  for (const m of [0, 1, 6, 16, 31]) await sweep(T0 + m * MIN);
  assert.deepEqual(jobOf(db, 'b1', 'calendar_event'), { kind: 'calendar_event', status: 'pending', attempts: 5 });
  await sweep(T0 + 61 * MIN);
  assert.deepEqual(jobOf(db, 'b1', 'calendar_event'), { kind: 'calendar_event', status: 'gave_up', attempts: 6 });
  assert.equal(stubs.calls.createEvent.length, 6);
  await sweep(T0 + DAY);
  assert.equal(stubs.calls.createEvent.length, 6);
});

test('calendar fails twice then succeeds: one event, one confirmation, no repeats', async (t) => {
  quiet(t);
  const { db, stubs, sweep } = setup();
  queue(db);
  stubs.failures.createEvent = 2;
  await sweep(T0);
  await sweep(T0 + MIN);
  assert.equal(stubs.calls.sendConfirmation.length, 0);
  await sweep(T0 + 6 * MIN);
  assert.equal(stubs.calls.createEvent.length, 3);
  assert.ok(stubs.calls.createEvent.every((c) => c.bookingId === 'b1'));
  assert.equal(db.prepare('SELECT event_id FROM bookings WHERE id = ?').get('b1').event_id, 'ev-b1');
  assert.equal(stubs.calls.sendConfirmation.length, 1);
  assert.equal(stubs.calls.sendConfirmation[0].meetLink, 'https://meet.example/b1');
  assert.deepEqual(rows(db, 'b1').map((r) => r.status), ['done', 'done']);
  await sweep(T0 + DAY);
  assert.equal(stubs.calls.createEvent.length, 3);
  assert.equal(stubs.calls.sendConfirmation.length, 1);
});

test('event succeeds and email keeps failing: the event step runs once', async (t) => {
  quiet(t);
  const { db, stubs, sweep } = setup();
  queue(db);
  stubs.failures.sendConfirmation = Infinity;
  await drain(sweep);
  assert.equal(stubs.calls.createEvent.length, 1);
  assert.equal(stubs.calls.sendConfirmation.length, MAX_ATTEMPTS);
  assert.deepEqual(rows(db, 'b1'), [
    { kind: 'calendar_event', status: 'done', attempts: 1 },
    { kind: 'confirmation_email', status: 'gave_up', attempts: 6 },
  ]);
});

test('overlapping sweeps run a due job once', async () => {
  const { db } = setup();
  queue(db);
  let count = 0, release;
  const gate = new Promise((r) => { release = r; });
  const handlers = { calendar_event: async () => { count += 1; await gate; }, confirmation_email: async () => {} };
  const first = runSweep({ db, handlers, now: T0 });
  assert.equal(await runSweep({ db, handlers, now: T0 }), 0);
  assert.equal(count, 1);
  release();
  await first;
  assert.equal(count, 1);
  assert.equal(jobOf(db, 'b1', 'calendar_event').status, 'done');
});

test('a sweep interrupted mid-call is retried after the lease, not lost', async () => {
  const { db } = setup();
  queue(db);
  let calls = 0;
  const handlers = {
    calendar_event: () => { calls += 1; return calls === 1 ? new Promise(() => {}) : Promise.resolve(); },
    confirmation_email: async () => {},
  };
  runSweep({ db, handlers, now: T0 });
  assert.equal(await runSweep({ db, handlers, now: T0 + 1000 }), 0);
  assert.equal(calls, 1);
  await runSweep({ db, handlers, now: T0 + DAY });
  assert.equal(calls, 2);
  assert.deepEqual(jobOf(db, 'b1', 'calendar_event'), { kind: 'calendar_event', status: 'done', attempts: 2 });
});

test('a job whose attempts are used up by interrupted claims is given up at claim time, not run again', async (t) => {
  const spy = quiet(t);
  const { db } = setup();
  queue(db);
  let calls = 0;
  const handlers = { calendar_event: () => { calls += 1; return new Promise(() => {}); }, confirmation_email: async () => {} };
  for (let i = 0; i < MAX_ATTEMPTS; i += 1) runSweep({ db, handlers, now: T0 + i * DAY });
  assert.equal(calls, MAX_ATTEMPTS);
  await runSweep({ db, handlers, now: T0 + MAX_ATTEMPTS * DAY });
  assert.equal(calls, MAX_ATTEMPTS);
  assert.equal(jobOf(db, 'b1', 'calendar_event').status, 'gave_up');
  assert.ok(errorLines(spy).some((l) => l.includes('POST-PAYMENT GAVE UP:') && l.includes('b1')));
});

test('queued jobs survive closing and reopening the database file', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'emm-jobs-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const path = join(dir, 'b.db');
  const first = openDb(path);
  queue(first);
  first.close();
  const db = openDb(path);
  t.after(() => db.close());
  const stubs = makeStubs();
  const handlers = createHandlers({ db, catalog: CATALOG, calendar: stubs.calendar, mailer: stubs.mailer });
  await runSweep({ db, handlers, now: T0 });
  assert.equal(stubs.calls.createEvent.length, 1);
  assert.equal(stubs.calls.sendConfirmation.length, 1);
  assert.deepEqual(rows(db, 'b1').map((r) => r.status), ['done', 'done']);
});

test('opening a legacy database adds jobs and leaves bookings untouched', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'emm-legacy-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const path = join(dir, 'legacy.db');
  const legacy = new DatabaseSync(path);
  legacy.exec(`CREATE TABLE bookings (
    id TEXT PRIMARY KEY, pro TEXT, type TEXT, start TEXT, end TEXT,
    name TEXT, email TEXT, phone TEXT, notes TEXT,
    amount REAL, status TEXT, hold_expires INTEGER, event_id TEXT, meet_link TEXT, created INTEGER
  )`);
  legacy.prepare(`INSERT INTO bookings (id,pro,type,start,end,name,email,phone,notes,amount,status,hold_expires,event_id,meet_link,created) VALUES ('old','nimethri','mindfulness-60','2026-12-07T04:30:00.000Z','2026-12-07T05:30:00.000Z','Ana','ana@x.lk','077','',4000,'paid',0,NULL,NULL,1)`).run();
  legacy.close();
  const db = openDb(path);
  const tables = db.prepare(`SELECT name FROM sqlite_master WHERE type = 'table'`).all().map((r) => r.name);
  assert.ok(tables.includes('jobs'));
  const row = db.prepare('SELECT status, event_id FROM bookings WHERE id = ?').get('old');
  assert.equal(row.status, 'paid');
  assert.equal(row.event_id, null);
  assert.equal(db.prepare('SELECT count(*) AS n FROM jobs').get().n, 0);
  db.close();
  assert.doesNotThrow(() => openDb(path).close());
});

test('startSweep runs immediately, on the interval and stops on request', async (t) => {
  let count = 0;
  const fn = async () => { count += 1; };
  const s = startSweep(fn, { intervalMs: 5 });
  assert.equal(count, 1);
  const deadline = Date.now() + 2000;
  while (count < 3 && Date.now() < deadline) await new Promise((r) => setTimeout(r, 10));
  assert.ok(count >= 3);
  const before = count;
  s.kick();
  assert.equal(count, before + 1);
  s.stop();
  const stopped = count;
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(count, stopped);

  const spy = t.mock.method(console, 'error', () => {});
  const a = startSweep(() => { throw new Error('sync boom'); }, { intervalMs: 1000 });
  const b = startSweep(() => Promise.reject(new Error('async boom')), { intervalMs: 1000 });
  await new Promise((r) => setTimeout(r, 20));
  a.stop();
  b.stop();
  const lines = errorLines(spy);
  assert.ok(lines.some((l) => l.startsWith('SWEEP ERROR:') && l.includes('sync boom')));
  assert.ok(lines.some((l) => l.startsWith('SWEEP ERROR:') && l.includes('async boom')));
});

// ---- Admin alerts and conflict handling ----

const alertRows = (db, id) => db.prepare(`SELECT kind, status FROM jobs WHERE booking_id = ? AND kind LIKE 'admin_alert%'`).all(id).map((r) => ({ ...r }));

test('event never succeeds: link-less confirmation, then exactly one alert naming the event', async (t) => {
  quiet(t);
  const { db, stubs, sweep } = setup();
  queue(db);
  stubs.failures.createEvent = Infinity;
  await drain(sweep);
  assert.equal(stubs.calls.createEvent.length, 6);
  assert.equal(stubs.calls.sendConfirmation.length, 1);
  assert.equal(stubs.calls.sendConfirmation[0].meetLink, null);
  assert.equal(stubs.calls.sendAdminAlert.length, 1);
  const a = stubs.calls.sendAdminAlert[0];
  assert.equal(a.reason, 'incomplete');
  assert.deepEqual(a.missing, ['calendar_event']);
  assert.equal(a.meetLink, null);
  assert.deepEqual(a.booking, BOOKING);
  assert.deepEqual(alertRows(db, 'b1'), [{ kind: 'admin_alert_incomplete', status: 'done' }]);
  await sweep(T0 + DAY);
  await sweep(T0 + 2 * DAY);
  assert.equal(stubs.calls.sendAdminAlert.length, 1);
});

test('email never succeeds: one alert naming the confirmation and carrying the Meet link', async (t) => {
  quiet(t);
  const { db, stubs, sweep } = setup();
  queue(db);
  stubs.failures.sendConfirmation = Infinity;
  await drain(sweep);
  assert.equal(stubs.calls.sendAdminAlert.length, 1);
  assert.deepEqual(stubs.calls.sendAdminAlert[0].missing, ['confirmation_email']);
  assert.equal(stubs.calls.sendAdminAlert[0].meetLink, 'https://meet.example/b1');
  assert.equal(stubs.calls.createEvent.length, 1);
});

test('both steps give up: one alert names both', async (t) => {
  quiet(t);
  const { db, stubs, sweep } = setup();
  queue(db);
  stubs.failures.createEvent = Infinity;
  stubs.failures.sendConfirmation = Infinity;
  await drain(sweep, 240);
  assert.equal(stubs.calls.sendAdminAlert.length, 1);
  assert.deepEqual(stubs.calls.sendAdminAlert[0].missing, ['calendar_event', 'confirmation_email']);
  assert.equal(stubs.calls.sendAdminAlert[0].meetLink, null);
});

test('everything succeeds: no alert', async () => {
  const { db, stubs, sweep } = setup();
  queue(db);
  await drain(sweep);
  assert.equal(stubs.calls.sendAdminAlert.length, 0);
  assert.deepEqual(alertRows(db, 'b1'), []);
});

test('conflict: one client email and one admin alert, no calendar or confirmation work', async () => {
  const { db, stubs, sweep } = setup();
  addBooking(db, 'late', { status: 'conflict' });
  assert.equal(enqueuePostPayment(db, 'late', 'conflict', T0), 2);
  await drain(sweep);
  assert.equal(stubs.calls.sendConflict.length, 1);
  assert.deepEqual(stubs.calls.sendConflict[0], { to: 'ana@x.lk', name: 'Ana', proName: 'Nimethri Gunasekara', label: 'Online session (60 min)', startIso: '2026-12-07T04:30:00.000Z' });
  assert.equal(stubs.calls.sendAdminAlert.length, 1);
  assert.equal(stubs.calls.sendAdminAlert[0].reason, 'conflict');
  assert.equal(stubs.calls.sendAdminAlert[0].booking.id, 'late');
  assert.equal(stubs.calls.createEvent.length, 0);
  assert.equal(stubs.calls.sendConfirmation.length, 0);
  assert.deepEqual(allJobs(db, 'late').map((r) => r.status), ['done', 'done']);
});

test('failing alert is retried with an ERROR line per failure, then given up loudly', async (t) => {
  const spy = quiet(t);
  const a = setup();
  addBooking(a.db, 'late', { status: 'conflict' });
  enqueuePostPayment(a.db, 'late', 'conflict', T0);
  a.stubs.failures.sendAdminAlert = 2;
  await drain(a.sweep);
  assert.equal(a.stubs.calls.sendAdminAlert.length, 3);
  assert.equal(errorLines(spy).filter((l) => l.includes('ADMIN ALERT FAILED:') && l.includes('late')).length, 2);
  assert.equal(jobOf(a.db, 'late', 'admin_alert_conflict').status, 'done');

  spy.mock.resetCalls();
  const b = setup();
  addBooking(b.db, 'late', { status: 'conflict' });
  enqueuePostPayment(b.db, 'late', 'conflict', T0);
  b.stubs.failures.sendAdminAlert = Infinity;
  await drain(b.sweep, 240);
  assert.deepEqual(jobOf(b.db, 'late', 'admin_alert_conflict'), { kind: 'admin_alert_conflict', status: 'gave_up', attempts: 6 });
  assert.equal(errorLines(spy).filter((l) => l.includes('ADMIN ALERT FAILED:')).length, MAX_ATTEMPTS);
  const gaveUp = errorLines(spy).filter((l) => l.includes('ADMIN ALERT GAVE UP:'));
  assert.equal(gaveUp.length, 1);
  assert.ok(gaveUp[0].includes('late'));
  assert.equal(b.stubs.calls.sendConflict.length, 1);
});

test('alert payload never carries session notes', async (t) => {
  quiet(t);
  const { db, stubs, sweep } = setup();
  queue(db, 'b1', { notes: 'SENSITIVE-NOTE' });
  stubs.failures.createEvent = Infinity;
  await drain(sweep);
  assert.equal(stubs.calls.sendAdminAlert.length, 1);
  assert.ok(!JSON.stringify(stubs.calls.sendAdminAlert).includes('SENSITIVE-NOTE'));
  assert.ok(!('notes' in stubs.calls.sendAdminAlert[0].booking));
});

test('event created without a Meet link: link-less confirmation, then exactly one alert naming the missing link (D-13)', async () => {
  const { db, stubs, sweep } = setup();
  stubs.noMeetLink = true;
  queue(db);
  await drain(sweep);
  assert.equal(stubs.calls.createEvent.length, 1);
  const row = db.prepare('SELECT event_id, meet_link FROM bookings WHERE id = ?').get('b1');
  assert.equal(row.event_id, 'ev-b1');
  assert.equal(row.meet_link, null);
  assert.equal(stubs.calls.sendConfirmation.length, 1);
  assert.equal(stubs.calls.sendConfirmation[0].meetLink, null);
  assert.equal(stubs.calls.sendAdminAlert.length, 1);
  const a = stubs.calls.sendAdminAlert[0];
  assert.equal(a.reason, 'incomplete');
  assert.deepEqual(a.missing, ['meet_link']);
  assert.equal(a.meetLink, null);
  assert.deepEqual(a.booking, BOOKING);
  assert.deepEqual(allJobs(db, 'b1').map((r) => [r.kind, r.status]), [['calendar_event', 'done'], ['confirmation_email', 'done'], ['admin_alert_incomplete', 'done']]);
  await sweep(T0 + DAY);
  await sweep(T0 + 2 * DAY);
  assert.equal(stubs.calls.sendAdminAlert.length, 1);
});

test('no Meet link and a confirmation that gives up: one alert names both and nothing is alerted twice (D-13, D-07a)', async (t) => {
  quiet(t);
  const { db, stubs, sweep } = setup();
  stubs.noMeetLink = true;
  stubs.failures.sendConfirmation = Infinity;
  queue(db);
  await drain(sweep, 240);
  assert.equal(stubs.calls.sendConfirmation.length, MAX_ATTEMPTS);
  assert.equal(stubs.calls.sendAdminAlert.length, 1);
  assert.deepEqual(stubs.calls.sendAdminAlert[0].missing, ['confirmation_email', 'meet_link']);
  assert.equal(stubs.calls.sendAdminAlert[0].meetLink, null);
  assert.equal(alertRows(db, 'b1').length, 1);
});

test('the alert for a missing Meet link is retried and logged like any alert (D-13, D-08)', async (t) => {
  const spy = quiet(t);
  const { db, stubs, sweep } = setup();
  stubs.noMeetLink = true;
  stubs.failures.sendAdminAlert = 2;
  queue(db);
  await drain(sweep);
  assert.equal(stubs.calls.sendAdminAlert.length, 3);
  assert.equal(errorLines(spy).filter((l) => l.includes('ADMIN ALERT FAILED:') && l.includes('b1')).length, 2);
  assert.equal(jobOf(db, 'b1', 'admin_alert_incomplete').status, 'done');
});

// Wraps a db so the first call to `method` whose SQL matches `pattern` throws, like SQLITE_BUSY would.
function flaky(db, method, pattern) {
  let thrown = 0;
  return new Proxy(db, {
    get(target, prop) {
      const v = target[prop];
      if (typeof v !== 'function') return v;
      if (prop !== method) return v.bind(target);
      return (sql, ...rest) => {
        if (!thrown && pattern.test(sql)) { thrown += 1; throw new Error('database is locked'); }
        return v.call(target, sql, ...rest);
      };
    },
  });
}

for (const [name, method, pattern] of [
  ['finish() throwing', 'exec', /^BEGIN IMMEDIATE/],
  ['alertIfIncomplete throwing', 'prepare', /SELECT kind, status FROM jobs/],
]) {
  test(`${name} once does not abort the sweep or re-send a succeeded email`, async (t) => {
    const errors = quiet(t);
    const { db, stubs, handlers } = setup();
    queue(db);
    const sweepDb = flaky(db, method, pattern);
    await runSweep({ db: sweepDb, handlers, now: T0 });
    // The other job in the same sweep still ran, and both are settled.
    assert.equal(stubs.calls.createEvent.length, 1);
    assert.equal(stubs.calls.sendConfirmation.length, 1);
    assert.deepEqual(rows(db, 'b1').map((r) => r.status), ['done', 'done']);
    assert.ok(errorLines(errors).some((l) => l.startsWith('SWEEP FINISH FAILED:') && l.includes('b1')));
    // The lease expiring later must not run anything again.
    await runSweep({ db, handlers, now: T0 + DAY });
    assert.equal(stubs.calls.createEvent.length, 1);
    assert.equal(stubs.calls.sendConfirmation.length, 1);
  });
}

test('jitsi: link is persisted before createEvent, passed as videoLink, and never raises a missing-link alert', async (t) => {
  jitsi(t);
  const { db, stubs, sweep } = setup();
  let seenInDb;
  const orig = stubs.calendar.createEvent;
  stubs.calendar.createEvent = async (arg) => {
    seenInDb = db.prepare('SELECT meet_link FROM bookings WHERE id = ?').get('b1').meet_link;
    return orig(arg);
  };
  stubs.noMeetLink = true;
  queue(db);
  await drain(sweep);
  const link = stubs.calls.createEvent[0].videoLink;
  assert.match(link, /^https:\/\/meet\.jit\.si\/EMM-[A-Z2-7]{20}$/);
  assert.equal(seenInDb, link);
  assert.equal(db.prepare('SELECT meet_link FROM bookings WHERE id = ?').get('b1').meet_link, link);
  assert.equal(stubs.calls.sendConfirmation[0].meetLink, link);
  assert.equal(stubs.calls.sendAdminAlert.length, 0);
});

test('jitsi: a retry after a failed createEvent reuses the same link', async (t) => {
  quiet(t);
  jitsi(t);
  const { db, stubs, sweep } = setup();
  stubs.failures.createEvent = 1;
  queue(db);
  await drain(sweep);
  assert.equal(stubs.calls.createEvent.length, 2);
  assert.equal(stubs.calls.createEvent[0].videoLink, stubs.calls.createEvent[1].videoLink);
});

test('jitsi: confirmation after calendar_event gave_up still carries the link', async (t) => {
  quiet(t);
  jitsi(t);
  const { db, stubs, sweep } = setup();
  stubs.failures.createEvent = Infinity;
  queue(db);
  await drain(sweep, 240);
  assert.equal(jobOf(db, 'b1', 'calendar_event').status, 'gave_up');
  const link = db.prepare('SELECT meet_link FROM bookings WHERE id = ?').get('b1').meet_link;
  assert.match(link, /^https:\/\/meet\.jit\.si\//);
  assert.equal(stubs.calls.sendConfirmation[0].meetLink, link);
});

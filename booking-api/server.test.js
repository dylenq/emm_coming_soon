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

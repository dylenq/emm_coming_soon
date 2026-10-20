import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb } from './db.js';
import { createApp } from './server.js';
import { CATALOG, makeStubs } from './testkit.js';
import { parseArgs, runSmoke } from './smoke.js';

const SMOKE = fileURLToPath(new URL('./smoke.js', import.meta.url));

// A fresh app on an ephemeral port serving a temp static dir (removed after the test).
async function start(t, { catalog = CATALOG, env = {}, files = { 'index.html': '<html></html>' } } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'smoke-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const [name, body] of Object.entries(files)) writeFileSync(join(dir, name), body);
  const stubs = makeStubs();
  const { app } = createApp({ db: openDb(':memory:'), catalog, env: { STATIC_DIR: dir, ...env }, calendar: stubs.calendar, mailer: stubs.mailer });
  const server = app.listen(0);
  await once(server, 'listening');
  t.after(() => server.close());
  return { base: `http://127.0.0.1:${server.address().port}`, stubs };
}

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

// spawn, not spawnSync: the app under test lives in this process and spawnSync would block its event loop.
function cli(args) {
  const child = spawn(process.execPath, [SMOKE, ...args]);
  let out = '';
  child.stdout.on('data', (d) => { out += d; });
  child.stderr.on('data', (d) => { out += d; });
  return new Promise((resolve) => child.on('close', (code) => resolve({ code, out })));
}

const PAGE = '<html><head><link rel="canonical" href="https://example.test/" /></head></html>';
const SITE = {
  'index.html': PAGE,
  'professionals.html': PAGE,
  'sitemap.xml': '<urlset><url><loc>https://example.test/</loc></url></urlset>',
};
const PAY_ENV = { PAYHERE_MERCHANT_ID: 'MERCH-ID-7771', PAYHERE_MERCHANT_SECRET: 'sec-9f3k', SITE_ORIGIN: 'http://site.test', API_BASE_URL: 'http://api.test' };

// A fetchImpl wrapper that records every request, with the method and (for POSTs) the body.
function recorder(map = (url, init, real) => real()) {
  const calls = [];
  const fetchImpl = (url, init = {}) => {
    calls.push({ url: String(url), method: init.method ?? 'GET', body: init.body });
    return map(String(url), init, () => fetch(url, init));
  };
  return { calls, fetchImpl };
}
const fake = (status, body = '') => () => Promise.resolve(new Response(body, { status }));

test('a healthy server passes every read-only check using GET only', async (t) => {
  const { base } = await start(t, { files: SITE });
  const { calls, fetchImpl } = recorder();
  const lines = [];
  const { failures, results } = await runSmoke({ baseUrl: base, log: (l) => lines.push(l), fetchImpl });
  assert.equal(failures, 0, lines.join('\n'));
  assert.ok(results.length >= 9);
  assert.ok(lines.every((l) => /^(PASS|SKIP) /.test(l)), lines.join('\n'));
  assert.ok(calls.every((c) => c.method === 'GET'));
});

test('a canonical outside the configured domain fails and --site-url overrides the sitemap', async (t) => {
  const { base } = await start(t, { files: { ...SITE, 'index.html': PAGE.replace('example.test', 'other.test') } });
  const lines = [];
  const bad = await runSmoke({ baseUrl: base, log: (l) => lines.push(l) });
  assert.equal(bad.failures, 1);
  assert.ok(lines.some((l) => l.startsWith('FAIL canonical tag')));
  const ok = await runSmoke({ baseUrl: base, siteUrl: 'https://other.test', log: () => {} });
  assert.equal(ok.failures, 0);
});

test('a look-alike canonical host or port does not pass the origin check', async (t) => {
  for (const href of ['https://example.test.evil.example/', 'https://example.test:8443/', 'http://example.test/']) {
    const { base } = await start(t, { files: { ...SITE, 'index.html': PAGE.replace('https://example.test/', href) } });
    const lines = [];
    await runSmoke({ baseUrl: base, log: (l) => lines.push(l) });
    assert.ok(lines.some((l) => l.startsWith('FAIL canonical tag')), href);
  }
});

test('a missing sitemap fails; blocked paths pass only on 403 or 404', async (t) => {
  const { base } = await start(t, { files: { 'index.html': PAGE, 'professionals.html': PAGE } });
  const lines = [];
  await runSmoke({ baseUrl: base, log: (l) => lines.push(l) });
  assert.ok(lines.some((l) => l.startsWith('FAIL sitemap')));
  assert.ok(lines.some((l) => l.startsWith('PASS blocked /.git/config')));

  const blocked = ['/.git/config', '/.planning/ROADMAP.md', '/server.js', '/.env', '/bookings.db'];
  for (const [status, expected] of [[200, 'FAIL'], [301, 'FAIL'], [302, 'FAIL'], [500, 'FAIL'], [502, 'FAIL'], [403, 'PASS'], [404, 'PASS']]) {
    const out = [];
    const { fetchImpl } = recorder((url, _init, real) => (blocked.some((p) => url.endsWith(p)) ? fake(status)() : real()));
    await runSmoke({ baseUrl: base, log: (l) => out.push(l), fetchImpl });
    for (const p of blocked) assert.ok(out.some((l) => l.startsWith(`${expected} blocked ${p}`)), `status ${status} ${p}`);
  }
});

test('the slots check needs an online practitioner with a slot in the next 14 days', async (t) => {
  const noOnline = { x: { ...CATALOG.nimethri, calendarId: 'REPLACE@group.calendar.google.com' } };
  const a = await start(t, { files: SITE, catalog: noOnline });
  const lines = [];
  const none = await runSmoke({ baseUrl: a.base, log: (l) => lines.push(l) });
  assert.ok(none.failures >= 1);
  assert.ok(lines.some((l) => l.startsWith('FAIL open slots in 14 days')));
  const b = await start(t, { files: SITE });
  const out = [];
  await runSmoke({ baseUrl: b.base, log: (l) => out.push(l) });
  assert.ok(out.some((l) => l.startsWith('PASS open slots in 14 days')));
});

test('doc.lk links: a non-doc.lk catalog URL fails, none at all is a SKIP', async () => {
  const catalogBody = (docUrl) => JSON.stringify([{ id: 'p', name: 'P', online: false, inPerson: true, docUrl, sessions: [] }]);
  const run = async (docUrl) => {
    const lines = [];
    const { fetchImpl } = recorder((url, _i, real) => (url.endsWith('/api/catalog') ? fake(200, catalogBody(docUrl))() : fake(200, '')()));
    await runSmoke({ baseUrl: 'http://x.test', log: (l) => lines.push(l), fetchImpl });
    return lines.find((l) => l.includes('doc.lk links'));
  };
  assert.match(await run('http://evil.test/x'), /^FAIL /);
  assert.match(await run('https://doc.lk/x'), /^PASS /);
  assert.match(await run(null), /^SKIP /);
});

test('--book passes against the sandbox checkout and prints no secret values', async (t) => {
  const { base } = await start(t, { files: SITE, env: PAY_ENV });
  const { calls, fetchImpl } = recorder();
  const lines = [];
  const { failures } = await runSmoke({ baseUrl: base, book: true, sendContact: true, log: (l) => lines.push(l), fetchImpl });
  assert.equal(failures, 0, lines.join('\n'));
  assert.ok(lines.some((l) => l.startsWith('WARN ')));
  assert.equal(calls.filter((c) => c.method === 'POST').length, 2);
  const text = lines.join('\n');
  for (const secret of [PAY_ENV.PAYHERE_MERCHANT_ID, 'smoke-test@example.invalid', PAY_ENV.PAYHERE_MERCHANT_SECRET]) assert.ok(!text.includes(secret), 'leaked a value');
  // The checkout form is only validated, never posted to PayHere.
  assert.ok(calls.every((c) => !c.url.includes('payhere.lk')), 'a request went to payhere.lk');
  assert.ok(calls.every((c) => c.url.startsWith(base)), 'a request left the target server');
});

test('--book logs no checkout field values', async (t) => {
  const { base } = await start(t, { files: SITE, env: PAY_ENV });
  let fields;
  const wrapped = async (url, init) => {
    const res = await fetch(url, init);
    if (init?.method === 'POST') fields = (await res.clone().json()).fields;
    return res;
  };
  const lines = [];
  await runSmoke({ baseUrl: base, book: true, log: (l) => lines.push(l), fetchImpl: wrapped });
  const text = lines.join('\n');
  assert.ok(fields.hash);
  assert.ok(!text.includes(fields.hash));
  assert.ok(!text.includes(fields.order_id));
});

test('--book refuses up front when payments are live or off and never POSTs', async (t) => {
  const cases = [
    [{ ...PAY_ENV, PAYHERE_SANDBOX: 'false' }, 'live'],
    [{ SITE_ORIGIN: PAY_ENV.SITE_ORIGIN, API_BASE_URL: PAY_ENV.API_BASE_URL }, 'off'],
  ];
  for (const [env, mode] of cases) {
    const { base } = await start(t, { files: SITE, env });
    const { calls, fetchImpl } = recorder();
    const lines = [];
    const { failures } = await runSmoke({ baseUrl: base, book: true, sendContact: true, log: (l) => lines.push(l), fetchImpl });
    assert.equal(failures, 1, mode);
    assert.ok(lines.some((l) => l.startsWith('FAIL booking checkout') && l.includes(mode)), lines.join('\n'));
    assert.equal(calls.filter((c) => c.method === 'POST').length, 0, mode);
    assert.ok(calls.every((c) => !c.url.includes('payhere.lk')), mode);
  }
});

test('--book also refuses a non-sandbox checkout URL even if the mode said sandbox', async (t) => {
  const { base } = await start(t, { files: SITE, env: PAY_ENV });
  const { calls, fetchImpl } = recorder((url, init, real) => (url.endsWith('/api/bookings')
    ? fake(200, JSON.stringify({ id: 'x', action: 'https://www.payhere.lk/pay/checkout', fields: {} }))()
    : real()));
  const lines = [];
  const { failures } = await runSmoke({ baseUrl: base, book: true, sendContact: true, log: (l) => lines.push(l), fetchImpl });
  assert.equal(failures, 1);
  assert.ok(lines.some((l) => l.includes('non-sandbox checkout')));
  assert.equal(calls.filter((c) => c.method === 'POST').length, 1);
  assert.ok(calls.every((c) => !c.url.includes('payhere.lk')));
});

test('--book fails when the booking POST answers 503', async (t) => {
  const { base } = await start(t, { files: SITE });
  const { fetchImpl } = recorder((url, _i, real) => (url.endsWith('/api/config') ? fake(200, '{"payments":"sandbox"}')()
    : url.endsWith('/api/bookings') ? fake(503, '{}')() : real()));
  const lines = [];
  const { failures } = await runSmoke({ baseUrl: base, book: true, log: (l) => lines.push(l), fetchImpl });
  assert.equal(failures, 1);
  assert.ok(lines.some((l) => l.startsWith('FAIL booking checkout') && l.includes('503')));
});

test('--send-contact posts the marked message with an empty honeypot', async (t) => {
  const sent = [];
  const dir = mkdtempSync(join(tmpdir(), 'smoke-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const [name, body] of Object.entries(SITE)) writeFileSync(join(dir, name), body);
  const stubs = makeStubs();
  const mailer = { ...stubs.mailer, sendContact: async (v) => { sent.push(v); } };
  const { app } = createApp({ db: openDb(':memory:'), catalog: CATALOG, env: { STATIC_DIR: dir }, calendar: stubs.calendar, mailer });
  const server = app.listen(0);
  await once(server, 'listening');
  t.after(() => server.close());
  const { calls, fetchImpl } = recorder();
  const lines = [];
  const { failures } = await runSmoke({ baseUrl: `http://127.0.0.1:${server.address().port}`, sendContact: true, log: (l) => lines.push(l), fetchImpl });
  assert.equal(failures, 0, lines.join('\n'));
  assert.equal(sent.length, 1);
  assert.match(sent[0].message, /^\[SMOKE TEST - please ignore\]/);
  const post = calls.find((c) => c.method === 'POST');
  assert.equal(JSON.parse(post.body).website, '');
  assert.ok(!lines.join('\n').includes('smoke-test@example.invalid'));
});

test('an unreachable server is a FAIL line, never a crash', async () => {
  const port = await freePort();
  const lines = [];
  const { failures } = await runSmoke({ baseUrl: `http://127.0.0.1:${port}`, log: (l) => lines.push(l) });
  assert.ok(failures > 0);
  assert.ok(lines.some((l) => l.startsWith('FAIL ')));
});

test('parseArgs rejects a bad --site-url and keeps flags intact', () => {
  const U = 'http://x.test';
  for (const bad of [[U, '--site-url'], [U, '--site-url', '--book'], [U, '--site-url', 'not a url'], [U, '--site-url', 'ftp://a.test'], [U, '--site-url', 'https://a.test/path']]) {
    assert.ok(parseArgs(bad).error, bad.join(' '));
  }
  const ok = parseArgs([U, '--book', '--site-url', 'https://a.test/']);
  assert.equal(ok.error, undefined);
  assert.equal(ok.siteUrl, 'https://a.test');
  assert.equal(ok.book, true);
});

test('parseArgs rejects a second URL, an unknown flag, a non-http base and no URL', () => {
  for (const bad of [[], ['http://a.test', 'http://b.test'], ['http://a.test', '--nope'], ['ftp://a.test'], ['not a url'], ['--book']]) {
    assert.ok(parseArgs(bad).error, JSON.stringify(bad));
  }
  const ok = parseArgs(['https://a.test///', '--send-contact']);
  assert.equal(ok.baseUrl, 'https://a.test');
  assert.equal(ok.sendContact, true);
  assert.equal(ok.book, false);
});

test('the CLI exits 2 on a --site-url that swallows a flag', async () => {
  const r = await cli(['http://127.0.0.1:1', '--site-url', '--book']);
  assert.equal(r.code, 2);
  assert.match(r.out, /usage/);
});

test('the CLI exits 0 when healthy, 1 when unreachable and 2 without a URL', async (t) => {
  const { base } = await start(t, { files: SITE });
  const ok = await cli([base]);
  assert.equal(ok.code, 0);
  assert.match(ok.out, /PASS home page/);
  // doc.lk is a SKIP line on a catalog without links; it is not a failure and the last line is the summary.
  assert.match(ok.out, /^SKIP doc\.lk links$/m);
  assert.doesNotMatch(ok.out, /^FAIL /m);
  assert.match(ok.out.trimEnd().split('\n').pop(), /^\d+ passed, 0 failed$/);
  const port = await freePort();
  const bad = await cli([`http://127.0.0.1:${port}`]);
  assert.equal(bad.code, 1);
  assert.match(bad.out, /FAIL /);
  const none = await cli([]);
  assert.equal(none.code, 2);
  assert.match(none.out, /usage/);
});

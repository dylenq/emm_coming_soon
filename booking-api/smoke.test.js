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
import { runSmoke } from './smoke.js';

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

test('a healthy server passes every check', async (t) => {
  const { base } = await start(t);
  const lines = [];
  const { failures, results } = await runSmoke({ baseUrl: base, log: (l) => lines.push(l) });
  assert.equal(failures, 0);
  assert.ok(results.length >= 2);
  assert.ok(lines.every((l) => l.startsWith('PASS ')));
});

test('an unreachable server is a FAIL line, never a crash', async () => {
  const port = await freePort();
  const lines = [];
  const { failures } = await runSmoke({ baseUrl: `http://127.0.0.1:${port}`, log: (l) => lines.push(l) });
  assert.ok(failures > 0);
  assert.ok(lines.some((l) => l.startsWith('FAIL ')));
});

test('the CLI exits 0 when healthy, 1 when unreachable and 2 without a URL', async (t) => {
  const { base } = await start(t);
  const ok = await cli([base]);
  assert.equal(ok.code, 0);
  assert.match(ok.out, /PASS home page/);
  const port = await freePort();
  const bad = await cli([`http://127.0.0.1:${port}`]);
  assert.equal(bad.code, 1);
  assert.match(bad.out, /FAIL /);
  const none = await cli([]);
  assert.equal(none.code, 2);
  assert.match(none.out, /usage/);
});

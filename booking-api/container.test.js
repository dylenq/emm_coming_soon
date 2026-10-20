// Container hardening checks: static serving denies sensitive paths; Dockerfile and .dockerignore stay allowlisted and non-root (no Docker needed).
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb } from './db.js';
import { createApp } from './server.js';
import { CATALOG, makeStubs } from './testkit.js';

test('static serving never answers 200 for dotfiles and dot-directories', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'emm-static-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, 'index.html'), '<h1>ok</h1>');
  writeFileSync(join(dir, '.env'), 'X=1');
  for (const [d, f] of [['.git', 'config'], ['.planning', 'ROADMAP.md'], ['.claude', 'launch.json']]) {
    mkdirSync(join(dir, d));
    writeFileSync(join(dir, d, f), 'secret');
  }
  mock.method(console, 'warn', () => {});
  t.after(() => mock.restoreAll());
  const stubs = makeStubs();
  const { app } = createApp({
    db: openDb(':memory:'),
    catalog: CATALOG,
    env: { STATIC_DIR: dir, SITE_ORIGIN: 'http://site.test', API_BASE_URL: 'http://api.test' },
    calendar: stubs.calendar,
    mailer: stubs.mailer,
  });
  const server = app.listen(0);
  await once(server, 'listening');
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;

  assert.equal((await fetch(`${base}/index.html`)).status, 200);
  for (const p of ['/.git/config', '/.planning/ROADMAP.md', '/.claude/launch.json', '/.env', '/%2egit/config']) {
    const res = await fetch(base + p);
    assert.notEqual(res.status, 200, p);
    assert.ok([403, 404].includes(res.status), `${p} gave ${res.status}`);
  }
});

test('static serving only answers the Dockerfile allowlist, even when STATIC_DIR is a whole repo checkout', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'emm-allow-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const files = {
    'index.html': '<h1>home</h1>', 'about.html': 'about', 'favicon.svg': '<svg/>', 'robots.txt': 'x', 'sitemap.xml': '<x/>',
    'css/styles.min.css': 'a{}', 'js/script.min.js': '1', 'images/logo.png': 'png',
    'booking-api/google-sa.json': 'FAKE', 'booking-api/server.js': 'FAKE', 'booking-api/bookings.db': 'FAKE',
    'docs/LAUNCH.md': 'FAKE', '_partials/nav.html': 'FAKE', 'site.config.json': 'FAKE', 'Dockerfile': 'FAKE', 'notes.txt': 'FAKE',
  };
  for (const [rel, body] of Object.entries(files)) {
    mkdirSync(join(dir, rel, '..'), { recursive: true });
    writeFileSync(join(dir, rel), body);
  }
  mock.method(console, 'warn', () => {});
  t.after(() => mock.restoreAll());
  const stubs = makeStubs();
  const { app } = createApp({
    db: openDb(':memory:'),
    catalog: CATALOG,
    env: { STATIC_DIR: dir, SITE_ORIGIN: 'http://site.test', API_BASE_URL: 'http://api.test' },
    calendar: stubs.calendar,
    mailer: stubs.mailer,
  });
  const server = app.listen(0);
  await once(server, 'listening');
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;

  for (const p of ['/', '/index.html', '/about.html', '/favicon.svg', '/robots.txt', '/sitemap.xml', '/css/styles.min.css', '/js/script.min.js', '/images/logo.png']) {
    assert.equal((await fetch(base + p)).status, 200, p);
  }
  for (const p of ['/booking-api/google-sa.json', '/booking-api/server.js', '/booking-api/bookings.db', '/docs/LAUNCH.md', '/_partials/nav.html', '/site.config.json', '/Dockerfile', '/notes.txt', '/%62ooking-api/google-sa.json', '/css/..%2fbooking-api/google-sa.json']) {
    assert.equal((await fetch(base + p)).status, 404, p);
  }
  assert.equal((await fetch(`${base}/api/config`)).status, 200, 'API routes stay mounted ahead of the static layer');
});

const read = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
const root = fileURLToPath(new URL('../', import.meta.url));
const dockerfile = read('Dockerfile');
const lines = dockerfile.split('\n').map((l) => l.trim());

test('Dockerfile runs as node in production mode with an owned /data', () => {
  assert.ok(lines.includes('USER node'));
  assert.ok(lines.some((l) => /^ENV\b.*\bNODE_ENV=production\b/.test(l)));
  assert.match(dockerfile, /mkdir -p \/data && chown node:node \/data(\s|$)/);
  assert.doesNotMatch(dockerfile, /chown -R[^\n]*\/app/, 'recursive chown of /app doubles the node_modules layer');
  const npmCi = lines.findIndex((l) => /^RUN npm ci\b/.test(l));
  assert.ok(npmCi >= 0 && npmCi < lines.findIndex((l) => l === 'USER node'));
  const idx = (re) => lines.findIndex((l) => re.test(l));
  assert.ok(idx(/^USER node$/) < idx(/^CMD /));
});

test('Dockerfile keeps the bookings database on the /data volume', () => {
  assert.ok(lines.some((l) => /^ENV\b.*\bDB_PATH=\/data\/bookings\.db(\s|$)/.test(l)));
});

test('Dockerfile copies an explicit allowlist, not the whole repo', () => {
  assert.doesNotMatch(dockerfile, /rm -rf/);
  const copies = lines.filter((l) => l.startsWith('COPY '));
  assert.ok(copies.length > 0);
  for (const l of copies) {
    const toks = l.split(/\s+/).slice(1).filter((x) => !x.startsWith('--'));
    const sources = toks.slice(0, -1);
    assert.ok(sources.length > 0);
    for (const s of sources) {
      assert.notEqual(s, '.', `whole-repo copy: ${l}`);
      if (s.includes('*') || s.startsWith('booking-api/')) continue;
      assert.ok(existsSync(join(root, s)), `COPY source missing from repo: ${s}`);
    }
  }
});

test('.dockerignore excludes planning, tooling and secrets', () => {
  const ign = read('.dockerignore').split('\n').map((l) => l.trim());
  for (const e of ['.planning', '.claude', '.gsd', '*.md', '.git', 'booking-api/.env', 'booking-api/google-sa.json', 'node_modules']) {
    assert.ok(ign.includes(e), `missing ${e}`);
  }
});

test('compose pins NODE_ENV=production under environment so env_file cannot override it', () => {
  const compose = read('docker-compose.casaos.yml');
  assert.match(compose, /^ {4}environment:\n(?: {6}\S.*\n)*? {6}NODE_ENV: production$/m);
});

test('.dockerignore also excludes nested env files, keys, tests and OS junk', () => {
  const ign = read('.dockerignore').split('\n').map((l) => l.trim());
  for (const e of ['**/.env', '**/.env.*', '**/*.pem', '**/google-sa*.json', 'booking-api/*.test.js', 'booking-api/testkit.js', '**/.DS_Store', '**/*.md']) {
    assert.ok(ign.includes(e), `missing ${e}`);
  }
  // Runtime files the server imports or reads must never be ignored.
  for (const f of ['server.js', 'config.js', 'db.js', 'slots.js', 'calendar.js', 'payhere.js', 'mailer.js', 'contact.js', 'practitioners.js', 'jobs.js', 'catalog.json', 'package.json', 'package-lock.json']) {
    assert.ok(!ign.some((e) => e === `booking-api/${f}` || e === f), `runtime file ignored: ${f}`);
  }
});

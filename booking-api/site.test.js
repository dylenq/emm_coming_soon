// SEO regression tests: canonical/og:url on every page, sitemap, robots Sitemap line, sync.py idempotence, and static-image allowlist.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (f) => readFileSync(join(root, f), 'utf8');
const config = JSON.parse(read('site.config.json'));
const siteUrl = (process.env.SITE_URL || config.siteUrl).replace(/\/+$/, '');
const pages = readdirSync(root).filter((f) => f.endsWith('.html'));
const NOINDEX = ['booking-confirmed.html', 'booking-cancelled.html', 'journal-instructions.html'];
const urlFor = (base, p) => (p === 'index.html' ? `${base}/` : `${base}/${p}`);

test('every root page has exactly one canonical and og:url from the configured domain', () => {
  assert.equal(pages.length, 27);
  for (const p of pages) {
    const src = read(p);
    const canon = [...src.matchAll(/<link rel="canonical" href="([^"]*)"/g)];
    const og = [...src.matchAll(/<meta property="og:url" content="([^"]*)"/g)];
    assert.equal(canon.length, 1, `${p} canonical count`);
    assert.equal(og.length, 1, `${p} og:url count`);
    assert.equal(canon[0][1], urlFor(siteUrl, p), `${p} canonical href`);
    assert.equal(og[0][1], canon[0][1], `${p} og:url matches canonical`);
  }
});

test('non-public pages carry exactly one meta robots noindex', () => {
  for (const p of NOINDEX) {
    assert.equal((read(p).match(/<meta name="robots" content="noindex" \/>/g) || []).length, 1, p);
  }
});

test('sitemap.xml lists exactly the public pages', () => {
  const locs = [...read('sitemap.xml').matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]);
  const expected = pages.filter((p) => !NOINDEX.includes(p)).map((p) => urlFor(siteUrl, p));
  assert.equal(locs.length, 24);
  assert.equal(new Set(locs).size, locs.length);
  assert.deepEqual([...locs].sort(), expected.sort());
});

test('robots.txt has one Sitemap line and keeps Disallow /_partials/', () => {
  const lines = read('robots.txt').split('\n');
  assert.equal(lines.filter((l) => l.startsWith('Sitemap:')).length, 1);
  assert.ok(lines.includes(`Sitemap: ${siteUrl}/sitemap.xml`));
  assert.ok(lines.includes('Disallow: /_partials/'));
});

test('sync.py honours SITE_URL, is idempotent and rejects invalid origins', (t) => {
  if (spawnSync('python3', ['--version']).error) return t.skip('python3 not available');
  const tmp = mkdtempSync(join(tmpdir(), 'emm-sync-'));
  t.after(() => rmSync(tmp, { recursive: true, force: true }));
  for (const f of [...pages, 'robots.txt', 'site.config.json']) cpSync(join(root, f), join(tmp, f));
  cpSync(join(root, '_partials'), join(tmp, '_partials'), { recursive: true });
  const files = () => [...pages, 'sitemap.xml', 'robots.txt'];
  const snap = () => Object.fromEntries(files().map((f) => [f, readFileSync(join(tmp, f), 'utf8')]));
  const run = (url) => spawnSync('python3', [join(tmp, '_partials', 'sync.py')], { cwd: tmp, env: { ...process.env, SITE_URL: url } });

  const first = run('https://override.test/');
  assert.equal(first.status, 0, String(first.stderr));
  const after1 = snap();
  assert.match(after1['index.html'], /<link rel="canonical" href="https:\/\/override\.test\/" \/>/);
  assert.match(after1['about.html'], /<link rel="canonical" href="https:\/\/override\.test\/about\.html" \/>/);
  assert.match(after1['sitemap.xml'], /<loc>https:\/\/override\.test\/about\.html<\/loc>/);
  assert.match(after1['robots.txt'], /^Sitemap: https:\/\/override\.test\/sitemap\.xml$/m);

  assert.equal(run('https://override.test/').status, 0);
  assert.deepEqual(snap(), after1);

  for (const bad of ['javascript:alert(1)', 'https://a.test/path']) {
    const r = run(bad);
    assert.notEqual(r.status, 0, bad);
    assert.deepEqual(snap(), after1, `${bad} must not change files`);
  }
});

test('sync.py ACTIVE_MAP has no entry for a missing page', () => {
  const block = read('_partials/sync.py').match(/ACTIVE_MAP = \{([\s\S]*?)\n\}/)[1];
  const keys = [...block.matchAll(/"([^"]+\.html)":/g)].map((m) => m[1]);
  assert.ok(keys.length > 0);
  for (const k of keys) assert.ok(existsSync(join(root, k)), `${k} does not exist`);
});

test('Dockerfile copies sitemap.xml in the static allowlist and nothing sensitive', () => {
  const docker = read('Dockerfile');
  const line = docker.split('\n').find((l) => l.startsWith('COPY') && l.includes('*.html'));
  assert.ok(line, 'static allowlist COPY line');
  assert.match(line, /--chown=node:node/);
  assert.ok(line.split(/\s+/).includes('sitemap.xml'));
  assert.ok(line.trim().endsWith('/app/public/'));
  assert.doesNotMatch(docker, /site\.config\.json|_partials/);
});

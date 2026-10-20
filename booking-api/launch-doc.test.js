// Regression test for docs/LAUNCH.md: section order, env table coverage, required commands, no secret-shaped strings.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { REQUIRED_ENV } from './config.js';

const doc = readFileSync(new URL('../docs/LAUNCH.md', import.meta.url), 'utf8');

const SECTIONS = [
  'Prerequisites',
  'Domain',
  'Production env',
  'Host prep',
  'Secret rotation',
  'Google Calendar sharing',
  'Catalog data and doc.lk links',
  'Deploy',
  'Smoke test (sandbox)',
  'PayHere sandbox to live',
  'Rollback',
];

test('LAUNCH.md has the 11 numbered sections in order', () => {
  const headings = [...doc.matchAll(/^## (\d+)\. (.+)$/gm)].map((m) => [Number(m[1]), m[2].trim()]);
  assert.deepEqual(headings, SECTIONS.map((t, i) => [i + 1, t]));
});

test('env table has a row for every required and extra variable', () => {
  const start = doc.indexOf('## 3. ');
  const end = doc.indexOf('## 4. ');
  const section = doc.slice(start, end);
  const names = [
    ...REQUIRED_ENV,
    'GOOGLE_SERVICE_ACCOUNT_JSON',
    'PAYHERE_MERCHANT_ID',
    'PAYHERE_MERCHANT_SECRET',
    'PAYHERE_SANDBOX',
    'TRUST_PROXY',
    'DB_PATH',
    'TZ',
  ];
  for (const name of names) {
    assert.ok(new RegExp(`^\\| ${name} \\|`, 'm').test(section), `missing table row for ${name}`);
  }
});

test('LAUNCH.md mentions the key links, commands and flags', () => {
  for (const s of [
    'CLIENT-ACTIONS.md',
    'python3 _partials/sync.py',
    'node booking-api/check-catalog.js',
    'docker compose -f docker-compose.casaos.yml up -d --build',
    'config error:',
    'node booking-api/smoke.js',
    '--book',
    '--send-contact',
  ]) {
    assert.ok(doc.includes(s), `missing: ${s}`);
  }
});

test('LAUNCH.md contains no secret-shaped strings', () => {
  assert.doesNotMatch(doc, /@[a-z0-9-]+\.iam\.gserviceaccount\.com/i);
  assert.doesNotMatch(doc, /\b[0-9a-f]{32}\b/i);
  assert.doesNotMatch(doc, /-----BEGIN/);
  assert.doesNotMatch(doc, /[a-z0-9._-]+@(gmail|googlemail|yahoo|hotmail|outlook)\.com/i);
});

test('LAUNCH.md states the exact PAYHERE_SANDBOX rule', () => {
  const row = doc.split('\n').find((l) => l.startsWith('| PAYHERE_SANDBOX |'));
  assert.ok(row);
  assert.match(row, /exact lowercase value `false`/);
  for (const v of ['False', '0']) assert.ok(row.includes(`\`${v}\``), `row must name ${v} as staying in sandbox`);
  assert.match(row, /[Uu]nset/);
});

test('LAUNCH.md describes the smoke output: FAIL lines, SKIP is not a failure, summary line', () => {
  assert.match(doc, /no line starts with `FAIL`/);
  assert.match(doc, /`N passed, M failed`/);
  assert.match(doc, /`SKIP`[^\n]*is not a failure/);
  assert.doesNotMatch(doc, /every line is PASS/);
});

test('LAUNCH.md backs up the database before deploy and rolls back without a detached HEAD', () => {
  const deploy = doc.slice(doc.indexOf('## 8. '), doc.indexOf('## 9. '));
  assert.match(deploy, /Back up `\/data\/bookings\.db`/);
  assert.ok(deploy.indexOf('Back up') < deploy.indexOf('up -d --build'), 'backup must come before the deploy command');
  const rollback = doc.slice(doc.indexOf('## 11. '));
  assert.doesNotMatch(rollback, /git checkout <previous-commit>/);
  assert.match(rollback, /git switch -c rollback-/);
  assert.match(rollback, /previous image tag/);
  assert.match(rollback, /restore the pre-deploy backup/);
});

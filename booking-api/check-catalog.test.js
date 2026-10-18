// Tests for the missing-data report (check-catalog.js): both renderers, the privacy rule and a run of the real command line.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { FIELD_HELP, renderText, renderMarkdown } from './check-catalog.js';
import { ONLINE_FIELDS, catalogReport } from './practitioners.js';
import { CATALOG, MIXED_CATALOG } from './testkit.js';
import { loadCatalog } from './server.js';

const HEADER = 'Practitioner data check (field names and status only; values stay in booking-api/catalog.json)';
const EMPTY = 'No practitioners found in booking-api/catalog.json.';
const ADDRESS_OR_LINK = /@|https?:\/\//i;

const lines = (md) => md.split('\n');
// One practitioner's block of the text report: its lines up to the next blank line.
const block = (text, id) => text.split('\n\n').find((b) => b.startsWith(`${id} - `));
// One practitioner's part of the markdown checklist: from its ### heading to the next heading.
const section = (md, id) => md.split('\n### ').find((s) => s.startsWith(`${id} - `))?.split('\n## ')[0];
const bullets = (md, id) => section(md, id).split('\n').filter((l) => l.startsWith('- '));

test('text report lists each practitioner in catalog order with online status, missing fields and in-person status', () => {
  const text = renderText(catalogReport(MIXED_CATALOG));
  assert.ok(text.startsWith(`${HEADER}\n\n`));
  assert.ok(text.endsWith('\n\n2 of 6 practitioners bookable online, 2 of 6 with an in-person link.\n'));
  // catalog order, which is not alphabetical here
  const ids = text.split('\n\n').slice(1, -1).map((b) => b.split(' - ')[0]);
  assert.deepEqual(ids, Object.keys(MIXED_CATALOG));
  assert.equal(block(text, 'both'), 'both - Both Options\n  online:    bookable\n  in person: available');
  assert.equal(block(text, 'online-only'), 'online-only - Online Only\n  online:    bookable\n  in person: not available (doc.lk link not set)');
  assert.equal(block(text, 'in-person-only'), 'in-person-only - In Person Only\n  online:    not bookable (missing: calendarId)\n  in person: available');
  assert.equal(block(text, 'neither'), 'neither - Neither Option\n  online:    not bookable (missing: calendarId)\n  in person: not available (doc.lk link not set)');
  assert.equal(block(text, 'flagged'), 'flagged - Flagged Prices\n  online:    not bookable (missing: prices)\n  in person: not available (doc.lk link not set)');
  assert.equal(block(text, 'no-sessions'), 'no-sessions - No Sessions\n  online:    not bookable (missing: sessions, prices)\n  in person: not available (doc.lk link not set)');
});

test('markdown checklist has the fill-in table, a status row and checkbox lines per practitioner', () => {
  const md = renderMarkdown(catalogReport(MIXED_CATALOG));
  assert.ok(md.endsWith('\n') && !md.endsWith('\n\n'));
  assert.equal(md, renderMarkdown(catalogReport(MIXED_CATALOG))); // deterministic
  assert.ok(!/\b\d{4}-\d{2}-\d{2}\b/.test(md), 'the checklist must not carry a date');
  for (const heading of ['# Practitioner data checklist', '## What each practitioner needs', '## Status', '## Per-practitioner checklist']) {
    assert.ok(lines(md).includes(heading), heading);
  }
  assert.ok(!lines(md).includes('## Warnings'));
  assert.ok(md.includes('node booking-api/check-catalog.js --markdown'));
  assert.ok(md.includes('.planning/phases/02-practitioners-booking-choice/CHECKLIST.md'));
  // fill-in table: one row per online field in the fixed order, then docUrl and placeholder
  assert.ok(lines(md).includes('| Field | What to provide | Needed for |'));
  const needs = md.split('\n## What each practitioner needs\n')[1].split('\n## Status')[0].split('\n').filter((l) => l.startsWith('| ') && !l.startsWith('| Field ') && !l.startsWith('| ---'));
  assert.deepEqual(needs.map((l) => l.split(' | ')[0].slice(2)), [...ONLINE_FIELDS, 'docUrl', 'placeholder']);
  for (const f of ONLINE_FIELDS) assert.ok(lines(md).includes(`| ${f} | ${FIELD_HELP[f]} | Online |`), f);
  assert.ok(lines(md).includes(`| docUrl | ${FIELD_HELP.docUrl} | In person (optional) |`));
  assert.ok(lines(md).includes(`| placeholder | ${FIELD_HELP.placeholder} | Bookkeeping |`));
  // status rows
  assert.ok(lines(md).includes('| Practitioner | Online | In person | Still missing for online |'));
  assert.ok(lines(md).includes('| both | yes | yes | - |'));
  assert.ok(lines(md).includes('| neither | no | no | calendarId |'));
  assert.ok(lines(md).includes('| no-sessions | no | no | sessions, prices |'));
  // checkbox lines under the right practitioner, headings in catalog order
  assert.deepEqual(lines(md).filter((l) => l.startsWith('### ')), Object.entries(MIXED_CATALOG).map(([id, p]) => `### ${id} - ${p.name}`));
  assert.ok(lines(md).includes('### both - Both Options') && lines(md).includes('### no-sessions - No Sessions'));
  assert.ok(bullets(md, 'flagged').includes('- [ ] prices - placeholder (flagged)'));
  assert.ok(bullets(md, 'both').includes('- [x] calendarId'));
  assert.ok(bullets(md, 'neither').includes('- [ ] calendarId - missing or invalid'));
  assert.ok(bullets(md, 'both').includes('- [x] docUrl (optional) - set; the In person option is on'));
  assert.ok(bullets(md, 'online-only').includes('- [ ] docUrl (optional) - not set; the In person option stays hidden'));
  assert.ok(bullets(md, 'in-person-only').includes('- [x] docUrl (optional) - set; the In person option is on'));
});

test('a practitioner with one missing field, none or all renders correctly, and the optional link is never an error', () => {
  const catalog = {
    ...MIXED_CATALOG,
    junk: {}, // every online field missing
    rejected: { ...CATALOG.nimethri, calendarId: 'rejected@example.test', docUrl: 'http://doc.lk/fixture' },
    badflag: { ...CATALOG.nimethri, calendarId: 'badflag@example.test', placeholder: 'prices' },
  };
  const report = catalogReport(catalog);
  const text = renderText(report);
  const md = renderMarkdown(report);
  const everything = ONLINE_FIELDS.join(', ');

  // one missing (flagged), none, and all missing
  assert.ok(block(text, 'flagged').includes('(missing: prices)'));
  assert.ok(lines(md).includes('| flagged | no | no | prices |'));
  assert.deepEqual(bullets(md, 'flagged'), [
    ...ONLINE_FIELDS.filter((f) => f !== 'prices').map((f) => `- [x] ${f}`),
    '- [ ] prices - placeholder (flagged)',
    '- [ ] docUrl (optional) - not set; the In person option stays hidden',
  ]);
  assert.ok(block(text, 'both').includes('  online:    bookable'));
  assert.ok(lines(md).includes('| both | yes | yes | - |'));
  assert.deepEqual(bullets(md, 'both'), [...ONLINE_FIELDS.map((f) => `- [x] ${f}`), '- [x] docUrl (optional) - set; the In person option is on']);
  assert.ok(block(text, 'junk').includes(`(missing: ${everything})`));
  assert.ok(lines(md).includes(`| junk | no | no | ${everything} |`));
  assert.deepEqual(bullets(md, 'junk'), [...ONLINE_FIELDS.map((f) => `- [ ] ${f} - missing or invalid`), '- [ ] docUrl (optional) - not set; the In person option stays hidden']);

  // bookable online without a doc.lk link: the In person option is "not set", never an error
  assert.ok(block(text, 'online-only').includes('  in person: not available (doc.lk link not set)'));
  assert.ok(!block(text, 'online-only').includes('rejected'));
  assert.ok(lines(md).includes('| online-only | yes | no | - |'));
  assert.ok(!section(md, 'online-only').includes('rejected'));
  // a link that fails the doc.lk vetting is reported as rejected, in both outputs
  assert.ok(block(text, 'rejected').includes('  in person: not available (doc.lk link rejected: it must be an https link on doc.lk)'));
  assert.ok(bullets(md, 'rejected').includes('- [ ] docUrl (optional) - rejected: it must be an https link on doc.lk'));
  assert.ok(lines(md).includes('| rejected | yes | no | - |'));

  // a malformed placeholder list is reported as such, after the seven fields
  assert.ok(block(text, 'badflag').includes('(missing: placeholder)'));
  assert.ok(lines(md).includes('| badflag | no | no | placeholder |'));
  assert.deepEqual(bullets(md, 'badflag'), [
    ...ONLINE_FIELDS.map((f) => `- [x] ${f}`),
    '- [ ] placeholder - the list must contain only the field names from the table above',
    '- [ ] docUrl (optional) - not set; the In person option stays hidden',
  ]);
  assert.ok(!bullets(md, 'both').some((l) => l.includes('placeholder')));
  // the summary line counts what the blocks show
  // bookable online: both, online-only and rejected; with a valid link: both and in-person-only
  assert.ok(text.endsWith('\n\n3 of 9 practitioners bookable online, 2 of 9 with an in-person link.\n'));
});

test('an empty catalog prints No practitioners found and exits 0', () => {
  for (const empty of [{}, undefined, null, []]) {
    const report = catalogReport(empty);
    assert.deepEqual(report, []);
    const text = renderText(report);
    const md = renderMarkdown(report);
    assert.ok(text.startsWith(`${HEADER}\n\n${EMPTY}\n`), 'text');
    assert.ok(text.endsWith('\n0 of 0 practitioners bookable online, 0 of 0 with an in-person link.\n'), 'text summary');
    assert.ok(md.includes(EMPTY), 'markdown');
    assert.ok(lines(md).includes('# Practitioner data checklist'));
    assert.ok(!lines(md).some((l) => l.startsWith('### ')) && !lines(md).includes('## Warnings'));
  }
});

test('shared calendars are listed as a warning in the report and the checklist, placeholders are not', () => {
  const same = { a: { ...CATALOG.nimethri, calendarId: 'Shared@Example.test' }, b: { ...CATALOG.nimethri, calendarId: 'shared@example.test' } };
  const text = renderText(catalogReport(same));
  const md = renderMarkdown(catalogReport(same));
  assert.ok(block(text, 'a').endsWith('\n  warning:   shares its calendar ID with b'));
  assert.ok(block(text, 'b').endsWith('\n  warning:   shares its calendar ID with a'));
  assert.ok(lines(md).includes('## Warnings'));
  assert.equal(lines(md).filter((l) => l.startsWith('- ') && l.endsWith('share one calendar ID')).length, 1);
  assert.ok(lines(md).includes('- a, b share one calendar ID'));
  assert.equal(md.slice(md.indexOf('## Warnings')), '## Warnings\n\n- a, b share one calendar ID\n'); // last section
  // a group of three is one bullet, and an unrelated practitioner is not in it
  const three = {
    a: { ...CATALOG.nimethri, calendarId: 'one@example.test' }, b: { ...CATALOG.nimethri, calendarId: 'ONE@example.test' },
    c: { ...CATALOG.nimethri, calendarId: 'One@Example.test' }, d: { ...CATALOG.nimethri, calendarId: 'two@example.test' },
  };
  const md3 = renderMarkdown(catalogReport(three));
  assert.equal(lines(md3).filter((l) => l.endsWith('share one calendar ID')).length, 1);
  assert.ok(lines(md3).includes('- a, b, c share one calendar ID'));
  assert.ok(!block(renderText(catalogReport(three)), 'd').includes('warning:'));
  // two REPLACE placeholders and a flagged calendar do not warn
  const flaggedTwice = { x: { ...CATALOG.nimethri, calendarId: 'same@example.test', placeholder: ['calendarId'] }, y: { ...CATALOG.nimethri, calendarId: 'same@example.test', placeholder: ['calendarId'] } };
  for (const catalog of [MIXED_CATALOG, flaggedTwice]) {
    assert.ok(!renderText(catalogReport(catalog)).includes('warning:'));
    assert.ok(!lines(renderMarkdown(catalogReport(catalog))).includes('## Warnings'));
  }
});

test('neither renderer prints a calendar ID, an email address or a link', () => {
  const secrets = {
    s1: {
      ...CATALOG.nimethri, calendarId: 'secret-cal@example.test', docUrl: 'https://doc.lk/secret-slug',
      hours: { 2: ['07:07', '18:18'] }, sessions: { 'secret-session': { label: 'Secret label', minutes: 61, priceLKR: 98765 } },
    },
    s2: { ...CATALOG.nimethri, calendarId: 'other-secret@example.test', docUrl: 'https://evil.example/doctors/x', placeholder: ['hours'] },
  };
  const report = catalogReport(secrets);
  assert.equal(report[0].online, true); // the secret values belong to a practitioner that is shown as bookable
  for (const output of [renderText(report), renderMarkdown(report)]) {
    for (const value of ['secret-cal', 'other-secret', 'example.test', 'secret-slug', 'evil.example', '07:07', 'Secret label', 'secret-session', '98765']) {
      assert.ok(!output.includes(value), `a catalog value (${value}) reached the output`);
    }
    assert.ok(!ADDRESS_OR_LINK.test(output), 'an address or a link reached the output');
  }
  // the fixed help text and the fixture catalogs are clean too
  for (const catalog of [MIXED_CATALOG, {}]) {
    for (const output of [renderText(catalogReport(catalog)), renderMarkdown(catalogReport(catalog))]) assert.ok(!ADDRESS_OR_LINK.test(output));
  }
  for (const help of Object.values(FIELD_HELP)) assert.ok(!ADDRESS_OR_LINK.test(help) && !help.includes('|'), help);
});

test('node booking-api/check-catalog.js prints the real catalog without any value and exits 0', () => {
  const script = fileURLToPath(new URL('./check-catalog.js', import.meta.url));
  const real = loadCatalog();
  for (const args of [[], ['--markdown']]) {
    const result = spawnSync(process.execPath, [script, ...args], { encoding: 'utf8', timeout: 20000 });
    const label = args.join(' ') || 'text';
    assert.equal(result.status, 0, `${label}: exit ${result.status} (${result.signal}): ${result.stderr}`);
    for (const [id, pro] of Object.entries(real)) {
      assert.ok(result.stdout.includes(id), `${label}: ${id} is missing from the output`);
      // the values are read from the file at run time, so this test never holds one
      for (const value of [pro.calendarId, pro.docUrl]) {
        if (typeof value === 'string' && value !== '') assert.ok(!result.stdout.includes(value), `${label}: a value of ${id} reached the output`);
      }
    }
    assert.ok(!ADDRESS_OR_LINK.test(result.stdout), `${label}: an address or a link reached the output`);
    if (args.length === 0) assert.ok(result.stdout.startsWith(`${HEADER}\n`));
    else assert.ok(result.stdout.startsWith('# Practitioner data checklist\n'));
  }
});

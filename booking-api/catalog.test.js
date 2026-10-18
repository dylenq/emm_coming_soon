// Guards for the real booking-api/catalog.json, so a typo in a hand edit fails the suite instead of silently opening or hiding booking.
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { openDb } from './db.js';
import { createApp, loadCatalog } from './server.js';
import { makeStubs } from './testkit.js';
import { missingOnline, isOnlineBookable, inPersonUrl } from './practitioners.js';

const ENV = { PAYHERE_MERCHANT_ID: 'M1', PAYHERE_MERCHANT_SECRET: 'sec', SITE_ORIGIN: 'http://site.test', API_BASE_URL: 'http://api.test' };
const isPlain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

// Every test reads the real file (never a copy), so these checks keep guarding it as real data arrives.
test('catalog.json: every practitioner has a slug id, a name and a sessions object', () => {
  const real = loadCatalog();
  assert.ok(Object.keys(real).length > 0, 'the catalog lists no practitioner');
  for (const [id, pro] of Object.entries(real)) {
    assert.match(id, /^[a-z0-9-]+$/, `practitioner id ${id} must be a lower-case slug`);
    assert.ok(isPlain(pro), `${id}: the entry must be an object`);
    assert.ok(typeof pro.name === 'string' && pro.name.trim() !== '', `${id}: name must be a non-blank string`);
    // A missing sessions key breaks GET /api/catalog and the post-payment handlers; an empty object is fine.
    assert.ok(isPlain(pro.sessions), `${id}: sessions must be an object, even when empty`);
  }
});

test('catalog.json: the first practitioner keeps a session with a numeric price', () => {
  // The entry-module test in server.test.js seeds its booking rows from the first practitioner's sessions.
  const first = Object.values(loadCatalog())[0];
  assert.ok(isPlain(first?.sessions), 'the first practitioner has no sessions object');
  const prices = Object.values(first.sessions).map((s) => s?.priceLKR);
  assert.ok(prices.some((p) => typeof p === 'number'), 'the first practitioner needs at least one session with a numeric priceLKR');
});

test('catalog.json: placeholder lists use known field names and docUrl values pass the doc.lk vetting', () => {
  for (const [id, pro] of Object.entries(loadCatalog())) {
    // An unknown name or a non-list in placeholder fails closed in the rule, which would hide booking without a clear reason.
    assert.ok(!missingOnline(pro).includes('placeholder'), `${id}: placeholder must be a list of known field names`);
    // A malformed link would otherwise silently hide the In person option.
    if (pro.docUrl !== undefined && pro.docUrl !== null) assert.notEqual(inPersonUrl(pro), null, `${id}: docUrl must be an https link on doc.lk`);
  }
});

test('catalog.json: an entry with a REPLACE calendar ID is never online-bookable', () => {
  for (const [id, pro] of Object.entries(loadCatalog())) {
    if (typeof pro.calendarId === 'string' && pro.calendarId.toUpperCase().startsWith('REPLACE@')) {
      assert.equal(isOnlineBookable(pro), false, `${id}: a REPLACE calendar ID must keep online booking off`);
    }
  }
});

test('catalog.json: the top-level note carries no address or link', () => {
  const file = JSON.parse(readFileSync(new URL('./catalog.json', import.meta.url), 'utf8'));
  assert.equal(typeof file._note, 'string', 'the top-level _note must be a string');
  assert.ok(!file._note.includes('@'), 'the note must not contain an email address or calendar ID');
  assert.ok(!/https?:\/\//i.test(file._note), 'the note must not contain a link');
});

test('GET /api/catalog on the real catalog never exposes a calendar ID', async (t) => {
  const real = loadCatalog();
  const stubs = makeStubs();
  const { app } = createApp({ db: openDb(':memory:'), catalog: real, env: ENV, calendar: stubs.calendar, mailer: stubs.mailer });
  const server = app.listen(0);
  await once(server, 'listening');
  t.after(() => server.close());
  const res = await fetch(`http://127.0.0.1:${server.address().port}/api/catalog`);
  assert.equal(res.status, 200);
  const text = await res.text();
  // The calendar IDs are read from the file at run time, so this test never holds one.
  for (const [id, pro] of Object.entries(real)) {
    if (typeof pro.calendarId === 'string' && pro.calendarId !== '') assert.ok(!text.includes(pro.calendarId), `the calendar ID of ${id} reached GET /api/catalog`);
  }
  const entries = JSON.parse(text);
  assert.deepEqual(entries.map((e) => e.id), Object.keys(real));
  for (const entry of entries) {
    assert.deepEqual(Object.keys(entry).sort(), ['docUrl', 'id', 'inPerson', 'name', 'online', 'sessions'], `${entry.id}: unexpected public keys`);
    // Not asserted as a fixed value, so later data edits stay valid: whoever is not online-bookable publishes no sessions or prices.
    if (!entry.online) assert.deepEqual(entry.sessions, [], `${entry.id}: sessions must be empty while online booking is off`);
  }
});

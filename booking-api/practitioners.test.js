import test from 'node:test';
import assert from 'node:assert/strict';
import { ONLINE_FIELDS, missingOnline, isOnlineBookable, inPersonUrl, publicEntry, catalogReport, catalogWarnings } from './practitioners.js';
import { CATALOG, MIXED_CATALOG } from './testkit.js';

// A complete entry (obviously fake values). Each test varies one field by spreading.
const ok = { ...CATALOG.nimethri };
const without = (key) => {
  const copy = { ...ok };
  delete copy[key];
  return copy;
};
const session = { label: 'Online session (60 min)', minutes: 60, priceLKR: 4000 };

test('a complete entry has nothing missing and is online-bookable', () => {
  assert.deepEqual(missingOnline(ok), []);
  assert.equal(isOnlineBookable(ok), true);
  for (const id of ['both', 'online-only']) {
    assert.deepEqual(missingOnline(MIXED_CATALOG[id]), [], id);
    assert.equal(isOnlineBookable(MIXED_CATALOG[id]), true, id);
  }
});

test('placeholder calendar IDs are rejected, real IDs that merely contain "replace" are not', () => {
  for (const calendarId of ['REPLACE@group.calendar.google.com', 'replace@x.lk', 'Replace-Me@x.lk', 'replace1@x.lk', 'rEpLaCe@x.lk']) {
    assert.deepEqual(missingOnline({ ...ok, calendarId }), ['calendarId'], calendarId);
  }
  for (const calendarId of ['replacements@clinic.example.test', 'Replacements@Clinic.Example.Test', 'a.replace@x.lk']) {
    assert.deepEqual(missingOnline({ ...ok, calendarId }), [], calendarId);
  }
});

test('calendar IDs must be a single address without spaces', () => {
  const bad = ['no-at-sign', ' a@x.lk', 'a@x.lk ', 'a b@x.lk', 'a@x .lk', 'a@b@x.lk', '@x.lk', 'a@', '', 42, null];
  for (const calendarId of bad) assert.deepEqual(missingOnline({ ...ok, calendarId }), ['calendarId'], String(calendarId));
  assert.deepEqual(missingOnline(without('calendarId')), ['calendarId']);
});

test('hours must be valid HH:MM windows with the close after the open on weekday keys 0 to 6', () => {
  const bad = [
    {},
    { 1: ['09:00', '09:00'] }, // close equals open
    { 1: ['17:00', '09:00'] }, // close before open
    { 7: ['09:00', '17:00'] }, // not a weekday
    { 1: ['9:00', '17:00'] },
    { 1: ['09:00', '24:00'] },
    { 1: ['09:00'] },
    { 1: '09:00-17:00' },
    [['09:00', '17:00']], // an array instead of an object
    { 1: ['09:00', '17:00'], 7: ['09:00', '17:00'] }, // one valid weekday plus one invalid
    { 1: ['09:00', '17:00'], 2: ['17:00', '09:00'] },
    null,
    'Mon-Fri',
  ];
  for (const hours of bad) assert.deepEqual(missingOnline({ ...ok, hours }), ['hours'], JSON.stringify(hours));
  assert.deepEqual(missingOnline(without('hours')), ['hours']);
  // a 60-minute session that ends exactly at the close is fine, and numeric keys in an object literal are weekday strings
  assert.deepEqual(missingOnline({ ...ok, hours: { 1: ['09:00', '10:00'] } }), []);
  assert.deepEqual(missingOnline({ ...ok, hours: { 0: ['10:00', '12:00'], 6: ['10:00', '12:00'] } }), []);
});

test('buffer and notice must be finite numbers of at least 0, and zero is valid', () => {
  for (const field of ['bufferMin', 'minNoticeHours']) {
    assert.deepEqual(missingOnline(without(field)), [field]);
    for (const value of ['15', -1, null, NaN, Infinity, undefined]) {
      assert.deepEqual(missingOnline({ ...ok, [field]: value }), [field], `${field}=${String(value)}`);
    }
    assert.deepEqual(missingOnline({ ...ok, [field]: 0 }), [], `${field}=0`);
  }
});

test('sessions need a label, a whole number of minutes above 0 and a price above 0', () => {
  // no session at all: sessions and prices are both missing
  assert.deepEqual(missingOnline({ ...ok, sessions: {} }), ['sessions', 'prices']);
  assert.deepEqual(missingOnline(without('sessions')), ['sessions', 'prices']);
  assert.deepEqual(missingOnline({ ...ok, sessions: [session] }), ['sessions', 'prices']);
  // a broken session shape breaks "sessions" only
  const shapes = [{ ...session, label: '' }, { ...session, label: '   ' }, { ...session, minutes: 0 }, { ...session, minutes: 30.5 }, { ...session, minutes: '60' }];
  for (const bad of shapes) assert.deepEqual(missingOnline({ ...ok, sessions: { a: bad } }), ['sessions'], JSON.stringify(bad));
  // every session must be valid, not just the first
  assert.deepEqual(missingOnline({ ...ok, sessions: { a: session, b: { ...session, minutes: 0 } } }), ['sessions']);
  // a broken price breaks "prices" only
  const prices = [{ ...session, priceLKR: 0 }, { ...session, priceLKR: '4000' }, { ...session, priceLKR: -5 }, { ...session, priceLKR: Infinity }, { label: session.label, minutes: 60 }];
  for (const bad of prices) assert.deepEqual(missingOnline({ ...ok, sessions: { a: bad } }), ['prices'], JSON.stringify(bad));
});

test('name must be a non-blank string', () => {
  for (const name of ['', '   ', 5, null, undefined]) assert.deepEqual(missingOnline({ ...ok, name }), ['name'], String(name));
  assert.deepEqual(missingOnline(without('name')), ['name']);
  assert.deepEqual(missingOnline({ ...ok, name: 'Dr. José ගුණසේකර' }), []);
});

test('flagged placeholder fields count as missing; unknown or malformed flags fail closed', () => {
  assert.deepEqual(missingOnline({ ...ok, placeholder: ['prices'] }), ['prices']);
  assert.deepEqual(missingOnline({ ...ok, placeholder: ['calendarId', 'hours', 'prices'] }), ['calendarId', 'hours', 'prices']);
  // the report follows ONLINE_FIELDS order whatever the order in the list
  assert.deepEqual(missingOnline({ ...ok, placeholder: ['prices', 'hours', 'calendarId'] }), ['calendarId', 'hours', 'prices']);
  assert.deepEqual(missingOnline({ ...ok, placeholder: [] }), []);
  assert.deepEqual(missingOnline({ ...ok, placeholder: ['calendarID'] }), ['placeholder']);
  assert.deepEqual(missingOnline({ ...ok, placeholder: 'prices' }), ['placeholder']);
  assert.deepEqual(missingOnline({ ...ok, placeholder: [5] }), ['placeholder']);
  assert.deepEqual(missingOnline({ ...ok, placeholder: null }), ['placeholder']);
  // a valid name next to a typo is still honoured, and the malformed list is reported last
  assert.deepEqual(missingOnline({ ...ok, placeholder: ['prices', 'calendarID'] }), ['prices', 'placeholder']);
  for (const placeholder of [['calendarID'], 'prices', [5], null, {}]) {
    assert.equal(isOnlineBookable({ ...ok, placeholder }), false, JSON.stringify(placeholder));
  }
});

test('junk input returns every field instead of throwing', () => {
  for (const junk of [undefined, null, 'x', 5, [], {}]) {
    assert.deepEqual(missingOnline(junk), [...ONLINE_FIELDS], String(junk));
    assert.equal(isOnlineBookable(junk), false, String(junk));
  }
  // callers may modify the answer without touching the shared field list
  assert.doesNotThrow(() => missingOnline(undefined).push('extra'));
  assert.equal(ONLINE_FIELDS.length, 7);
  assert.ok(Object.isFrozen(ONLINE_FIELDS));
});

test('missing field names come back in one fixed order without duplicates', () => {
  const broken = { name: '', calendarId: 'REPLACE@x.lk', hours: {}, bufferMin: -1, minNoticeHours: -1, sessions: {}, placeholder: ['name', 'name', 'prices'] };
  assert.deepEqual(missingOnline(broken), [...ONLINE_FIELDS]);
  assert.deepEqual(missingOnline({ ...ok, sessions: { a: { ...session, priceLKR: 0 } }, name: '' }), ['name', 'prices']);
  assert.deepEqual(missingOnline({ ...ok, name: '', placeholder: ['name'] }), ['name']);
});

test('inPersonUrl accepts https doc.lk links and rejects everything else', () => {
  const url = (docUrl) => inPersonUrl({ ...ok, docUrl });
  assert.equal(url('https://doc.lk/x'), 'https://doc.lk/x');
  assert.equal(url('https://www.doc.lk/doctors/a'), 'https://www.doc.lk/doctors/a');
  assert.equal(url('  HTTPS://WWW.DOC.LK/Doctors/A  '), 'https://www.doc.lk/Doctors/A');
  assert.equal(url('https://doc.lk:443/x'), 'https://doc.lk/x'); // the default port is normalized away
  const rejected = [
    'http://doc.lk/x', 'javascript:alert(1)', '//doc.lk/x', 'doc.lk/x', 'https://notdoc.lk/x', 'https://doc.lk.evil.example/',
    'https://user:pw@doc.lk/', 'https://doc.lk:8443/', '', '   ', 42, null, undefined, ['https://doc.lk/x'],
  ];
  for (const docUrl of rejected) assert.equal(url(docUrl), null, String(docUrl));
  assert.equal(inPersonUrl(ok), null); // a missing docUrl
  assert.equal(inPersonUrl(undefined), null);
  assert.equal(inPersonUrl('https://doc.lk/x'), null); // not an entry
});

test('publicEntry exposes only id, name, online, inPerson, docUrl and sessions, and no sessions when not online', () => {
  const keys = ['docUrl', 'id', 'inPerson', 'name', 'online', 'sessions'];
  const bookable = publicEntry('both', MIXED_CATALOG.both);
  const gated = publicEntry('neither', MIXED_CATALOG.neither);
  assert.deepEqual(Object.keys(bookable).sort(), keys);
  assert.deepEqual(Object.keys(gated).sort(), keys);
  assert.equal(bookable.online, true);
  assert.equal(bookable.sessions.length, 1);
  for (const s of bookable.sessions) assert.deepEqual(Object.keys(s).sort(), ['id', 'label', 'minutes', 'priceLKR']);
  // a session carrying extra fields still publishes only the four
  const sneaky = publicEntry('x', { ...ok, sessions: { a: { ...session, calendarId: 'secret@example.test' } } });
  assert.deepEqual(Object.keys(sneaky.sessions[0]).sort(), ['id', 'label', 'minutes', 'priceLKR']);
  assert.deepEqual(gated.sessions, []);
  // a gated entry with a valid docUrl keeps it
  const inPerson = publicEntry('in-person-only', MIXED_CATALOG['in-person-only']);
  assert.equal(inPerson.online, false);
  assert.equal(inPerson.inPerson, true);
  assert.equal(inPerson.docUrl, 'https://www.doc.lk/fixture/in-person');
  assert.deepEqual(inPerson.sessions, []);
  assert.equal(gated.inPerson, false);
  assert.equal(gated.docUrl, null);
  // the name falls back to the id when it is not a string
  assert.equal(publicEntry('x', { ...ok, name: 5 }).name, 'x');
  assert.equal(publicEntry('y', undefined).name, 'y');
  assert.deepEqual(publicEntry('z', null).sessions, []);
});

test('catalogReport follows catalog order, reports flagged fields and docUrl status without copying values', () => {
  const report = catalogReport(MIXED_CATALOG);
  assert.deepEqual(report.map((r) => r.id), Object.keys(MIXED_CATALOG));
  const by = Object.fromEntries(report.map((r) => [r.id, r]));
  assert.equal(by.both.online, true);
  assert.equal(by.both.docUrlStatus, 'ok');
  assert.equal(by['online-only'].online, true);
  assert.equal(by['online-only'].docUrlStatus, 'absent');
  assert.equal(by['in-person-only'].online, false);
  assert.deepEqual(by['in-person-only'].missing, ['calendarId']);
  assert.equal(by['in-person-only'].docUrlStatus, 'ok');
  assert.equal(by['in-person-only'].inPerson, true);
  assert.equal(by.neither.online, false);
  assert.deepEqual(by.neither.missing, ['calendarId']);
  assert.deepEqual(by.flagged.missing, ['prices']);
  assert.deepEqual(by.flagged.flagged, ['prices']);
  assert.deepEqual(by['no-sessions'].missing, ['sessions', 'prices']);
  assert.deepEqual(by.flagged, { id: 'flagged', name: 'Flagged Prices', online: false, missing: ['prices'], flagged: ['prices'], inPerson: false, docUrlStatus: 'absent', sharesCalendarWith: [] });
  // field names and statuses only: no calendar ID and no link
  const text = JSON.stringify(report);
  assert.ok(!text.includes('example.test'), 'a calendar ID reached the report');
  assert.ok(!text.includes('doc.lk'), 'a link reached the report');
  // an unusable docUrl is reported as rejected, a malformed flag list is not listed as flagged
  const odd = catalogReport({ a: { ...ok, docUrl: 'http://doc.lk/x', placeholder: ['prices', 'nope'] }, b: undefined });
  assert.equal(odd[0].docUrlStatus, 'rejected');
  assert.deepEqual(odd[0].flagged, ['prices']);
  assert.deepEqual(odd[1].missing, [...ONLINE_FIELDS]);
  assert.equal(odd[1].name, 'b');
  for (const junk of [undefined, null, 'x', 5, []]) assert.deepEqual(catalogReport(junk), [], String(junk));
  assert.deepEqual(catalogReport({}), []);
});

test('catalogReport warns when two usable calendar IDs are the same, ignoring placeholders and letter case', () => {
  const catalog = {
    a: { ...ok, calendarId: 'Shared@Example.test' },
    b: { ...ok, calendarId: 'shared@example.test' },
    c: { ...ok, calendarId: 'REPLACE@group.calendar.google.com' },
    d: { ...ok, calendarId: 'REPLACE@group.calendar.google.com' },
    e: { ...ok, calendarId: 'shared@example.test', placeholder: ['calendarId'] },
    f: { ...ok, calendarId: 'other@example.test' },
    g: { ...ok, calendarId: 'SHARED@example.test' },
  };
  const by = Object.fromEntries(catalogReport(catalog).map((r) => [r.id, r.sharesCalendarWith]));
  assert.deepEqual(by.a, ['b', 'g']);
  assert.deepEqual(by.b, ['a', 'g']);
  assert.deepEqual(by.g, ['a', 'b']);
  assert.deepEqual(by.c, []);
  assert.deepEqual(by.d, []);
  assert.deepEqual(by.e, []); // its calendarId is flagged, so it is not a usable calendar
  assert.deepEqual(by.f, []);
});

test('catalogWarnings returns one line per gated practitioner, rejected docUrl and shared calendar, and never includes a value', () => {
  assert.deepEqual(catalogWarnings(MIXED_CATALOG), [
    'practitioner in-person-only: online booking is off (missing: calendarId)',
    'practitioner neither: online booking is off (missing: calendarId)',
    'practitioner flagged: online booking is off (missing: prices)',
    'practitioner no-sessions: online booking is off (missing: sessions, prices)',
  ]);
  const local = {
    a: { ...ok, calendarId: 'one@example.test', docUrl: 'https://evil.example/doctors/a' },
    b: { ...ok, calendarId: 'ONE@example.test' },
    c: { ...ok, calendarId: 'REPLACE@group.calendar.google.com' },
  };
  assert.deepEqual(catalogWarnings(local), [
    'practitioner a: docUrl ignored (it must be an https link on doc.lk)',
    'practitioner c: online booking is off (missing: calendarId)',
    'practitioners a, b share one calendarId',
  ]);
  assert.deepEqual(catalogWarnings({}), []);
  assert.deepEqual(catalogWarnings(undefined), []);
  // secret-looking values never reach a log line, only ids and field names do
  const secrets = { s1: { ...ok, name: 'Secret Person', calendarId: 'SECRET-CAL 123@leak.example', docUrl: 'https://user:SECRET-PW-123@doc.lk/private' } };
  const text = [...catalogWarnings(MIXED_CATALOG), ...catalogWarnings(local), ...catalogWarnings(secrets)].join('\n');
  for (const value of ['example.test', 'doc.lk/', 'evil.example', 'SECRET', 'Secret Person', 'leak.example', 'Both Options']) {
    assert.ok(!text.includes(value), `a catalog value (${value}) reached a warning line`);
  }
});

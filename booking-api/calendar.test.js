// Unit tests for the idempotent createEvent against a fake Calendar client.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createEvent, freeBusy } from './calendar.js';

// Existing tests assert the Meet path; the Jitsi tests below switch the provider per test.
process.env.VIDEO_PROVIDER = 'meet';
const jitsi = (t) => { process.env.VIDEO_PROVIDER = 'jitsi'; t.after(() => { process.env.VIDEO_PROVIDER = 'meet'; }); };

const bookingId = '123e4567-e89b-12d3-a456-426614174000';
const eventId = '123e4567e89b12d3a456426614174000';
const args = { calendarId: 'cal@x', summary: 'S', description: 'D', start: '2026-12-07T04:30:00+05:30', end: '2026-12-07T05:30:00+05:30', bookingId };

// Scripted results: an Error/object with `reject` rejects, anything else resolves.
function fake({ inserts = [], gets = [] } = {}) {
  const calls = { insert: [], get: [] };
  const play = (list, kind) => async (req, opts) => {
    calls[kind].push({ req, opts });
    const next = list.shift();
    if (next && next.reject) throw next.reject;
    return next;
  };
  return { cal: { events: { insert: play(inserts, 'insert'), get: play(gets, 'get') } }, calls };
}
const rej = (reject) => ({ reject });
const confRej = { status: 400, message: 'Invalid conference type value' };
const ok = (data) => ({ data });

test('insert uses a deterministic event id and asks for a Meet link', async () => {
  const { cal, calls } = fake({ inserts: [ok({ id: eventId, hangoutLink: 'https://meet.example/x' })] });
  const out = await createEvent(args, { cal });
  assert.equal(calls.insert.length, 1);
  assert.equal(calls.insert[0].req.requestBody.id, eventId);
  assert.equal(calls.insert[0].req.conferenceDataVersion, 1);
  assert.equal(calls.insert[0].req.requestBody.conferenceData.createRequest.requestId, bookingId);
  assert.deepEqual(out, { eventId, meetLink: 'https://meet.example/x' });
});

test('a 409 on insert resolves through events.get and never inserts twice', async () => {
  const { cal, calls } = fake({ inserts: [rej({ status: 409 })], gets: [ok({ id: eventId, hangoutLink: 'https://meet.example/y' })] });
  const out = await createEvent(args, { cal });
  assert.equal(calls.insert.length, 1);
  assert.equal(calls.get.length, 1);
  assert.deepEqual(calls.get[0].req, { calendarId: 'cal@x', eventId });
  assert.deepEqual(out, { eventId, meetLink: 'https://meet.example/y' });
});

test('a non-transient 4xx on Meet creation falls back to a plain event with the same id', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const { cal, calls } = fake({ inserts: [rej({ status: 400, message: 'Invalid conference type value' }), ok({ id: eventId })] });
  const out = await createEvent(args, { cal });
  assert.equal(calls.insert.length, 2);
  assert.equal(calls.insert[1].req.requestBody.conferenceData, undefined);
  assert.equal(calls.insert[1].req.requestBody.id, eventId);
  assert.equal(out.meetLink, null);
});

test('transient failures are rethrown and never produce a plain duplicate', async () => {
  const errs = [{ status: 503 }, { status: 429 }, { status: 408 }, { code: 'ECONNRESET' }, new Error('socket hang up')];
  for (const err of errs) {
    const { cal, calls } = fake({ inserts: [rej(err)] });
    await assert.rejects(createEvent(args, { cal }), (e) => e === err);
    assert.equal(calls.insert.length, 1);
    assert.equal(calls.get.length, 0);
  }
});

test('the plain-event fallback is idempotent too', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const { cal, calls } = fake({ inserts: [rej(confRej), rej({ status: 409 })], gets: [ok({ id: eventId })] });
  const out = await createEvent(args, { cal });
  assert.equal(calls.insert.length, 2);
  assert.equal(calls.get.length, 1);
  assert.equal(out.eventId, eventId);
});

test('a failing plain-event fallback is rethrown', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const { cal } = fake({ inserts: [rej(confRej), rej({ status: 403 })] });
  await assert.rejects(createEvent(args, { cal }));
});

test('DEV_FAKE_CALENDAR short-circuits without touching the client', async (t) => {
  const prev = process.env.DEV_FAKE_CALENDAR;
  process.env.DEV_FAKE_CALENDAR = '1';
  t.after(() => { if (prev === undefined) delete process.env.DEV_FAKE_CALENDAR; else process.env.DEV_FAKE_CALENDAR = prev; });
  const boom = () => { throw new Error('client used'); };
  const out = await createEvent(args, { cal: { events: { insert: boom, get: boom } } });
  assert.deepEqual(out, { eventId: 'dev-' + bookingId, meetLink: 'https://meet.google.com/dev-fake' });
});

test('every Calendar call carries an explicit request timeout', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const { cal, calls } = fake({ inserts: [rej(confRej), rej({ status: 409 })], gets: [ok({ id: eventId })] });
  await createEvent(args, { cal });
  const all = [...calls.insert, ...calls.get];
  assert.equal(all.length, 3);
  for (const c of all) assert.equal(c.opts.timeout, 60000);
});

test('a 403 rate-limit rejection is transient, other permanent errors fail instead of falling back', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const limited = [
    { status: 403, errors: [{ reason: 'rateLimitExceeded' }] },
    { status: 403, errors: [{ reason: 'userRateLimitExceeded' }] },
    { status: 403, response: { data: { error: { errors: [{ reason: 'rateLimitExceeded' }] } } } },
  ];
  for (const err of limited) {
    const { cal, calls } = fake({ inserts: [rej(err)] });
    await assert.rejects(createEvent(args, { cal }), (e) => e === err);
    assert.equal(calls.insert.length, 1);
    assert.equal(calls.get.length, 0);
  }
  // Permanent configuration errors must fail the job, not silently produce a Meet-less event.
  const permanent = [
    { status: 403, errors: [{ reason: 'forbiddenForNonOrganizer' }], message: 'no' },
    { status: 404, message: 'Not Found' },
    { status: 401, message: 'Invalid Credentials' },
    { status: 400, message: 'Invalid value for start' },
  ];
  for (const err of permanent) {
    const { cal, calls } = fake({ inserts: [rej(err), ok({ id: eventId })] });
    await assert.rejects(createEvent(args, { cal }), (e) => e === err);
    assert.equal(calls.insert.length, 1);
  }
  const { cal, calls } = fake({ inserts: [rej({ status: 400, errors: [{ reason: 'invalidConferenceType' }] }), ok({ id: eventId })] });
  const out = await createEvent(args, { cal });
  assert.equal(calls.insert.length, 2);
  assert.equal(out.meetLink, null);
});

test('a 409 that resolves to a cancelled event is a failure, not a recovery', async () => {
  const { cal, calls } = fake({ inserts: [rej({ status: 409 })], gets: [ok({ id: eventId, status: 'cancelled' })] });
  await assert.rejects(createEvent(args, { cal }), /cancelled/);
  assert.equal(calls.insert.length, 1);
  assert.equal(calls.get.length, 1);
});

test('a cancelled event behind a 409 on the plain-event fallback is a failure too', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const { cal } = fake({ inserts: [rej(confRej), rej({ status: 409 })], gets: [ok({ id: eventId, status: 'cancelled' })] });
  await assert.rejects(createEvent(args, { cal }), /cancelled/);
});

const pending = { id: eventId, conferenceData: { createRequest: { status: { statusCode: 'pending' } } } };
const noWait = async () => {};

test('a pending Meet request is re-read until the link appears', async () => {
  const { cal, calls } = fake({ inserts: [ok(pending)], gets: [ok(pending), ok({ id: eventId, hangoutLink: 'https://meet.example/late' })] });
  const out = await createEvent(args, { cal, sleep: noWait });
  assert.equal(calls.insert.length, 1);
  assert.equal(calls.get.length, 2);
  assert.deepEqual(out, { eventId, meetLink: 'https://meet.example/late' });
});

test('a Meet request that stays pending gives up after a bounded number of reads', async () => {
  const { cal, calls } = fake({ inserts: [ok(pending)], gets: [ok(pending), ok(pending), ok(pending), ok(pending)] });
  const out = await createEvent(args, { cal, sleep: noWait });
  assert.equal(calls.get.length, 3);
  assert.deepEqual(out, { eventId, meetLink: null });
});

test('an event with no link and no pending request is not polled', async () => {
  const { cal, calls } = fake({ inserts: [ok({ id: eventId })] });
  const out = await createEvent(args, { cal, sleep: noWait });
  assert.equal(calls.get.length, 0);
  assert.equal(out.meetLink, null);
});

test('freeBusy carries the request timeout and maps busy blocks', async () => {
  let seen;
  const cal = { freebusy: { query: async (req, opts) => { seen = { req, opts }; return { data: { calendars: { 'cal@x': { busy: [{ start: '2026-12-07T04:30:00Z', end: '2026-12-07T05:30:00Z' }] } } } }; } } };
  const out = await freeBusy('cal@x', 'a', 'b', { cal });
  assert.equal(seen.opts.timeout, 60000);
  assert.equal(out.length, 1);
  assert.equal(out[0].start.toISOString(), '2026-12-07T04:30:00.000Z');
});

const videoLink = 'https://meet.jit.si/EMM-ABCDEFGHIJKLMNOPQRST';

test('jitsi: plain event with location and Join line, no conferenceData, meetLink is the video link', async (t) => {
  jitsi(t);
  const { cal, calls } = fake({ inserts: [ok({ id: eventId })] });
  const out = await createEvent({ ...args, videoLink }, { cal });
  assert.equal(calls.insert.length, 1);
  const req = calls.insert[0].req;
  assert.equal(req.conferenceDataVersion, undefined);
  assert.equal(req.requestBody.conferenceData, undefined);
  assert.equal(req.requestBody.location, videoLink);
  assert.ok(req.requestBody.description.includes('Join: ' + videoLink));
  assert.deepEqual(out, { eventId, meetLink: videoLink });
});

test('jitsi: a 409 resolves through events.get and a cancelled event still fails', async (t) => {
  jitsi(t);
  const a = fake({ inserts: [rej({ status: 409 })], gets: [ok({ id: eventId })] });
  assert.deepEqual(await createEvent({ ...args, videoLink }, { cal: a.cal }), { eventId, meetLink: videoLink });
  const b = fake({ inserts: [rej({ status: 409 })], gets: [ok({ id: eventId, status: 'cancelled' })] });
  await assert.rejects(createEvent({ ...args, videoLink }, { cal: b.cal }), /cancelled/);
});

test('jitsi: DEV_FAKE_CALENDAR returns the passed video link', async (t) => {
  jitsi(t);
  const prev = process.env.DEV_FAKE_CALENDAR;
  process.env.DEV_FAKE_CALENDAR = '1';
  t.after(() => { if (prev === undefined) delete process.env.DEV_FAKE_CALENDAR; else process.env.DEV_FAKE_CALENDAR = prev; });
  const out = await createEvent({ ...args, videoLink }, {});
  assert.deepEqual(out, { eventId: 'dev-' + bookingId, meetLink: videoLink });
});

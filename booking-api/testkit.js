// Shared test fixtures: small catalogs, a date helper, booking rows and call-recording calendar and mail stubs.
// Deliberately not named *.test.js so `node --test` does not run it as a test file.

// Self-contained catalog so tests never depend on catalog.json.
export const CATALOG = {
  nimethri: {
    name: 'Nimethri Gunasekara',
    calendarId: 'cal@example.test',
    hours: { 1: ['09:00', '17:00'] },
    bufferMin: 15,
    minNoticeHours: 0,
    sessions: { 'mindfulness-60': { label: 'Online session (60 min)', minutes: 60, priceLKR: 4000 } },
  },
};

// Six practitioners that differ in which options their data supports, each spread from CATALOG.nimethri.
// All values are obviously fake (example.test addresses, fixture paths on doc.lk).
export const MIXED_CATALOG = {
  both: { ...CATALOG.nimethri, name: 'Both Options', calendarId: 'both@example.test', docUrl: 'https://doc.lk/fixture/both' },
  'online-only': { ...CATALOG.nimethri, name: 'Online Only', calendarId: 'online-only@example.test' },
  'in-person-only': { ...CATALOG.nimethri, name: 'In Person Only', calendarId: 'REPLACE@group.calendar.google.com', docUrl: 'https://www.doc.lk/fixture/in-person' },
  neither: { ...CATALOG.nimethri, name: 'Neither Option', calendarId: 'REPLACE@group.calendar.google.com' },
  flagged: { ...CATALOG.nimethri, name: 'Flagged Prices', calendarId: 'flagged@example.test', placeholder: ['prices'] },
  'no-sessions': { ...CATALOG.nimethri, name: 'No Sessions', calendarId: 'no-sessions@example.test', sessions: {} },
};

// First Asia/Colombo calendar date (YYYY-MM-DD) on weekday wd (0 = Sunday) at least minDaysAhead days from now.
// The HTTP layer has no clock, so a fixed date would silently return no slots once it is in the past.
export function nextWeekday(wd, minDaysAhead = 8) {
  const d = new Date(Date.now() + minDaysAhead * 86400e3);
  for (let i = 0; i < 7; i += 1, d.setUTCDate(d.getUTCDate() + 1)) {
    const date = d.toLocaleDateString('en-CA', { timeZone: 'Asia/Colombo' });
    if (new Date(`${date}T12:00:00+05:30`).getUTCDay() === wd) return date;
  }
}

// Inserts a bookings row. Defaults: pending with a live hold, 60 minutes from 2026-12-07T04:30:00Z.
export function addBooking(db, id, opts = {}) {
  const start = opts.start ?? '2026-12-07T04:30:00.000Z';
  const end = opts.end ?? new Date(new Date(start).getTime() + 3600e3).toISOString();
  db.prepare(`INSERT INTO bookings (id,pro,type,start,end,name,email,phone,notes,amount,status,hold_expires,created) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(
      id, opts.pro ?? 'nimethri', opts.type ?? 'mindfulness-60', start, end,
      'Ana', opts.email ?? 'ana@x.lk', '0771234567', opts.notes ?? '', opts.amount ?? 4000,
      opts.status ?? 'pending', opts.holdExpires ?? Date.now() + 600000, Date.now(),
    );
}

// Calendar and mailer stubs built from closure counters only (no module mocking).
// calls.<name> collects each call's single argument (freeBusy records only its first argument, the calendar ID);
// failures.<name> = n makes the next n calls throw (Infinity = always). Set stubs.noMeetLink = true to make
// createEvent resolve without a Meet link. freeBusy resolves stubs.busy, a list of { start: Date, end: Date } blocks.
export function makeStubs() {
  const calls = { freeBusy: [], createEvent: [], sendConfirmation: [], sendConflict: [], sendAdminAlert: [] };
  const failures = {};
  const stubs = { calls, failures, noMeetLink: false, busy: [] };
  const record = (name, result) => async (arg) => {
    calls[name].push(arg);
    if (failures[name] > 0) {
      failures[name] -= 1;
      throw new Error(name + ' unavailable');
    }
    return result?.(arg);
  };
  stubs.calendar = {
    freeBusy: record('freeBusy', () => stubs.busy),
    createEvent: record('createEvent', ({ bookingId }) => ({
      eventId: 'ev-' + bookingId,
      meetLink: stubs.noMeetLink ? null : 'https://meet.example/' + bookingId,
    })),
  };
  stubs.mailer = {
    sendConfirmation: record('sendConfirmation'),
    sendConflict: record('sendConflict'),
    sendAdminAlert: record('sendAdminAlert'),
    sendContact: async () => {},
  };
  return stubs;
}

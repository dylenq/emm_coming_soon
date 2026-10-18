// Shared test fixtures: a small catalog, booking rows and call-recording calendar and mail stubs.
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
// calls.<name> collects each call's single argument; failures.<name> = n makes the next n calls throw
// (Infinity = always). Set stubs.noMeetLink = true to make createEvent resolve without a Meet link.
export function makeStubs() {
  const calls = { createEvent: [], sendConfirmation: [], sendConflict: [], sendAdminAlert: [] };
  const failures = {};
  const stubs = { calls, failures, noMeetLink: false };
  const record = (name, result) => async (arg) => {
    calls[name].push(arg);
    if (failures[name] > 0) {
      failures[name] -= 1;
      throw new Error(name + ' unavailable');
    }
    return result?.(arg);
  };
  stubs.calendar = {
    freeBusy: async () => [],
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

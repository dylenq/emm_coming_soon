// Persisted post-payment work (calendar event, emails, admin alerts), retried by a sweep with backoff.
import { jitsiLink, videoProvider } from './video.js';

export const MAX_ATTEMPTS = 6;
// Waits after failed attempt 1..5; with an immediate first try that is attempts at 0, 1, 6, 16, 31 and 61 minutes.
const DELAYS_MS = [60e3, 5 * 60e3, 10 * 60e3, 15 * 60e3, 30 * 60e3];
// A claimed job is invisible to other sweeps for this long, so a crash mid-call is retried later, not lost.
const LEASE_MS = 10 * 60e3;

// attempts = attempts already made (1 or more). Returns the wait before the next one, or null to give up.
export const retryDelay = (attempts) => (attempts >= MAX_ATTEMPTS ? null : DELAYS_MS[attempts - 1]);

// Only the message ever reaches logs or jobs.last_error: googleapis and gaxios errors carry request
// config that can include credentials (T-01-04).
const errorMessage = (e) => String(e?.message ?? e).slice(0, 500);

// INSERT OR IGNORE on UNIQUE (booking_id, kind) makes double-enqueue impossible (D-03). Synchronous, so it
// is safe inside the notify transaction (one shared synchronous connection). Returns true when a row was added.
export function enqueue(db, bookingId, kind, now = Date.now()) {
  const r = db.prepare('INSERT OR IGNORE INTO jobs (booking_id, kind, next_attempt, created) VALUES (?, ?, ?, ?)')
    .run(bookingId, kind, now, now);
  return r.changes === 1;
}

// Queues the work a payment outcome needs. The event goes first: the sweep takes the lowest due id first.
// Returns the number of rows newly inserted.
export function enqueuePostPayment(db, bookingId, outcome, now = Date.now()) {
  const kinds = outcome === 'paid' ? ['calendar_event', 'confirmation_email']
    : outcome === 'conflict' ? ['conflict_email', 'admin_alert_conflict'] : [];
  let added = 0;
  for (const kind of kinds) if (enqueue(db, bookingId, kind, now)) added += 1;
  return added;
}

// Queues the single admin alert once both steps are finished and one gave up, or the event exists without a
// Meet link (D-07a, D-13). Waiting for both steps means the one alert names everything that needs manual action.
// UNIQUE (booking_id, kind) keeps it to one alert per booking.
function alertIfIncomplete(db, bookingId, now) {
  const state = {};
  for (const r of db.prepare(`SELECT kind, status FROM jobs WHERE booking_id = ? AND kind IN ('calendar_event','confirmation_email')`).all(bookingId)) state[r.kind] = r.status;
  const ev = state.calendar_event, mail = state.confirmation_email;
  if (!ev || !mail || ev === 'pending' || mail === 'pending') return;
  const noLink = videoProvider() === 'meet' && ev === 'done' && !db.prepare('SELECT meet_link FROM bookings WHERE id = ?').get(bookingId)?.meet_link;
  if (ev === 'gave_up' || mail === 'gave_up' || noLink) enqueue(db, bookingId, 'admin_alert_incomplete', now);
}

// One UPDATE in its own short transaction (no await inside, shared connection); when a step settles, the
// alert decision commits atomically with it so a crash cannot lose the alert.
function finish(db, job, { status, nextAttempt, error, now = Date.now() }) {
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare('UPDATE jobs SET status = ?, next_attempt = ?, last_error = ? WHERE id = ?').run(status, nextAttempt, error, job.id);
    if (status !== 'pending' && (job.kind === 'calendar_event' || job.kind === 'confirmation_email')) alertIfIncomplete(db, job.booking_id, now);
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
}

// Isolates a finish() failure to its own job: a throw (SQLITE_BUSY, a failing alert decision) must neither abort the
// sweep nor leave a succeeded job leased, because the lease expiring would run it, and re-send its email, again.
// The fallback is a bare status UPDATE without the alert decision, so a settled job is never re-leased.
function settle(db, job, result) {
  try { finish(db, job, result); return; } catch (e) {
    console.error(`SWEEP FINISH FAILED: ${job.kind} booking ${job.booking_id} job ${job.id}: ${errorMessage(e)}`);
  }
  try {
    db.prepare('UPDATE jobs SET status = ?, next_attempt = ?, last_error = ? WHERE id = ?').run(result.status, result.nextAttempt, result.error, job.id);
  } catch (e) {
    console.error(`SWEEP FINISH FALLBACK FAILED: ${job.kind} booking ${job.booking_id} job ${job.id}: ${errorMessage(e)}`);
  }
}

// Runs every job that is due at `now` and returns how many were attempted. Time is a parameter so tests never wait.
export async function runSweep({ db, handlers, now = Date.now() }) {
  // The confirmation waits until the event step is done or given up (D-02), so it can carry the Meet link.
  const pickDue = db.prepare(`SELECT * FROM jobs j WHERE j.status = 'pending' AND j.next_attempt <= ?
    AND NOT (j.kind = 'confirmation_email' AND EXISTS (
      SELECT 1 FROM jobs e WHERE e.booking_id = j.booking_id AND e.kind = 'calendar_event' AND e.status = 'pending'))
    ORDER BY j.id LIMIT 1`);
  // Guarded lease: overlapping interval ticks and the post-notify kick can never run one job twice, and the
  // attempt is counted before the call so a job that crashes the process still uses up its budget.
  const lease = db.prepare(`UPDATE jobs SET attempts = attempts + 1, next_attempt = ? WHERE id = ? AND status = 'pending' AND next_attempt <= ?`);
  let attempted = 0;
  // Ends because every claimed job leaves the due set: rescheduled past now, done, or gave_up.
  for (;;) {
    const job = pickDue.get(now);
    if (!job) return attempted;
    if (!lease.run(now + LEASE_MS, job.id, now).changes) continue; // another sweep owns it
    attempted += 1;
    // A job whose budget was used up by claims that never reported back (the process died mid-call) is not run again.
    if (job.attempts >= MAX_ATTEMPTS) {
      const message = 'attempts used up by interrupted claims';
      const alert = job.kind.startsWith('admin_alert');
      console.error(`${alert ? 'ADMIN ALERT GAVE UP:' : 'POST-PAYMENT GAVE UP:'} ${job.kind} booking ${job.booking_id} after ${job.attempts} attempts: ${message}`);
      settle(db, job, { status: 'gave_up', nextAttempt: job.next_attempt, error: message, now });
      continue;
    }
    let failed = false, failure;
    try {
      if (typeof handlers[job.kind] !== 'function') throw new Error('no handler for ' + job.kind);
      await handlers[job.kind](job.booking_id); // never inside a transaction
    } catch (e) { failed = true; failure = e; }
    if (!failed) {
      settle(db, job, { status: 'done', nextAttempt: job.next_attempt, error: null, now });
      continue;
    }
    const message = errorMessage(failure);
    const attempts = job.attempts + 1;
    const delay = retryDelay(attempts);
    const alert = job.kind.startsWith('admin_alert');
    console.error(`${alert ? 'ADMIN ALERT FAILED:' : 'POST-PAYMENT STEP FAILED:'} ${job.kind} booking ${job.booking_id} attempt ${attempts}/${MAX_ATTEMPTS}: ${message}`);
    if (delay === null) {
      console.error(`${alert ? 'ADMIN ALERT GAVE UP:' : 'POST-PAYMENT GAVE UP:'} ${job.kind} booking ${job.booking_id} after ${attempts} attempts: ${message}`);
      settle(db, job, { status: 'gave_up', nextAttempt: job.next_attempt, error: message, now });
    } else {
      settle(db, job, { status: 'pending', nextAttempt: now + delay, error: message, now });
    }
  }
}

// Runs the sweep once now (so work left by a previous process resumes on boot, D-01) and then every intervalMs.
// The timer is unref'd so it never holds the process or tests open. kick() runs one sweep immediately.
export function startSweep(sweep, { intervalMs = 30e3 } = {}) {
  const logFailure = (e) => console.error(`SWEEP ERROR: ${errorMessage(e)}`);
  const tick = () => {
    try { Promise.resolve(sweep()).catch(logFailure); } catch (e) { logFailure(e); }
  };
  const timer = setInterval(tick, intervalMs);
  timer.unref();
  tick();
  return { stop: () => clearInterval(timer), kick: tick };
}

// One handler per job kind, keyed by kind. calendar and mailer are read at call time so tests can replace them.
export function createHandlers({ db, catalog, calendar, mailer }) {
  const load = (bookingId) => {
    const bk = db.prepare('SELECT * FROM bookings WHERE id = ?').get(bookingId);
    if (!bk) throw new Error('booking not found');
    const pro = catalog[bk.pro], type = pro?.sessions[bk.type];
    if (!pro || !type) throw new Error(`catalog entry missing for ${bk.pro}/${bk.type}`);
    return { bk, pro, type };
  };
  // Explicit field list so session notes can never reach an alert (T-01-18); fallbacks keep it buildable
  // if a catalog entry was removed since the booking.
  const describe = (bk, pro, type) => ({
    id: bk.id, name: bk.name, email: bk.email, phone: bk.phone,
    proName: pro?.name ?? bk.pro, label: type?.label ?? bk.type, startIso: bk.start,
  });
  const lookup = (bookingId) => {
    const bk = db.prepare('SELECT * FROM bookings WHERE id = ?').get(bookingId);
    if (!bk) throw new Error('booking not found');
    const pro = catalog[bk.pro];
    return { bk, pro, type: pro?.sessions?.[bk.type] };
  };
  return {
    async conflict_email(bookingId) {
      const { bk, pro, type } = lookup(bookingId);
      const d = describe(bk, pro, type);
      await mailer.sendConflict({ to: bk.email, name: bk.name, proName: d.proName, label: d.label, startIso: d.startIso });
    },
    async admin_alert_conflict(bookingId) {
      const { bk, pro, type } = lookup(bookingId);
      await mailer.sendAdminAlert({ reason: 'conflict', booking: describe(bk, pro, type) });
    },
    // missing is computed when the handler runs, so the one alert reflects the final state of both steps.
    async admin_alert_incomplete(bookingId) {
      const { bk, pro, type } = lookup(bookingId);
      const status = (kind) => db.prepare('SELECT status FROM jobs WHERE booking_id = ? AND kind = ?').get(bookingId, kind)?.status;
      const missing = [];
      if (status('calendar_event') === 'gave_up') missing.push('calendar_event');
      if (status('confirmation_email') === 'gave_up') missing.push('confirmation_email');
      if (videoProvider() === 'meet' && status('calendar_event') === 'done' && !bk.meet_link) missing.push('meet_link');
      if (!missing.length) throw new Error('no incomplete step recorded');
      await mailer.sendAdminAlert({ reason: 'incomplete', booking: describe(bk, pro, type), missing, meetLink: bk.meet_link ?? null });
    },
    async calendar_event(bookingId) {
      const { bk, pro, type } = load(bookingId);
      if (bk.event_id) return; // event state lives in bookings.event_id; also covers a crash between create and mark-done
      // Jitsi: the link is persisted before Google is called, so retries and a gave_up event step keep the same link.
      let link = bk.meet_link ?? null;
      if (videoProvider() === 'jitsi' && !link) {
        link = jitsiLink(process.env.JITSI_BASE_URL || undefined);
        db.prepare('UPDATE bookings SET meet_link = ? WHERE id = ?').run(link, bk.id);
      }
      const ev = await calendar.createEvent({
        calendarId: pro.calendarId, bookingId: bk.id, start: bk.start, end: bk.end, videoLink: link ?? undefined,
        summary: `${type.label}: ${bk.name}`,
        description: `Client: ${bk.name}\nEmail: ${bk.email}\nPhone: ${bk.phone}\nNotes: ${bk.notes}`,
      });
      // A missing Meet link is a legal result: stored as NULL, the step still counts as done.
      db.prepare('UPDATE bookings SET event_id = ?, meet_link = ? WHERE id = ?').run(ev.eventId, ev.meetLink ?? link, bk.id);
    },
    async confirmation_email(bookingId) {
      const { bk, pro, type } = load(bookingId);
      // meet_link is read now, so a confirmation sent after the event step gave up carries no link.
      await mailer.sendConfirmation({ to: bk.email, name: bk.name, proName: pro.name, label: type.label, startIso: bk.start, meetLink: bk.meet_link });
    },
  };
}

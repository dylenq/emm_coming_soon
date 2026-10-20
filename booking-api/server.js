// Booking API: catalog, slots, bookings, PayHere notify, contact form and, in Docker, the static site.
import express from 'express';
import cors from 'cors';
import crypto from 'node:crypto';
import { readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { openDb } from './db.js';
import { computeSlots, toIso } from './slots.js';
import * as realCalendar from './calendar.js';
import { checkoutHash, checkoutUrl, fmtAmount, verifyNotify } from './payhere.js';
import * as realMailer from './mailer.js';
import { validateContact, rateLimiter, EMAIL_RE } from './contact.js';
import { isOnlineBookable, publicEntry, catalogWarnings } from './practitioners.js';
import { checkEnv } from './config.js';
import { enqueuePostPayment, createHandlers, runSweep, startSweep } from './jobs.js';

const HOLD_MS = 10 * 60e3;
// Text-field caps for POST /api/bookings; name, phone and notes end up in calendar events and alert emails.
const BOOKING_LIMITS = { name: 200, email: 200, phone: 50, notes: 2000 };
// The one definition of a booking that blocks its slot: paid, or pending with an unexpired hold. Takes one
// parameter, the current time in ms. Slot listing, the booking insert and the notify clash check all use it.
const ACTIVE_HOLD = `(status = 'paid' OR (status = 'pending' AND hold_expires >= ?))`;
const UNAVAILABLE = 'Online booking is not available for this practitioner';

export function loadCatalog() {
  return JSON.parse(readFileSync(new URL('./catalog.json', import.meta.url))).professionals;
}

// Paths the static layer may serve: root *.html, /css /js /images, three root files, and / (index).
const STATIC_ALLOWED = /^\/(?:|[^/]+\.html|(?:css|js|images)\/.+|favicon\.svg|robots\.txt|sitemap\.xml)$/;
function staticAllowlist(req, res, next) {
  let p;
  try { p = decodeURIComponent(req.path); } catch { return res.sendStatus(404); }
  if (p.includes('\\') || p.split('/').includes('..') || !STATIC_ALLOWED.test(p)) return res.sendStatus(404);
  next();
}

// All server state is created here, so importing this file has no side effects (TEST-01, D-10). Google and SMTP
// are injected so tests can stub them; onWorkQueued runs after a notify queues post-payment work.
// Returns the express app and a sweep(now) function that runs whatever queued work is due.
export function createApp({ db, catalog = loadCatalog(), env = process.env, calendar = realCalendar, mailer = realMailer, onWorkQueued = () => {}, bookingRate = { max: 10, windowMs: 10 * 60e3 } }) {
  const sandbox = env.PAYHERE_SANDBOX !== 'false';
  const payhereReady = Boolean(env.PAYHERE_MERCHANT_ID && env.PAYHERE_MERCHANT_SECRET);
  if (!payhereReady) console.warn('PAYHERE_MERCHANT_ID or PAYHERE_MERCHANT_SECRET is not set: online payment is off, POST /api/bookings answers 503');

  const app = express();
  // Set TRUST_PROXY to the number of reverse proxies in front of the API so req.ip is the real client.
  if (env.TRUST_PROXY) app.set('trust proxy', Number(env.TRUST_PROXY) || env.TRUST_PROXY);
  app.use(cors({ origin: env.SITE_ORIGIN }));
  app.use(express.json({ limit: '10kb' }));
  app.use('/api/payhere/notify', express.urlencoded({ extended: false }));

  const releaseExpired = () =>
    db.prepare(`UPDATE bookings SET status='expired' WHERE status='pending' AND hold_expires < ?`).run(Date.now());

  // Non-secret payment mode so the smoke test can refuse --book before it posts anything.
  app.get('/api/config', (_req, res) => {
    res.json({ payments: !payhereReady ? 'off' : sandbox ? 'sandbox' : 'live' });
  });

  app.get('/api/catalog', (_req, res) => {
    res.json(Object.entries(catalog).map(([id, p]) => publicEntry(id, p)));
  });

  // Inherited names such as constructor or __proto__ are not practitioners.
  const entry = (id) => (Object.hasOwn(catalog, id) ? catalog[id] : undefined);

  async function openSlots(proId, typeId, date) {
    const pro = entry(proId);
    if (!pro || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
    // This single hook gates both GET /api/slots and POST /api/bookings. It sits before any calendar call, so a
    // practitioner whose data is incomplete or still a placeholder never reaches Google or PayHere.
    if (!isOnlineBookable(pro)) return { unavailable: true };
    const type = Object.hasOwn(pro.sessions, typeId) ? pro.sessions[typeId] : undefined;
    if (!type) return null;
    const from = toIso(date, '00:00'), to = new Date(from.getTime() + 24 * 3600e3);
    const busy = await calendar.freeBusy(pro.calendarId, from.toISOString(), to.toISOString());
    releaseExpired();
    const held = db.prepare(`SELECT start, end FROM bookings WHERE pro=? AND ${ACTIVE_HOLD} AND start < ? AND end > ?`)
      .all(proId, Date.now(), to.toISOString(), from.toISOString()).map((b) => ({ start: new Date(b.start), end: new Date(b.end) }));
    return { pro, type, slots: computeSlots({ date, pro, minutes: type.minutes, busy: [...busy, ...held] }) };
  }

  app.get('/api/slots', async (req, res) => {
    try {
      const r = await openSlots(req.query.pro, req.query.type, req.query.date);
      if (!r) return res.status(400).json({ error: 'Invalid request' });
      if (r.unavailable) return res.status(403).json({ error: UNAVAILABLE });
      res.json({ slots: r.slots });
    } catch (e) { console.error(e); res.status(502).json({ error: 'Calendar unavailable' }); }
  });

  // Each accepted attempt can place a 10-minute hold on a slot, so cap them per client IP (in memory, like the contact form).
  const bookingLimit = rateLimiter(bookingRate);
  app.post('/api/bookings', async (req, res) => {
    try {
      // Fail before any insert so a missing config never leaves a 10-minute hold on the slot.
      if (!payhereReady) return res.status(503).json({ error: 'Online payment is not available right now' });
      const { pro: proId, type: typeId, start, notes: rawNotes, ...fields } = req.body ?? {};
      // Strings only: an object or array would otherwise reach the database and answer 500.
      for (const v of [proId, typeId, start, fields.name, fields.email, fields.phone, rawNotes]) {
        if (v != null && typeof v !== 'string') return res.status(400).json({ error: 'Invalid request' });
      }
      const name = fields.name?.trim(), email = fields.email?.trim(), phone = fields.phone?.trim(), notes = rawNotes ?? '';
      if (!name || !EMAIL_RE.test(email ?? '') || !phone || !start) return res.status(400).json({ error: 'Missing details' });
      if (name.length > BOOKING_LIMITS.name || email.length > BOOKING_LIMITS.email || phone.length > BOOKING_LIMITS.phone || notes.length > BOOKING_LIMITS.notes) {
        return res.status(400).json({ error: 'Some details are too long' });
      }
      const startDate = new Date(start);
      if (isNaN(startDate)) return res.status(400).json({ error: 'Invalid time' });
      if (!bookingLimit(req.ip)) return res.status(429).json({ error: 'Too many booking attempts. Please try again in a few minutes.' });
      const startIso = startDate.toISOString();
      const date = startDate.toLocaleDateString('en-CA', { timeZone: 'Asia/Colombo' });
      const r = await openSlots(proId, typeId, date);
      if (!r) return res.status(400).json({ error: 'Invalid request' });
      if (r.unavailable) return res.status(403).json({ error: UNAVAILABLE });
      if (!r.slots.includes(startIso)) return res.status(409).json({ error: 'That time is no longer available' });
      const endIso = new Date(new Date(startIso).getTime() + r.type.minutes * 60e3).toISOString();
      const id = crypto.randomUUID();
      // re-check inside a transaction so two clients cannot grab the same slot
      const insert = () => {
        db.exec('BEGIN IMMEDIATE');
        try {
          const clash = db.prepare(`SELECT 1 FROM bookings WHERE pro=? AND ${ACTIVE_HOLD} AND start < ? AND end > ?`)
            .get(proId, Date.now(), endIso, startIso);
          if (clash) { db.exec('ROLLBACK'); return false; }
          db.prepare(`INSERT INTO bookings (id,pro,type,start,end,name,email,phone,notes,amount,status,hold_expires,created) VALUES (?,?,?,?,?,?,?,?,?,?,'pending',?,?)`)
            .run(id, proId, typeId, startIso, endIso, name, email, phone, notes, r.type.priceLKR, Date.now() + HOLD_MS, Date.now());
          db.exec('COMMIT');
          return true;
        } catch (e) { db.exec('ROLLBACK'); throw e; }
      };
      if (!insert()) return res.status(409).json({ error: 'That time is no longer available' });
      const [first, ...rest] = String(name).trim().split(/\s+/);
      res.json({
        id, action: checkoutUrl(sandbox),
        fields: {
          merchant_id: env.PAYHERE_MERCHANT_ID, order_id: id,
          items: `${r.type.label} with ${r.pro.name}`, amount: fmtAmount(r.type.priceLKR), currency: 'LKR',
          hash: checkoutHash({ merchantId: env.PAYHERE_MERCHANT_ID, orderId: id, amount: r.type.priceLKR, currency: 'LKR', secret: env.PAYHERE_MERCHANT_SECRET }),
          first_name: first, last_name: rest.join(' ') || '-', email, phone, address: 'N/A', city: 'Colombo', country: 'Sri Lanka',
          return_url: `${env.SITE_ORIGIN}/booking-confirmed.html?id=${id}`,
          cancel_url: `${env.SITE_ORIGIN}/booking-cancelled.html`,
          notify_url: `${env.API_BASE_URL}/api/payhere/notify`,
        },
      });
    } catch (e) { console.error(e); res.status(500).json({ error: 'Could not start booking' }); }
  });

  app.post('/api/payhere/notify', async (req, res) => {
    // Never verify signatures against a missing or empty secret: md5('') is a known constant and md5(undefined) throws.
    if (!payhereReady) return res.sendStatus(503);
    const b = req.body ?? {};
    if (!verifyNotify(b, env.PAYHERE_MERCHANT_SECRET) || b.merchant_id !== env.PAYHERE_MERCHANT_ID) return res.sendStatus(400);
    const bk = db.prepare('SELECT * FROM bookings WHERE id=?').get(b.order_id);
    if (!bk || fmtAmount(bk.amount) !== b.payhere_amount || b.payhere_currency !== 'LKR') return res.sendStatus(400);
    if (b.status_code !== '2') {
      if (bk.status === 'pending' && Number(b.status_code) < 0) db.prepare(`UPDATE bookings SET status='failed' WHERE id=?`).run(bk.id);
      return res.sendStatus(200);
    }
    // Claim the booking in one transaction (idempotent: only the first successful callback queues the
    // post-payment work). If the hold lapsed and someone else took the slot before this payment landed, flag it.
    // A booking an earlier failure callback marked failed (e.g. the client retried the card on the same
    // checkout) is claimed the same way as one whose hold lapsed, so a verified success is never ignored (D-12).
    // Only a duplicate callback for a booking that is already paid or conflict claims nothing.
    // The queued jobs commit together with the status change, and any throw rolls both back and answers 500
    // so PayHere re-sends the callback.
    let outcome;
    db.exec('BEGIN IMMEDIATE');
    try {
      const clash = db.prepare(`SELECT id FROM bookings WHERE pro=? AND id<>? AND start < ? AND end > ? AND ${ACTIVE_HOLD}`)
        .get(bk.pro, bk.id, bk.end, bk.start, Date.now());
      outcome = clash ? 'conflict' : 'paid';
      const claimed = db.prepare(`UPDATE bookings SET status=? WHERE id=? AND status IN ('pending','expired','failed')`).run(outcome, bk.id).changes;
      if (claimed) enqueuePostPayment(db, bk.id, outcome);
      db.exec('COMMIT');
      if (!claimed) outcome = null;
      else if (clash) console.error(`PAID BOOKING CONFLICT: ${bk.id} (${bk.email}) paid after its hold lapsed; slot taken by ${clash.id}. Rebook or refund manually.`);
    } catch (e) { db.exec('ROLLBACK'); console.error(e); return res.sendStatus(500); }
    res.sendStatus(200);
    if (outcome) onWorkQueued(); // the 200 is already sent; external calls happen in the sweep
  });

  const contactLimit = rateLimiter({ max: 5, windowMs: 10 * 60e3 });
  app.post('/api/contact', async (req, res) => {
    if (req.body?.website) return res.json({ ok: true }); // honeypot: bots fill hidden fields
    const { error, value } = validateContact(req.body);
    if (error) return res.status(400).json({ error });
    if (!contactLimit(req.ip)) return res.status(429).json({ error: 'Too many messages. Please try again later or contact us directly.' });
    try {
      await mailer.sendContact(value);
      res.json({ ok: true });
    } catch (e) { console.error('contact email failed', e); res.status(502).json({ error: 'Could not send your message. Please email or call us instead.' }); }
  });

  app.get('/api/bookings/:id', (req, res) => {
    const bk = db.prepare('SELECT status, start, pro, type, meet_link FROM bookings WHERE id=?').get(req.params.id);
    if (!bk) return res.sendStatus(404);
    res.json({ status: bk.status, start: bk.start, meetLink: bk.meet_link });
  });

  // In the Docker image the static website is served from the same container/origin.
  // Mirrors the Dockerfile allowlist so a dev STATIC_DIR (the repo root) never exposes booking-api/, docs/ or config files.
  if (env.STATIC_DIR) {
    app.use(staticAllowlist);
    app.use(express.static(env.STATIC_DIR, { maxAge: '1h', dotfiles: 'deny' }));
  }

  const handlers = createHandlers({ db, catalog, calendar, mailer });
  const sweep = (now = Date.now()) => runSweep({ db, handlers, now });
  return { app, sweep };
}

// Entry point (node server.js, the Docker CMD): open the database, start the sweep, then listen.
// import.meta.main needs Node 22.18 or 24.2; the fallback keeps the server listening on an older node:24 image.
const isEntry = import.meta.main ?? (process.argv[1] ? realpathSync(process.argv[1]) === fileURLToPath(import.meta.url) : false);
if (isEntry) {
  const env = process.env;
  // Production refuses an unsafe config before the database is opened or the port bound; elsewhere these are warnings.
  const { errors, warnings } = checkEnv(env);
  for (const w of warnings) console.warn('config warning: ' + w);
  for (const e of errors) console.error('config error: ' + e);
  if (errors.length) process.exit(1);
  const db = openDb(env.DB_PATH || './bookings.db');
  const catalog = loadCatalog();
  let sweeper;
  const { app, sweep } = createApp({ db, catalog, env, onWorkQueued: () => sweeper?.kick() });
  // Answers "why is there no Book button" from the container logs: practitioner ids and field names only, never values.
  for (const line of catalogWarnings(catalog)) console.warn(line);
  sweeper = startSweep(sweep); // resumes work a previous process left queued
  app.listen(env.PORT || 3000, () => console.log('booking-api listening'));
}

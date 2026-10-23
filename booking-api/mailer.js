import nodemailer from 'nodemailer';

// nodemailer defaults (2 min connect, 10 min socket inactivity) could outlive the 10-minute job lease in jobs.js,
// so every connection gets explicit timeouts unless the operator's SMTP_URL already sets them.
const SMTP_TIMEOUTS = { connectionTimeout: 30000, greetingTimeout: 15000, socketTimeout: 60000 };
export function smtpUrlWithTimeouts(url) {
  if (!url) return url;
  const q = url.includes('?') ? url.slice(url.indexOf('?') + 1) : '';
  const present = new Set(q.split('&').map((kv) => kv.split('=')[0]));
  const add = Object.entries(SMTP_TIMEOUTS).filter(([k]) => !present.has(k)).map(([k, v]) => `${k}=${v}`);
  if (!add.length) return url;
  return url + (url.includes('?') ? '&' : '?') + add.join('&');
}

let tx;
const transport = () => (tx ??= nodemailer.createTransport(smtpUrlWithTimeouts(process.env.SMTP_URL)));

const fmtWhen = (startIso) => new Date(startIso).toLocaleString('en-GB', { timeZone: 'Asia/Colombo', dateStyle: 'full', timeStyle: 'short' });

// Paid-booking mail must never be dropped silently: builders throw when mail is not configured so the retry path runs.
export function confirmationMail({ to, name, proName, label, startIso, meetLink }, env = process.env) {
  if (!env.SMTP_URL) throw new Error('SMTP_URL not configured');
  const when = fmtWhen(startIso);
  return {
    from: env.MAIL_FROM, to,
    subject: `Your EMM session is confirmed: ${when}`,
    text: `Hi ${name},\n\nYour ${label} with ${proName} is confirmed for ${when} (Sri Lanka time).\n` +
      (meetLink ? `Join your video session: ${meetLink}\nJust open it at your session time; your practitioner will let you in.\n` : 'EMM will send you your video link separately.\n') +
      `\nNeed to reschedule? Please give at least 24 hours' notice.\n\nEMM`,
  };
}

export function conflictMail({ to, name, proName, label, startIso }, env = process.env) {
  if (!env.SMTP_URL) throw new Error('SMTP_URL not configured');
  const when = fmtWhen(startIso);
  return {
    from: env.MAIL_FROM, to,
    subject: `About your EMM booking on ${when}`,
    text: `Hi ${name},\n\nWe received your payment for your ${label} with ${proName} on ${when} (Sri Lanka time). ` +
      `While it was being processed, that time was taken by another booking, so we could not confirm it.\n\n` +
      `EMM will contact you shortly to rebook a new time or refund your payment. There is nothing you need to do.\n\nEMM`,
  };
}

const MISSING_TEXT = {
  calendar_event: () => 'The Google Calendar event and video link were not created after repeated attempts.\n' +
    'Create the event by hand and send a video link to the client.',
  confirmation_email: (meetLink) => 'The confirmation email was not sent after repeated attempts.\n' +
    'Send it to the client by hand.' + (meetLink ? `\nVideo link: ${meetLink}` : ''),
  meet_link: () => 'The calendar event was created but no video link was returned.\n' +
    "The client's confirmation says EMM will send the link separately. Add a video link to the event, or send one to the client by hand.",
};

export function adminAlertMail({ reason, booking, missing = [], meetLink = null }, env = process.env) {
  if (!env.SMTP_URL || !env.CONTACT_TO) throw new Error('SMTP_URL / CONTACT_TO not configured');
  if (reason !== 'incomplete' && reason !== 'conflict') throw new Error('unknown alert reason');
  if (reason === 'incomplete') {
    if (!missing.length) throw new Error('incomplete alert needs a missing item');
    for (const m of missing) if (!Object.hasOwn(MISSING_TEXT, m)) throw new Error('unknown missing item: ' + m);
  }
  const when = fmtWhen(booking.startIso);
  const head = reason === 'incomplete' ? 'ACTION NEEDED: paid booking incomplete' : 'ACTION NEEDED: paid booking in conflict';
  // Subject carries no client-supplied text; notes are never printed (they may hold sensitive information).
  const block = reason === 'incomplete'
    ? 'This paid booking could not be completed automatically.\n\n' + missing.map((m) => MISSING_TEXT[m](meetLink)).join('\n\n')
    : 'This booking was paid after its hold lapsed, and the slot had already been taken by another booking.\n' +
      'The client has been emailed that EMM will contact them.\n' +
      'Please rebook the client or refund the payment by hand in the PayHere dashboard.';
  return {
    from: env.MAIL_FROM, to: env.CONTACT_TO,
    subject: `${head}: ${booking.proName}, ${when} [${booking.id}]`,
    text: `Booking id: ${booking.id}\nClient: ${booking.name}\nEmail: ${booking.email}\nPhone: ${booking.phone || '-'}\n` +
      `Practitioner: ${booking.proName}\nSession: ${booking.label}\nStart: ${when} (Sri Lanka time)\n\n${block}\n`,
  };
}

export async function sendConfirmation(args) { const msg = confirmationMail(args); await transport().sendMail(msg); }
export async function sendConflict(args) { const msg = conflictMail(args); await transport().sendMail(msg); }
export async function sendAdminAlert(args) { const msg = adminAlertMail(args); await transport().sendMail(msg); }

// Unlike confirmations, contact messages must never be dropped silently: throw if mail is not configured.
export async function sendContact({ name, email, phone, subject, message }) {
  if (!process.env.SMTP_URL || !process.env.CONTACT_TO) throw new Error('SMTP_URL / CONTACT_TO not configured');
  await transport().sendMail({
    from: process.env.MAIL_FROM, to: process.env.CONTACT_TO, replyTo: email,
    subject: `Website enquiry${subject ? ` (${subject})` : ''}: ${name}`,
    text: `Name: ${name}\nEmail: ${email}\nPhone: ${phone || '-'}\nTopic: ${subject || '-'}\n\n${message}`,
  });
}

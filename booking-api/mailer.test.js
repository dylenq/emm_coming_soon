// Wording, recipient, guard and SMTP-timeout tests for the mail builders.
import test from 'node:test';
import assert from 'node:assert/strict';
import nodemailer from 'nodemailer';
import { confirmationMail, conflictMail, adminAlertMail, sendConfirmation, smtpUrlWithTimeouts } from './mailer.js';

const env = { SMTP_URL: 'smtp://localhost', MAIL_FROM: 'EMM <b@x.lk>', CONTACT_TO: 'owner@x.lk' };
const booking = { id: 'b1', name: 'Ana Evil', email: 'ana@x.lk', phone: '0771234567', proName: 'Nimethri Gunasekara', label: 'Online session (60 min)', startIso: '2026-12-07T04:30:00.000Z' };
const when = new Date(booking.startIso).toLocaleString('en-GB', { timeZone: 'Asia/Colombo', dateStyle: 'full', timeStyle: 'short' });
const cargs = { to: booking.email, name: 'Ana Evil', proName: booking.proName, label: booking.label, startIso: booking.startIso };

test('confirmation with a Meet link includes the link', () => {
  const m = confirmationMail({ ...cargs, meetLink: 'https://meet.example/x' }, env);
  assert.ok(m.text.includes('Join your video session: https://meet.example/x'));
  assert.ok(m.text.includes('open it at your session time; your practitioner will let you in'));
  assert.ok(m.subject.includes('confirmed'));
  assert.equal(m.to, 'ana@x.lk');
  assert.equal(m.from, 'EMM <b@x.lk>');
});

test('confirmation without a Meet link names no link and says EMM will send it separately', () => {
  const m = confirmationMail({ ...cargs, meetLink: null }, env);
  assert.ok(!m.text.includes('Join your video session'));
  assert.ok(m.text.includes('video link') && !m.text.includes('Google Meet'));
  assert.ok(!m.text.includes('http'));
  assert.match(m.text, /separately/);
});

test('conflict email tells the client the slot was taken and EMM will rebook or refund', () => {
  const m = conflictMail({ ...cargs, clashId: 'other-123', clashName: 'Zed Other' }, env);
  for (const w of ['taken', 'rebook', 'refund']) assert.ok(m.text.includes(w), w);
  for (const w of ['other-123', 'Zed Other']) assert.ok(!m.subject.includes(w) && !m.text.includes(w), w);
});

test('admin alert for an incomplete booking goes to CONTACT_TO with the D-07 fields and what is missing', () => {
  const m = adminAlertMail({ reason: 'incomplete', booking, missing: ['calendar_event'] }, env);
  assert.equal(m.to, 'owner@x.lk');
  for (const w of [booking.id, booking.name, booking.email, booking.phone, booking.proName, booking.label, when]) assert.ok(m.text.includes(w), w);
  assert.ok(m.text.includes('by hand') && m.text.includes('were not created'));
  assert.ok(!m.text.includes('confirmation email was not sent'));
  const both = adminAlertMail({ reason: 'incomplete', booking, missing: ['calendar_event', 'confirmation_email'] }, env);
  assert.ok(both.text.includes('were not created') && both.text.includes('confirmation email was not sent'));
});

test('admin alert names the Meet link when only the confirmation is missing', () => {
  const m = adminAlertMail({ reason: 'incomplete', booking, missing: ['confirmation_email'], meetLink: 'https://meet.example/z' }, env);
  assert.ok(m.text.includes('https://meet.example/z'));
  assert.ok(!m.text.includes('Meet'));
});

test('admin alert for a conflict says rebook or refund by hand', () => {
  const m = adminAlertMail({ reason: 'conflict', booking }, env);
  assert.ok(m.text.includes('refund') && m.text.includes('rebook') && m.text.includes('by hand'));
});

test('admin alert never includes session notes', () => {
  for (const reason of ['incomplete', 'conflict']) {
    const m = adminAlertMail({ reason, booking: { ...booking, notes: 'SENSITIVE-NOTE' }, missing: ['calendar_event'] }, env);
    assert.ok(!m.subject.includes('SENSITIVE-NOTE') && !m.text.includes('SENSITIVE-NOTE'));
  }
});

test('subjects never contain client-supplied text', () => {
  const subjects = [
    confirmationMail({ ...cargs, meetLink: null }, env).subject,
    conflictMail(cargs, env).subject,
    adminAlertMail({ reason: 'incomplete', booking, missing: ['meet_link'] }, env).subject,
    adminAlertMail({ reason: 'conflict', booking }, env).subject,
  ];
  for (const s of subjects) assert.ok(!s.includes('Ana Evil') && !s.includes('Ana'), s);
});

test('builders throw when mail is not configured', () => {
  assert.throws(() => confirmationMail(cargs, {}), /SMTP_URL/);
  assert.throws(() => conflictMail(cargs, {}), /SMTP_URL/);
  assert.throws(() => adminAlertMail({ reason: 'conflict', booking }, { SMTP_URL: 'smtp://localhost' }), /CONTACT_TO/);
  assert.throws(() => adminAlertMail({ reason: 'other', booking }, env));
  assert.throws(() => adminAlertMail({ reason: 'incomplete', booking, missing: [] }, env));
  assert.throws(() => adminAlertMail({ reason: 'incomplete', booking, missing: ['calendar_evnt'] }, env));
});

test('sendConfirmation rejects instead of skipping when SMTP_URL is unset', async (t) => {
  const prev = process.env.SMTP_URL;
  delete process.env.SMTP_URL;
  t.after(() => { if (prev !== undefined) process.env.SMTP_URL = prev; });
  await assert.rejects(sendConfirmation(cargs), /SMTP_URL/);
});

test('admin alert for an event created without a Meet link tells the owner to send it by hand (D-13)', () => {
  const m = adminAlertMail({ reason: 'incomplete', booking, missing: ['meet_link'], meetLink: null }, env);
  assert.equal(m.to, 'owner@x.lk');
  for (const w of ['no video link was returned', 'by hand', booking.id, booking.email]) assert.ok(m.text.includes(w), w);
  assert.ok(!m.text.includes('were not created') && !m.text.includes('confirmation email was not sent'));
  const both = adminAlertMail({ reason: 'incomplete', booking, missing: ['confirmation_email', 'meet_link'] }, env);
  assert.ok(both.text.includes('confirmation email was not sent') && both.text.includes('no video link was returned'));
});

test('SMTP timeouts are added only where the operator has not set them, and nodemailer reads them (D-03)', () => {
  assert.equal(smtpUrlWithTimeouts('smtp://h:25'), 'smtp://h:25?connectionTimeout=30000&greetingTimeout=15000&socketTimeout=60000');
  assert.equal(smtpUrlWithTimeouts('smtp://h?pool=true'), 'smtp://h?pool=true&connectionTimeout=30000&greetingTimeout=15000&socketTimeout=60000');
  assert.equal(smtpUrlWithTimeouts('smtp://h?socketTimeout=5000'), 'smtp://h?socketTimeout=5000&connectionTimeout=30000&greetingTimeout=15000');
  const o = nodemailer.createTransport(smtpUrlWithTimeouts('smtp://localhost?jsonTransport=true')).options;
  assert.deepEqual([o.connectionTimeout, o.greetingTimeout, o.socketTimeout], [30000, 15000, 60000]);
  const o2 = nodemailer.createTransport(smtpUrlWithTimeouts('smtp://localhost?jsonTransport=true&socketTimeout=5000')).options;
  assert.equal(o2.socketTimeout, 5000);
});

// Runs the real js/booking.js against a fake DOM and a real createApp server, so a miswired flag, hook or element id fails here instead of in a browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { openDb } from './db.js';
import { createApp } from './server.js';
import { CATALOG, MIXED_CATALOG, makeStubs, nextWeekday } from './testkit.js';

// Kept local: each test file runs in its own process.
const ENV = { PAYHERE_MERCHANT_ID: 'M1', PAYHERE_MERCHANT_SECRET: 'sec', SITE_ORIGIN: 'http://site.test', API_BASE_URL: 'http://api.test' };
const BOOKING_JS = readFileSync(new URL('../js/booking.js', import.meta.url), 'utf8');
const PAGE_HTML = readFileSync(new URL('../professionals.html', import.meta.url), 'utf8');
const REAL_PROFESSIONALS = JSON.parse(readFileSync(new URL('./catalog.json', import.meta.url), 'utf8')).professionals;
// Every element id the script asks the document for, so the fake page always contains all of them.
const LOOKED_UP_IDS = [...new Set([...BOOKING_JS.matchAll(/\$\("([^"]+)"\)/g)].map((m) => m[1]))];
// The element the script keeps in its `form` constant (it needs reset()).
const FORM_ID = /const form = \$\("([^"]+)"\)/.exec(BOOKING_JS)?.[1];

// Polls fn (sync or async) every 20 ms until it is truthy; throws once ms have passed.
async function until(fn, ms = 3000) {
  const deadline = Date.now() + ms;
  for (;;) {
    if (await fn()) return;
    if (Date.now() >= deadline) throw new Error(`condition not met within ${ms} ms: ${fn}`);
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

// A real app on an ephemeral port with an in-memory database and stubbed Google and SMTP.
async function startServer(t, catalog) {
  const db = openDb(':memory:');
  const stubs = makeStubs();
  const { app } = createApp({ db, catalog, env: ENV, calendar: stubs.calendar, mailer: stubs.mailer });
  const server = app.listen(0);
  await once(server, 'listening');
  t.after(() => server.close());
  return { db, stubs, base: `http://127.0.0.1:${server.address().port}` };
}

// One fake page: runs js/booking.js in a vm context with a minimal DOM. buttonIds become [data-book] buttons that
// exist before the script runs. The fake classes live inside so they write into this page's own state.
function makePage({ base, fetchImpl, buttonIds = [] }) {
  const state = { focused: null, opened: [], alerts: [], htmlWrites: [], submitted: [], body: { style: {} } };

  class FakeEl {
    constructor(id) {
      this.id = id;
      this.style = {};
      this.attrs = {};
      this.children = [];
      this.listeners = {};
      this.selectedIndex = 0;
      this.name = '';
      this.disabled = false;
      this.value = '';
      this.text = '';
      this.html = '';
    }
    clearChildren() { this.children = []; }
    get textContent() { return this.text; }
    set textContent(v) { this.text = String(v); this.clearChildren(); }
    get innerHTML() { return this.html; }
    set innerHTML(v) { this.html = String(v); state.htmlWrites.push(this.html); this.clearChildren(); }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    getAttribute(k) { return Object.hasOwn(this.attrs, k) ? this.attrs[k] : null; }
    addEventListener(type, fn) { (this.listeners[type] ??= []).push(fn); }
    appendChild(child) { this.children.push(child); return child; }
    querySelectorAll() { return [...this.children]; }
    focus() { state.focused = this; }
    checkValidity() { return true; }
    reportValidity() {}
    submit() { state.submitted.push({ action: this.action, fields: Object.fromEntries(this.children.map((c) => [c.name, c.value])) }); }
    // The slot, submit and open handlers are async, so wait for every listener to settle.
    async fire(type) {
      const event = { preventDefault() {}, target: this };
      await Promise.allSettled((this.listeners[type] ?? []).map(async (fn) => fn(event)));
    }
    click() { return this.fire('click'); }
  }

  class FakeSelect extends FakeEl {
    clearChildren() { super.clearChildren(); this.selectedIndex = 0; }
    get value() { return this.children[this.selectedIndex]?.value ?? ''; }
    set value(v) {
      const i = this.children.findIndex((c) => c.value === v);
      if (i >= 0) this.selectedIndex = i;
    }
  }

  const elements = new Map(LOOKED_UP_IDS.map((id) => [id, id === 'bk-type' ? new FakeSelect(id) : new FakeEl(id)]));
  const form = elements.get(FORM_ID);
  if (!form) throw new Error('js/booking.js no longer keeps a form element in a `form` constant');
  form.reset = () => {
    for (const id of ['client-name', 'client-email', 'client-phone', 'session-notes', 'bk-date']) {
      const el = elements.get(id);
      if (el) el.value = '';
    }
    const type = elements.get('bk-type');
    if (type) type.selectedIndex = 0;
  };

  const buttons = {};
  for (const id of buttonIds) {
    buttons[id] = new FakeEl('');
    buttons[id].setAttribute('data-book', id);
  }

  const sandbox = {
    document: {
      body: state.body,
      getElementById: (id) => elements.get(id) ?? null,
      querySelectorAll: (selector) => (selector === '[data-book]' ? Object.values(buttons) : []),
      createElement: () => new FakeEl(''),
    },
    window: { addEventListener() {}, open(...args) { state.opened.push(args); return null; } },
    fetch: fetchImpl ?? ((path, opts) => fetch(base + path, opts)),
    alert: (message) => { state.alerts.push(message); },
    console,
  };
  const context = vm.createContext(sandbox);
  vm.runInContext(BOOKING_JS, context, { filename: 'js/booking.js' });

  return {
    state,
    buttons,
    el: (id) => elements.get(id),
    open: (proId) => vm.runInContext(`window.openBookingModal(${JSON.stringify(proId)})`, context),
  };
}

test('tracer: a practitioner without real online data is refused by the API and loses its Book button, a complete one keeps both', async (t) => {
  const catalog = { open: CATALOG.nimethri, closed: { ...CATALOG.nimethri, calendarId: 'REPLACE@group.calendar.google.com' } };
  const { db, stubs, base } = await startServer(t, catalog);
  const queried = [];
  stubs.calendar.freeBusy = async (calendarId) => { queried.push(calendarId); return []; };

  const res = await fetch(`${base}/api/catalog`);
  assert.equal(res.status, 200);
  const text = await res.text();
  const entries = JSON.parse(text);
  const open = entries.find((e) => e.id === 'open');
  const closed = entries.find((e) => e.id === 'closed');
  assert.equal(open.online, true);
  assert.equal(open.sessions.length, 1);
  assert.equal(closed.online, false);
  assert.equal(closed.inPerson, false);
  assert.deepEqual(closed.sessions, []);
  assert.ok(!text.includes('cal@example.test'), 'a calendar ID reached the public catalog');
  assert.ok(!text.includes('REPLACE'), 'a placeholder calendar ID reached the public catalog');

  // The server refuses the request itself, whatever the browser shows.
  const gated = await fetch(`${base}/api/slots?pro=closed&type=mindfulness-60&date=2030-01-07`);
  assert.equal(gated.status, 403);
  assert.deepEqual(await gated.json(), { error: 'Online booking is not available for this practitioner' });
  assert.deepEqual(queried, []);
  const allowed = await fetch(`${base}/api/slots?pro=open&type=mindfulness-60&date=2030-01-07`);
  assert.equal(allowed.status, 200);
  assert.deepEqual(queried, ['cal@example.test']);

  const booked = await fetch(`${base}/api/bookings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pro: 'closed', type: 'mindfulness-60', start: '2030-01-07T03:30:00.000Z', name: 'Ana Perera', email: 'ana@x.lk', phone: '0771234567' }),
  });
  assert.equal(booked.status, 403);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM bookings').get().n, 0);

  // The page: the Book button of the practitioner without real data disappears, the complete one opens the form.
  const page = makePage({ base, buttonIds: ['open', 'closed'] });
  await until(() => page.buttons.closed.style.display === 'none');
  assert.notEqual(page.buttons.open.style.display, 'none');
  await page.buttons.open.click();
  await until(() => page.el('booking-modal').style.display === 'block');
});

test('tracer: if the catalog cannot be loaded the Book buttons stay visible and a click shows the alert', async () => {
  const page = makePage({ buttonIds: ['open', 'closed'], fetchImpl: () => Promise.reject(new Error('network down')) });
  await new Promise((resolve) => setImmediate(resolve));
  await new Promise((resolve) => setImmediate(resolve));
  assert.notEqual(page.buttons.open.style.display, 'none');
  assert.notEqual(page.buttons.closed.style.display, 'none');
  await page.buttons.open.click();
  const shown = page.el('booking-modal').style.display;
  assert.ok(shown === undefined || shown === 'none', `the modal opened without a catalog (display ${shown})`);
  assert.equal(page.state.alerts.length, 1);
  assert.match(page.state.alerts[0], /temporarily unavailable/);
});

test('wiring: professionals.html carries one data-book hook per catalog practitioner and loads script.min.js before booking.js', () => {
  const hooks = [...PAGE_HTML.matchAll(/data-book="([^"]+)"/g)].map((m) => m[1]).sort();
  assert.deepEqual(hooks, Object.keys(REAL_PROFESSIONALS).sort());
  assert.ok(!/onclick\s*=\s*["'][^"']*openBookingModal/i.test(PAGE_HTML), 'a Book button still has an inline click handler');
  // The legacy opener in script.min.js is only replaced because booking.js loads after it.
  const legacy = PAGE_HTML.indexOf('js/script.min.js');
  const booking = PAGE_HTML.indexOf('js/booking.js');
  assert.ok(legacy > -1 && legacy < booking, 'js/script.min.js must load before js/booking.js');
});

test('wiring: every element id looked up by js/booking.js exists exactly once in professionals.html', () => {
  assert.ok(LOOKED_UP_IDS.length > 0, 'no element ids found in js/booking.js');
  for (const id of LOOKED_UP_IDS) {
    assert.equal(PAGE_HTML.split(`id="${id}"`).length - 1, 1, `#${id} should appear exactly once in professionals.html`);
  }
});

// The choice step: the modal opens on "Online or in-person?" before the booking form.

// A real server for the given catalog plus a page whose Book buttons are the catalog ids, with the modal opened for proId.
async function openChoice(t, catalog, proId) {
  const server = await startServer(t, catalog);
  const page = makePage({ base: server.base, buttonIds: Object.keys(catalog) });
  await page.buttons[proId].click();
  return { ...server, page };
}

// style.display is undefined or '' until the script hides an element, so anything but 'none' counts as shown.
const isShown = (el) => el.style.display !== 'none';

test('choice step: Book opens the modal on "Online or in-person?" with both cards and the booking form hidden', async (t) => {
  const { page } = await openChoice(t, { both: MIXED_CATALOG.both }, 'both');
  assert.equal(page.el('booking-modal').style.display, 'block');
  assert.equal(page.state.body.style.overflow, 'hidden');
  assert.ok(isShown(page.el('bk-choice')), 'the choice step is hidden');
  assert.equal(page.el(FORM_ID).style.display, 'none');
  for (const id of ['bk-choice-online', 'bk-choice-inperson']) {
    assert.ok(isShown(page.el(id)), `#${id} is hidden`);
    assert.equal(page.el(id).getAttribute('aria-checked'), 'false');
  }
  assert.equal(page.el('bk-choice-note').textContent, '');
  assert.equal(page.el('modal-title').textContent, 'Book a session with Both Options');
  assert.equal(page.state.focused?.id, 'bk-choice-online');
});

test('choice step: choosing Online shows the existing form with the session types and price', async (t) => {
  const { page } = await openChoice(t, { both: MIXED_CATALOG.both }, 'both');
  await page.el('bk-choice-online').click();
  assert.equal(page.el('bk-choice').style.display, 'none');
  assert.ok(isShown(page.el(FORM_ID)), 'the booking form is still hidden');
  const type = page.el('bk-type');
  assert.deepEqual(type.children.map((c) => c.value), ['mindfulness-60']);
  assert.equal(type.children[0].textContent, 'Online session (60 min)');
  assert.equal(page.el('bk-price').textContent, 'LKR 4,000 · 60 minutes');
  assert.equal(page.el('bk-choice-online').getAttribute('aria-checked'), 'true');
  assert.equal(page.el('bk-date').value, '');
  assert.equal(page.state.focused?.id, 'bk-type');
});

test('choice step: the online path continues through date, slot and details to the PayHere form with a pending booking', async (t) => {
  const { db, page } = await openChoice(t, { both: MIXED_CATALOG.both }, 'both');
  await page.el('bk-choice-online').click();
  const date = nextWeekday(1);
  page.el('bk-date').value = date;
  await page.el('bk-date').fire('change');
  const slots = page.el('bk-slots');
  await until(() => slots.children.some((c) => c.getAttribute('role') === 'radio'));
  await slots.children[0].click();
  page.el('client-name').value = 'Ana Perera';
  page.el('client-email').value = 'ana@x.lk';
  page.el('client-phone').value = '0771234567';
  page.el('session-notes').value = '';
  await page.el(FORM_ID).fire('submit');

  assert.equal(page.state.submitted.length, 1);
  const [sent] = page.state.submitted;
  assert.equal(sent.action, 'https://sandbox.payhere.lk/pay/checkout');
  assert.ok(sent.fields.order_id, 'the PayHere form has no order id');
  assert.equal(sent.fields.amount, '4000.00');
  const rows = db.prepare('SELECT * FROM bookings').all();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].status, 'pending');
  assert.equal(rows[0].pro, 'both');
  assert.equal(rows[0].start, new Date(`${date}T09:00:00+05:30`).toISOString());
});

test('choice step: choosing In person opens the doc.lk page in a new tab with noopener and closes the modal', async (t) => {
  const { page } = await openChoice(t, { both: MIXED_CATALOG.both }, 'both');
  await page.el('bk-choice-inperson').click();
  assert.deepEqual(page.state.opened, [['https://doc.lk/fixture/both', '_blank', 'noopener']]);
  assert.equal(page.el('booking-modal').style.display, 'none');
  assert.equal(page.state.body.style.overflow, 'auto');
  assert.ok(page.state.focused === page.buttons.both, 'focus did not return to the Book button');
});

test('choice step: Back returns to the choice step and clears session type, date and slot but keeps the client details (D-04)', async (t) => {
  const catalog = {
    both: {
      ...MIXED_CATALOG.both,
      sessions: {
        'a-60': { label: 'First (60 min)', minutes: 60, priceLKR: 4000 },
        'b-90': { label: 'Second (90 min)', minutes: 90, priceLKR: 6000 },
      },
    },
  };
  const { db, page } = await openChoice(t, catalog, 'both');
  await page.el('bk-choice-online').click();
  page.el('bk-type').value = 'b-90';
  await page.el('bk-type').fire('change');
  assert.equal(page.el('bk-price').textContent, 'LKR 6,000 · 90 minutes');
  page.el('bk-date').value = nextWeekday(1);
  await page.el('bk-date').fire('change');
  const slots = page.el('bk-slots');
  await until(() => slots.children.some((c) => c.getAttribute('role') === 'radio'));
  await slots.children[0].click();
  page.el('client-name').value = 'Ana Perera';
  page.el('client-phone').value = '0771234567';
  page.el('bk-error').textContent = 'That time is no longer available';

  await page.el('bk-back').click();
  assert.ok(isShown(page.el('bk-choice')), 'Back did not return to the choice step');
  assert.equal(page.el(FORM_ID).style.display, 'none');
  assert.equal(page.state.focused?.id, 'bk-choice-online');
  for (const id of ['bk-choice-online', 'bk-choice-inperson']) assert.equal(page.el(id).getAttribute('aria-checked'), 'false');
  assert.equal(page.el('bk-error').textContent, '');
  assert.equal(page.el('bk-date').value, '');
  assert.equal(slots.children.length, 0);

  await page.el('bk-choice-online').click();
  assert.equal(page.el('bk-type').value, 'a-60');
  assert.equal(page.el('bk-price').textContent, 'LKR 4,000 · 60 minutes');
  assert.equal(page.el('bk-date').value, '');
  assert.equal(page.el('client-name').value, 'Ana Perera');
  await page.el(FORM_ID).fire('submit');
  assert.equal(page.el('bk-error').textContent, 'Please choose a date and time.');
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM bookings').get().n, 0);
});

test('choice step: a practitioner with one option still sees the step, with the other card absent and a coming-soon note (D-03)', async (t) => {
  const { base } = await startServer(t, MIXED_CATALOG);
  const page = makePage({ base, buttonIds: ['online-only', 'in-person-only'] });

  await page.buttons['online-only'].click();
  assert.ok(isShown(page.el('bk-choice')), 'the choice step was skipped');
  assert.ok(isShown(page.el('bk-choice-online')));
  assert.equal(page.el('bk-choice-inperson').style.display, 'none');
  assert.equal(page.el('bk-choice-note').textContent, 'In-person sessions with Online Only coming soon');
  assert.equal(page.state.focused?.id, 'bk-choice-online');

  await page.buttons['in-person-only'].click();
  assert.ok(isShown(page.el('bk-choice')), 'the choice step was skipped');
  assert.equal(page.el('bk-choice-online').style.display, 'none');
  assert.ok(isShown(page.el('bk-choice-inperson')));
  assert.equal(page.el('bk-choice-note').textContent, 'Online sessions with In Person Only coming soon');
  assert.equal(page.state.focused?.id, 'bk-choice-inperson');
});

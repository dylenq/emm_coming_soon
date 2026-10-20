// Regression checks: legacy booking wizard is gone from the site scripts and no placeholder content or CSS remains.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const path = (rel) => fileURLToPath(new URL('../' + rel, import.meta.url));
const read = (rel) => readFileSync(path(rel), 'utf8');
const pages = readdirSync(path('.')).filter((f) => f.endsWith('.html'));

const WIZARD = [
  /\bcurrentStep\b/, /\bcurrentService\b/, /\btotalSteps\b/, /\bnextStep\b/, /\bprevStep\b/,
  /\bshowStep\b/, /\bvalidateCurrentStep\b/, /\bresetBookingForm\b/, /\bupdateBookingSummary\b/,
  /\bupdateProgressIndicator\b/, /\bhandleBookingFormSubmit\b/, /Booking request submitted successfully/,
  /preferred-date/, /preferred-time/, /booking-form(?!-v2)/,
];

test('legacy wizard symbols and fake-success string are absent from script.js and script.min.js', () => {
  for (const f of ['js/script.js', 'js/script.min.js']) {
    const src = read(f);
    for (const re of WIZARD) assert.ok(!re.test(src), `${f} still matches ${re}`);
  }
});

test('script.js keeps the functions the live booking modal and contact form rely on', () => {
  const src = read('js/script.js');
  for (const fn of ['showSuccessMessage', 'closeModal', 'handleModalClick', 'handleKeyboardEvents', 'handleContactFormSubmit']) {
    assert.match(src, new RegExp(`function ${fn}\\(`), `${fn} missing`);
  }
});

test('professionals page and booking.js still wire the live modal', () => {
  const pro = read('professionals.html');
  assert.ok(pro.includes('closeModal()'));
  assert.ok(pro.includes('booking-form-v2'));
  assert.ok(read('js/booking.js').includes('window.openBookingModal'));
});

test('site scripts parse', () => {
  for (const f of ['js/script.js', 'js/script.min.js']) {
    const r = spawnSync(process.execPath, ['--check', path(f)]);
    assert.equal(r.status, 0, `${f}: ${r.stderr}`);
  }
});

test('no root page contains Coming Soon, TODO, Lorem ipsum or content-placeholder', () => {
  for (const f of pages) {
    const src = read(f);
    assert.ok(!/coming soon/i.test(src), `${f}: Coming Soon`);
    assert.ok(!/\bTODO\b/.test(src), `${f}: TODO`);
    assert.ok(!/lorem ipsum/i.test(src), `${f}: Lorem`);
    assert.ok(!src.includes('content-placeholder'), `${f}: content-placeholder`);
  }
});

test('placeholder CSS is removed from source and min', () => {
  for (const f of ['css/styles.css', 'css/styles.min.css']) {
    assert.ok(!read(f).includes('content-placeholder'), `${f} still has content-placeholder`);
  }
  assert.ok(!read('css/styles.css').includes('.story-image:not(:has(img))'));
});

test('about page has no empty story-image slot and keeps the single-column story rule', () => {
  assert.ok(!/<div class="story-image">/.test(read('about.html')));
  assert.ok(read('css/styles.css').includes('.story-content:not(:has(.story-image img))'));
});

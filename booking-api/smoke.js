// End-to-end smoke check for a deployed (sandbox) container: node smoke.js <BASE_URL> [--book] [--send-contact] [--site-url <origin>].
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const TIMEOUT_MS = 10000;
const USAGE = 'usage: node smoke.js <BASE_URL> [--book] [--send-contact] [--site-url <origin>]';

// Returns { baseUrl, book, sendContact, siteUrl } or { error }. Only http(s) URLs are accepted; --site-url must be a plain origin.
export function parseArgs(argv) {
  const out = { baseUrl: null, book: false, sendContact: false, siteUrl: undefined };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--book') out.book = true;
    else if (a === '--send-contact') out.sendContact = true;
    else if (a === '--site-url') {
      const v = argv[i + 1];
      if (!v || v.startsWith('--')) return { error: USAGE };
      let su;
      try { su = new URL(v); } catch { return { error: USAGE }; }
      if ((su.protocol !== 'http:' && su.protocol !== 'https:') || su.origin !== v.replace(/\/+$/, '')) return { error: USAGE };
      out.siteUrl = su.origin;
      i += 1;
    }
    else if (a.startsWith('--') || out.baseUrl) return { error: USAGE };
    else out.baseUrl = a;
  }
  if (!out.baseUrl) return { error: USAGE };
  let u;
  try { u = new URL(out.baseUrl); } catch { return { error: USAGE }; }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return { error: USAGE };
  out.baseUrl = out.baseUrl.replace(/\/+$/, '');
  return out;
}

const SANDBOX_ACTION = 'https://sandbox.payhere.lk/pay/checkout';
const CHECKOUT_FIELDS = ['merchant_id', 'order_id', 'amount', 'currency', 'hash', 'notify_url', 'return_url'];
// Must answer exactly 403 or 404. /server.js, /.env and /bookings.db exist in the production image (/app, outside /app/public) but must never be served; they 404 in the dev preview too.
const BLOCKED_PATHS = ['/.git/config', '/.planning/ROADMAP.md', '/server.js', '/.env', '/bookings.db'];
const TEST_EMAIL = 'smoke-test@example.invalid';
const SLOT_DAYS = 14;

export async function runSmoke({ baseUrl, book = false, sendContact = false, siteUrl, log = console.log, fetchImpl = fetch }) {
  const results = [];
  // Every check logs exactly one line; reasons hold status codes and field names only, never bodies or secrets.
  async function check(name, fn) {
    try {
      const note = await fn();
      results.push({ name, ok: true });
      log(typeof note === 'string' ? `${note} ${name}` : `PASS ${name}`);
    } catch (e) {
      results.push({ name, ok: false });
      log(`FAIL ${name}: ${e?.message ?? 'error'}`);
    }
  }
  const send = (path, init = {}) => fetchImpl(baseUrl + path, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS), redirect: 'manual' });
  const get = (path) => send(path);
  const expectStatus = async (path, want = 200) => {
    const res = await get(path);
    if (res.status !== want) throw new Error(`${path} answered ${res.status}`);
    return res;
  };
  // POSTs live only here, so the default (read-only) run cannot reach them.
  const postJson = (path, body) => send(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

  let homeHtml = '';
  let sitemap = '';
  let catalog = [];
  let found = null; // { pro, type, start } for --book
  let stopped = false;

  await check('home page', async () => { homeHtml = await (await expectStatus('/')).text(); });
  await check('professionals page', async () => { await expectStatus('/professionals.html'); });
  await check('sitemap', async () => { sitemap = await (await expectStatus('/sitemap.xml')).text(); });
  await check('canonical tag', async () => {
    // The domain is a launch-time choice, so it comes from the sitemap (or --site-url), not from BASE_URL.
    const loc = sitemap.match(/<loc>\s*([^<\s]+)\s*<\/loc>/)?.[1];
    let origin;
    try { origin = new URL(siteUrl ?? loc).origin; } catch { throw new Error('no site domain (sitemap loc or --site-url)'); }
    const tag = homeHtml.match(/<link\b[^>]*\brel=["']canonical["'][^>]*>/i)?.[0];
    const href = tag?.match(/\bhref=["']([^"']+)["']/i)?.[1];
    if (!href) throw new Error('no canonical link on /');
    let hrefOrigin;
    try { hrefOrigin = new URL(href, baseUrl).origin; } catch { throw new Error('canonical is not a valid URL'); }
    if (hrefOrigin !== origin) throw new Error('canonical is not on the configured domain');
  });
  for (const path of BLOCKED_PATHS) {
    await check(`blocked ${path}`, async () => {
      const res = await get(path);
      if (res.status !== 403 && res.status !== 404) throw new Error(`${path} answered ${res.status}, expected 403 or 404`);
    });
  }
  await check('catalog', async () => {
    catalog = await (await expectStatus('/api/catalog')).json();
    if (!Array.isArray(catalog) || catalog.length < 1) throw new Error('no practitioners');
  });
  await check('open slots in 14 days', async () => {
    const pro = catalog.find((p) => p.online === true && p.sessions?.length);
    if (!pro) throw new Error('no online-bookable practitioner');
    const type = pro.sessions[0].id;
    let lastStatus = 'none';
    for (let i = 0; i < SLOT_DAYS; i += 1) {
      const date = new Date(Date.now() + i * 86400e3).toLocaleDateString('en-CA', { timeZone: 'Asia/Colombo' });
      const res = await get(`/api/slots?pro=${encodeURIComponent(pro.id)}&type=${encodeURIComponent(type)}&date=${date}`);
      lastStatus = res.status;
      if (res.status !== 200) continue;
      const { slots } = await res.json().catch(() => ({}));
      if (Array.isArray(slots) && slots.length >= 1) { found = { pro: pro.id, type, start: slots[0] }; return; }
    }
    throw new Error(`no slot found in ${SLOT_DAYS} days (last status ${lastStatus})`);
  });
  await check('doc.lk links', async () => {
    const urls = catalog.map((p) => p.docUrl).filter(Boolean);
    if (!urls.length) return 'SKIP';
    for (const u of urls) {
      let url;
      try { url = new URL(u); } catch { throw new Error('a docUrl is not a valid URL'); }
      if (url.protocol !== 'https:' || (url.hostname !== 'doc.lk' && url.hostname !== 'www.doc.lk')) throw new Error('a docUrl is not an https doc.lk link');
    }
  });

  if (book) {
    log('WARN --book leaves a pending booking that holds the slot for 10 minutes');
    await check('booking checkout (sandbox)', async () => {
      // Refuse before any POST: a live (or unknown) deployment must not get a booking row.
      const mode = await get('/api/config').then((r) => (r.status === 200 ? r.json() : {})).catch(() => ({}));
      if (mode.payments !== 'sandbox') { stopped = true; throw new Error(`payments mode is ${mode.payments ?? 'unknown'}, refusing to book`); }
      if (!found) throw new Error('no open slot to book');
      const res = await postJson('/api/bookings', {
        pro: found.pro, type: found.type, start: found.start,
        name: 'Smoke Test', email: TEST_EMAIL, phone: '0770000000', notes: 'automated smoke test, ignore',
      });
      if (res.status !== 200) throw new Error(`POST /api/bookings answered ${res.status}`);
      const body = await res.json().catch(() => ({}));
      // Second line of defence; never submit the form: a live action here means the deployment is not in sandbox mode.
      if (body.action !== SANDBOX_ACTION) { stopped = true; throw new Error('non-sandbox checkout refused'); }
      const missing = CHECKOUT_FIELDS.filter((k) => !body.fields?.[k]);
      if (missing.length) throw new Error(`checkout fields missing: ${missing.join(', ')}`);
      if (!body.id) throw new Error('no booking id');
    });
  }

  if (sendContact && !stopped) {
    await check('contact form', async () => {
      const res = await postJson('/api/contact', {
        name: 'Smoke Test', email: TEST_EMAIL, subject: 'Smoke test',
        message: '[SMOKE TEST - please ignore] automated check of the contact form.', website: '',
      });
      if (res.status !== 200) throw new Error(`POST /api/contact answered ${res.status}`);
      const body = await res.json().catch(() => ({}));
      if (body.ok !== true) throw new Error('response was not ok');
    });
    log('NOTE contact delivery is a manual check: look for the test message in the CONTACT_TO inbox');
  }

  const failures = results.filter((r) => !r.ok).length;
  return { failures, results };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.error) { console.log(args.error); process.exitCode = 2; return; }
  const { failures, results } = await runSmoke(args);
  console.log(`${results.length - failures} passed, ${failures} failed`);
  process.exitCode = failures ? 1 : 0;
}

const isEntry = import.meta.main ?? (process.argv[1] ? realpathSync(process.argv[1]) === fileURLToPath(import.meta.url) : false);
if (isEntry) await main();

// End-to-end smoke check for a deployed (sandbox) container: node smoke.js <BASE_URL> [--book] [--send-contact] [--site-url <origin>].
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const TIMEOUT_MS = 10000;
const USAGE = 'usage: node smoke.js <BASE_URL> [--book] [--send-contact] [--site-url <origin>]';

// Returns { baseUrl, book, sendContact, siteUrl } or { error }. Only http(s) URLs are accepted.
export function parseArgs(argv) {
  const out = { baseUrl: null, book: false, sendContact: false, siteUrl: undefined };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--book') out.book = true;
    else if (a === '--send-contact') out.sendContact = true;
    else if (a === '--site-url') { out.siteUrl = argv[i + 1]; i += 1; }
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

export async function runSmoke({ baseUrl, log = console.log, fetchImpl = fetch }) {
  const results = [];
  // Every check logs exactly one line; reasons hold status codes and field names only, never bodies or secrets.
  async function check(name, fn) {
    try {
      await fn();
      results.push({ name, ok: true });
      log(`PASS ${name}`);
    } catch (e) {
      results.push({ name, ok: false });
      log(`FAIL ${name}: ${e?.message ?? 'error'}`);
    }
  }
  const get = (path) => fetchImpl(baseUrl + path, { signal: AbortSignal.timeout(TIMEOUT_MS), redirect: 'manual' });
  const expectStatus = async (path, want = 200) => {
    const res = await get(path);
    if (res.status !== want) throw new Error(`${path} answered ${res.status}`);
    return res;
  };

  await check('home page', () => expectStatus('/'));
  await check('catalog', async () => {
    const list = await (await expectStatus('/api/catalog')).json();
    if (!Array.isArray(list) || list.length < 1) throw new Error('no practitioners');
  });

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

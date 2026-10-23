// Unit tests for checkEnv: every production rule, the dev downgrade, and the no-values-in-messages guarantee.
import test from 'node:test';
import assert from 'node:assert/strict';
import { checkEnv, REQUIRED_ENV } from './config.js';

const OK = () => {};
const FILE = () => ({ isFile: () => true });
const DIR = () => ({ isFile: () => false });
const PROD = {
  NODE_ENV: 'production',
  SITE_ORIGIN: 'https://site.test',
  API_BASE_URL: 'https://site.test',
  SMTP_URL: 'smtp://user:smtp-canary@host',
  MAIL_FROM: 'EMM <a@site.test>',
  CONTACT_TO: 'owner@site.test',
  GOOGLE_SERVICE_ACCOUNT_JSON: '/run/secrets/key-canary.json',
  PAYHERE_SANDBOX: 'false',
};
const check = (patch = {}, accessSync = OK) => checkEnv({ ...PROD, ...patch }, { accessSync, statSync: FILE });

test('a valid production env has no errors and no warnings', () => {
  assert.deepEqual(check(), { errors: [], warnings: [] });
});

test('production: each missing or empty required variable is one error naming it', () => {
  for (const name of [...REQUIRED_ENV, 'GOOGLE_SERVICE_ACCOUNT_JSON']) {
    for (const v of [undefined, '']) {
      const { errors } = check({ [name]: v });
      assert.equal(errors.filter((e) => e.includes(name)).length, 1, name);
    }
  }
});

test('production: DEV_FAKE_CALENDAR \'1\', \'true\' and \'0\' are all errors naming it; empty is fine', () => {
  for (const v of ['1', 'true', '0']) {
    assert.ok(check({ DEV_FAKE_CALENDAR: v }).errors.some((e) => e.includes('DEV_FAKE_CALENDAR')), v);
  }
  assert.deepEqual(check({ DEV_FAKE_CALENDAR: '' }).errors, []);
});

test('production: a key path that is a directory is an error, a regular file is fine', () => {
  const env = { ...PROD, GOOGLE_SERVICE_ACCOUNT_JSON: '/run/secrets/key-canary.json' };
  const dir = checkEnv(env, { accessSync: OK, statSync: DIR });
  assert.equal(dir.errors.filter((e) => e.includes('GOOGLE_SERVICE_ACCOUNT_JSON')).length, 1);
  assert.ok(!JSON.stringify(dir).includes('key-canary'));
  assert.deepEqual(checkEnv(env, { accessSync: OK, statSync: FILE }).errors, []);
  const missing = checkEnv(env, { accessSync: OK, statSync: () => { throw new Error('ENOENT'); } });
  assert.equal(missing.errors.length, 1);
});

test('dev: everything missing is only warnings', () => {
  const { errors, warnings } = checkEnv({}, { accessSync: OK, statSync: FILE });
  assert.deepEqual(errors, []);
  assert.equal(warnings.length, REQUIRED_ENV.length + 1);
});

test('dev with the fake calendar: no key requirement, one fake-calendar warning', () => {
  const { errors, warnings } = checkEnv({ ...PROD, NODE_ENV: undefined, DEV_FAKE_CALENDAR: '1', GOOGLE_SERVICE_ACCOUNT_JSON: undefined }, { accessSync: OK, statSync: FILE });
  assert.deepEqual(errors, []);
  assert.deepEqual(warnings, ['DEV_FAKE_CALENDAR is on: no real calendar events or video links']);
});

test('production: an unreadable key file is an error without the path or the thrown text', () => {
  const { errors } = check({}, () => { throw new Error('EACCES key-canary.json'); });
  assert.deepEqual(errors, ['GOOGLE_SERVICE_ACCOUNT_JSON file is not readable']);
});

test('production: SITE_ORIGIN and API_BASE_URL must be plain http(s) origins', () => {
  for (const name of ['SITE_ORIGIN', 'API_BASE_URL']) {
    for (const bad of ['not a url', 'ftp://site.test', 'https://site.test/', 'https://site.test/path']) {
      const { errors } = check({ [name]: bad });
      assert.equal(errors.length, 1, `${name} ${bad}`);
      assert.ok(errors[0].includes(name));
      assert.ok(!errors[0].includes(bad));
    }
  }
  assert.deepEqual(check({ SITE_ORIGIN: 'http://localhost:3000' }).errors, []);
});

test('production: PAYHERE_SANDBOX other than \'false\' is one warning, never an error', () => {
  for (const v of [undefined, 'true', '']) {
    const { errors, warnings } = check({ PAYHERE_SANDBOX: v });
    assert.deepEqual(errors, []);
    assert.equal(warnings.length, 1);
    assert.ok(warnings[0].includes('PAYHERE_SANDBOX'));
  }
});

test('missing PayHere merchant variables never produce an error or warning, in any mode', () => {
  for (const env of [PROD, { ...PROD, NODE_ENV: undefined }]) {
    assert.deepEqual(checkEnv({ ...env, PAYHERE_MERCHANT_ID: '', PAYHERE_MERCHANT_SECRET: undefined }, { accessSync: OK, statSync: FILE }), { errors: [], warnings: [] });
  }
});

test('no message contains a value from the env', () => {
  const env = { ...PROD, PAYHERE_MERCHANT_SECRET: 'merchant-canary', DEV_FAKE_CALENDAR: 'fake-canary', SITE_ORIGIN: 'https://site.test/bad-canary' };
  const all = JSON.stringify(checkEnv(env, { accessSync: () => { throw new Error('boom-canary'); }, statSync: FILE }));
  for (const c of ['smtp-canary', 'key-canary', 'merchant-canary', 'fake-canary', 'bad-canary', 'boom-canary']) assert.ok(!all.includes(c), c);
});

test('VIDEO_PROVIDER and JITSI_BASE_URL: bad values warn without echoing them, valid or unset add nothing', () => {
  for (const ok of [{}, { VIDEO_PROVIDER: 'jitsi' }, { VIDEO_PROVIDER: 'meet' }, { JITSI_BASE_URL: 'https://jitsi.site.test' }]) {
    assert.deepEqual(check(ok), { errors: [], warnings: [] });
  }
  const badProvider = check({ VIDEO_PROVIDER: 'zoom-canary' });
  assert.deepEqual(badProvider.errors, []);
  assert.equal(badProvider.warnings.length, 1);
  assert.ok(badProvider.warnings[0].includes('VIDEO_PROVIDER') && !badProvider.warnings[0].includes('zoom-canary'));
  const badBase = check({ JITSI_BASE_URL: 'http://jitsi-canary.test' });
  assert.deepEqual(badBase.errors, []);
  assert.equal(badBase.warnings.length, 1);
  assert.ok(badBase.warnings[0].includes('JITSI_BASE_URL') && !badBase.warnings[0].includes('canary'));
});

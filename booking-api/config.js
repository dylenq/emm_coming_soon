// Startup config check: reports what is missing or unsafe, by variable name only, never by value.
import { accessSync, statSync, constants } from 'node:fs';

export const REQUIRED_ENV = ['SITE_ORIGIN', 'API_BASE_URL', 'SMTP_URL', 'MAIL_FROM', 'CONTACT_TO'];

// True for a plain http(s) origin: no path, no trailing slash. SITE_ORIGIN feeds the CORS match and
// API_BASE_URL is concatenated with '/api/payhere/notify', so both must be exactly an origin.
function plainOrigin(v) {
  try {
    const u = new URL(v);
    return (u.protocol === 'http:' || u.protocol === 'https:') && u.origin === v;
  } catch {
    return false;
  }
}

// Pure: returns { errors, warnings }. Problems are errors in production and warnings otherwise.
// The key file is only tested for being a readable file (deps.statSync, deps.accessSync).
export function checkEnv(env, deps = {}) {
  const production = env.NODE_ENV === 'production';
  const errors = [];
  const warnings = [];
  const problem = (msg) => (production ? errors : warnings).push(msg);
  // Same truthiness as calendar.js, so '0' counts as on.
  const fakeCalendar = Boolean(env.DEV_FAKE_CALENDAR);

  for (const name of REQUIRED_ENV) {
    if (!env[name]) problem(`${name} is not set`);
  }
  for (const name of ['SITE_ORIGIN', 'API_BASE_URL']) {
    if (env[name] && !plainOrigin(env[name])) problem(`${name} must be a plain http(s) origin with no trailing slash or path`);
  }

  if (env.VIDEO_PROVIDER && !['jitsi', 'meet'].includes(env.VIDEO_PROVIDER)) warnings.push("VIDEO_PROVIDER must be 'jitsi' or 'meet'; falling back to jitsi");
  if (env.JITSI_BASE_URL && !env.JITSI_BASE_URL.startsWith('https://')) warnings.push('JITSI_BASE_URL should start with https://');

  if (fakeCalendar) {
    if (production) errors.push('DEV_FAKE_CALENDAR must not be set in production');
    else warnings.push('DEV_FAKE_CALENDAR is on: no real calendar events or video links');
  }
  if (production || !fakeCalendar) {
    const key = env.GOOGLE_SERVICE_ACCOUNT_JSON;
    if (!key) problem('GOOGLE_SERVICE_ACCOUNT_JSON is not set');
    else {
      try {
        // A missing bind-mount source becomes a directory in Docker, so require a regular file.
        if (!(deps.statSync ?? statSync)(key).isFile()) throw new Error('not a file');
        (deps.accessSync ?? accessSync)(key, constants.R_OK);
      } catch {
        problem('GOOGLE_SERVICE_ACCOUNT_JSON file is not readable');
      }
    }
  }

  if (production && env.PAYHERE_SANDBOX !== 'false') {
    warnings.push('PAYHERE_SANDBOX is on: payments stay in the PayHere sandbox until the live switch-over');
  }
  return { errors, warnings };
}

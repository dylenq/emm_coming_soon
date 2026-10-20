// Startup config check: reports what is missing or unsafe, by variable name only, never by value.
export const REQUIRED_ENV = ['SITE_ORIGIN', 'API_BASE_URL', 'SMTP_URL', 'MAIL_FROM', 'CONTACT_TO'];

// Pure: returns { errors, warnings }. Problems are errors in production and warnings otherwise.
export function checkEnv(env, deps = {}) {
  const production = env.NODE_ENV === 'production';
  const errors = [];
  const warnings = [];
  const problem = (msg) => (production ? errors : warnings).push(msg);
  for (const name of [...REQUIRED_ENV, 'GOOGLE_SERVICE_ACCOUNT_JSON']) {
    if (!env[name]) problem(`${name} is not set`);
  }
  return { errors, warnings };
}

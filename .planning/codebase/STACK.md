---
last_mapped_commit: 72d86767c83a5479a5dadf831ffa5cfa6eb20550
last_mapped_at: 2026-10-20
---
# Technology Stack

**Analysis Date:** 2026-10-20

## Languages

**Primary:**
- HTML5 - ~25 static pages at repo root (`index.html`, `services.html`, `service-*.html`, `contact.html`, `professionals.html`, `booking-confirmed.html`, `booking-cancelled.html`, etc.)
- CSS3 - `css/styles.css` (source), `css/styles.min.css` (served), `css/booking.css`
- JavaScript (vanilla, browser) - `js/script.js` (source), `js/script.min.js` (served), `js/booking.js`, `js/booking-status.js`
- JavaScript (Node ESM, `"type": "module"`) - booking API in `booking-api/*.js`

**Secondary:**
- Python 3 - `_partials/sync.py` (build-time script: injects `_partials/nav.html` and `_partials/footer.html` into every root `*.html`, writes SEO head tags, `sitemap.xml` and the `Sitemap:` line in `robots.txt`)
- JSON - `booking-api/catalog.json` (professionals, session types, prices in LKR, calendar IDs), `site.config.json` (`{ "siteUrl": ... }`, canonical origin for SEO generation)

## Runtime

**Environment:**
- Node.js 24 (Docker `node:24-alpine`, `Dockerfile`). Requires built-in `node:sqlite` (`booking-api/db.js`), so Node >= 22.5 is needed. `import.meta.main` is used in `booking-api/server.js` with a fallback for older 24.x.
- Container runs as the non-root `node` user.
- Browser (no framework, no bundler)

**Package Manager:**
- npm (only in `booking-api/`)
- Lockfile: present (`booking-api/package-lock.json`). No root `package.json`.

## Frameworks

**Core:**
- Express 4.x (`^4.19.2`) - HTTP API and static file server (`booking-api/server.js`, `createApp()` factory)

**Testing:**
- Node built-in test runner (`node --test`, `npm test` in `booking-api/`). Suites sit beside modules: `slots.test.js`, `contact.test.js`, `server.test.js`, `config.test.js`, `calendar.test.js`, `mailer.test.js`, `jobs.test.js`, `catalog.test.js`, `check-catalog.test.js`, `practitioners.test.js`, `smoke.test.js`, `cleanup.test.js`, `container.test.js`, `site.test.js`, `booking-ui.test.js`, `launch-doc.test.js`. Shared helpers in `booking-api/testkit.js`.

**Build/Dev:**
- Manual minification (committed artifacts, no build script). Use pinned majors via npx:
  - `npx csso-cli@4 css/styles.css -o css/styles.min.css`
  - `npx terser@5 js/script.js -c -m -o js/script.min.js`
  - (`AUDIT.md` and `.claude/CLAUDE.md` show the unpinned `npx csso` / `npx terser` forms.)
- `python3 _partials/sync.py` - nav/footer sync plus SEO generation (canonical, `og:url`, noindex for non-public pages, `sitemap.xml`, `robots.txt`). Origin comes from the `SITE_URL` env var, else `siteUrl` in `site.config.json` (currently `https://emm.yeetserver.org`).
- Docker / Docker Compose - packaging (`Dockerfile`, `docker-compose.casaos.yml`)
- `.claude/launch.json` - preview config `emm-local`: runs `booking-api/server.js` on port 3000 with `DEV_FAKE_CALENDAR=1`, `STATIC_DIR=..`, `DB_PATH=/tmp/emm-uat.db`, `PAYHERE_SANDBOX=true`, `SMTP_URL=` empty, and `node --env-file-if-exists=.env`.
- `booking-api/smoke.js` - deployment smoke check CLI (see Integrations/Configuration): `node smoke.js <BASE_URL> [--book] [--send-contact] [--site-url <origin>]`.
- `booking-api/check-catalog.js` - missing-data report for `catalog.json`: `node booking-api/check-catalog.js [--markdown]`.

## Key Dependencies

**Critical (`booking-api/package.json`):**
- `express` ^4.19.2 - API + static hosting
- `googleapis` ^144.0.0 - Google Calendar free/busy and event creation (`booking-api/calendar.js`)
- `nodemailer` ^6.9.14 - SMTP mail for confirmations, alerts and contact form (`booking-api/mailer.js`)
- `cors` ^2.8.5 - restricts origin to `SITE_ORIGIN`

**Infrastructure:**
- `node:sqlite` (`DatabaseSync`, built-in) - bookings DB with WAL (`booking-api/db.js`); persisted post-payment job queue (`booking-api/jobs.js`)
- `node:crypto` - UUIDs, MD5 PayHere signatures (`booking-api/payhere.js`)

**Frontend (CDN):**
- Font Awesome 6.0.0 via `https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0/css/all.min.css` (with `<noscript>` fallback)
- Fonts: CSS stack "Roboto", Helvetica Neue, Helvetica, Arial (`css/styles.css`); no web-font loader detected

## Configuration

**Environment:**
- `booking-api/.env` (present, not read; template `booking-api/.env.example`), loaded via compose `env_file`
- Variables: `NODE_ENV`, `PORT`, `SITE_ORIGIN`, `API_BASE_URL`, `TZ` (Asia/Colombo), `DEV_FAKE_CALENDAR`, `PAYHERE_SANDBOX`, `PAYHERE_MERCHANT_ID`, `PAYHERE_MERCHANT_SECRET`, `GOOGLE_SERVICE_ACCOUNT_JSON`, `SMTP_URL`, `MAIL_FROM`, `CONTACT_TO`, `TRUST_PROXY`, `DB_PATH`, `STATIC_DIR`; build-time only: `SITE_URL` (`_partials/sync.py`)
- Production enforcement: `booking-api/config.js` exports `REQUIRED_ENV` (`SITE_ORIGIN`, `API_BASE_URL`, `SMTP_URL`, `MAIL_FROM`, `CONTACT_TO`) and pure `checkEnv(env, deps)` returning `{ errors, warnings }`. With `NODE_ENV=production`, problems are errors and `server.js` exits 1 before opening the DB or binding the port. Elsewhere they are warnings. Rules: required vars set; `SITE_ORIGIN`/`API_BASE_URL` must be plain http(s) origins (no path or trailing slash); `DEV_FAKE_CALENDAR` must be empty in production (any non-empty value, even `0`, is refused); `GOOGLE_SERVICE_ACCOUNT_JSON` must be a readable regular file (unless fake calendar outside production); `PAYHERE_SANDBOX` not `"false"` yields a warning. PayHere merchant variables stay optional (missing means `POST /api/bookings` answers 503).
- Google service account key file: `booking-api/google-sa.json` (bind-mounted read-only at `/run/secrets/google-sa.json`; must be readable by uid 1000)

**Build:**
- `Dockerfile` - single image on `node:24-alpine`; sets `NODE_ENV=production STATIC_DIR=/app/public PORT=3000 DB_PATH=/data/bookings.db`; installs deps with `npm ci --omit=dev` (root-owned `node_modules`); copies `booking-api/` to `/app`; static site via an allowlist COPY (`*.html`, `favicon.svg`, `robots.txt`, `sitemap.xml`, `css/`, `js/`, `images/` into `/app/public`); creates `/data` owned by `node`, `VOLUME /data`, `EXPOSE 3000`, `USER node`, `CMD ["node","server.js"]`
- `docker-compose.casaos.yml` - service `emm-website`, `build: .`, `env_file: ./booking-api/.env`, `environment: NODE_ENV: production` (pinned because `environment:` overrides `env_file`, so the operator cannot disable enforcement), ports 8091 and 8092 -> 3000, named volume `booking-data` at `/data`, key file bind mount, CasaOS metadata (`x-casaos`). Header comments document one-time host steps (chown the existing volume to uid 1000; make `google-sa.json` readable by uid 1000).
- `vercel.json` - `{"buildCommand": null, "outputDirectory": "."}` (static-only; API not served there)
- Ignore files: `.dockerignore` (excludes `.env`, keys, `google-sa*.json`, `*.db*`, tests, `testkit.js`, `.planning`, `.claude`, `.gsd`, `*.md`), `.vercelignore` (excludes `booking-api/`, `_partials/`, `AUDIT.md`), `.gitignore`
- Static serving: `staticAllowlist` in `booking-api/server.js` limits served paths to root `*.html`, `/css`, `/js`, `/images`, `favicon.svg`, `robots.txt`, `sitemap.xml`; `express.static` with `maxAge: '1h'`, `dotfiles: 'deny'`. Keep this regex in sync with the Dockerfile COPY allowlist.

## Platform Requirements

**Development:**
- Node 22.5+ (24 recommended): `cd booking-api && npm install && npm test && npm start`
- Python 3 for `_partials/sync.py`
- `npx` access to `terser@5` and `csso-cli@4` for minification
- `DEV_FAKE_CALENDAR=1` bypasses Google Calendar locally; preview via `.claude/launch.json` `emm-local`

**Production:**
- Docker container on a CasaOS home server (`https://emm.yeetserver.org`, host port 8091), amd64/arm64, single instance only (SQLite file + in-memory rate limiter)
- After deploy, verify with `node booking-api/smoke.js <BASE_URL>`; launch checklist in `docs/LAUNCH.md`, client to-dos in `docs/CLIENT-ACTIONS.md`
- Vercel static hosting config exists as an alternative (frontend only; same-origin `/api/*` calls 404 there)

---

*Stack analysis: 2026-10-20*

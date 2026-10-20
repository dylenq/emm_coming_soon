---
last_mapped_commit: 72d86767c83a5479a5dadf831ffa5cfa6eb20550
last_mapped_at: 2026-10-20
---
# Codebase Structure

**Analysis Date:** 2026-10-20

## Directory Layout

```
EMM website/
├── *.html                  # Site pages (flat, in repo root; nav/footer/SEO head generated)
├── css/                    # styles.css (source), styles.min.css (served), booking.css
├── js/                     # script.js (source), script.min.js (served), booking.js, booking-status.js
├── images/                 # partners/ (logos), services/, team/ (headshots)
├── _partials/              # nav.html, footer.html, sync.py (build-time only)
├── booking-api/            # Express API (own package.json), tests, catalog, CLIs
├── docs/                   # LAUNCH.md (launch runbook), CLIENT-ACTIONS.md (open client/operator items)
├── site.config.json        # { "siteUrl": ... } read by sync.py (SITE_URL env overrides)
├── sitemap.xml, robots.txt # Generated/maintained by sync.py, committed, deployed
├── favicon.svg
├── Dockerfile              # Single image, non-root, allowlisted COPY of site files
├── docker-compose.casaos.yml  # CasaOS deploy config (env_file, /data volume, key mount)
├── vercel.json             # Vercel static deploy (outputDirectory ".")
├── .vercelignore / .dockerignore / .gitignore
├── AUDIT.md                # Site audit notes (excluded from deploys)
├── graphify-out/           # Generated knowledge graph (ignore)
└── .planning/              # GSD planning docs (codebase/, phases/, ...)
```

## Directory Purposes

**Root `*.html`:**
- Purpose: One file per page; no runtime templating
- Groups: core (`index.html`, `about.html`, `professionals.html`, `contact.html`, `faq.html`, `gallery.html`, `careers.html`, `corporates.html`, `blog.html`, `products.html`, `journal.html`, `journal-instructions.html`), services (`services.html`, `service-<name>.html`: assessments, counselling, energy-healing, financial, fitness, life-coaching, mindfulness, social, yoga), legal (`privacy.html`, `terms.html`, `cookies.html`), booking results (`booking-confirmed.html`, `booking-cancelled.html`)
- `booking-confirmed.html`, `booking-cancelled.html`, `journal-instructions.html` are noindex and out of the sitemap (`NOINDEX_PAGES` in `_partials/sync.py`)

**`css/`:**
- `styles.css` (source), `styles.min.css` (loaded by pages), `booking.css` (booking modal, loaded only by `professionals.html`)

**`js/`:**
- `script.js` (source: nav, dropdowns, scroll, animations, forms, contact submit; no booking wizard), `script.min.js` (loaded by pages), `booking.js` (the live booking modal, `professionals.html` only), `booking-status.js` (`booking-confirmed.html` only)

**`_partials/`:**
- Canonical nav/footer; `sync.py` rewrites every root `*.html` between the `<!-- Navigation -->` / `<!-- Footer -->` markers, writes canonical/`og:url`/noindex tags after the `<meta name="description" ... />` line, regenerates `sitemap.xml`, and adds the `Sitemap:` line to `robots.txt`. Not deployed (not in the Docker allowlist; `robots.txt` also disallows `/_partials/`).

**`booking-api/`:**
- Backend. Source: `server.js` (app factory + entry), `config.js`, `slots.js`, `practitioners.js`, `db.js`, `jobs.js`, `calendar.js`, `payhere.js`, `mailer.js`, `contact.js`. Data: `catalog.json`. CLIs: `check-catalog.js`, `smoke.js`. Test helper: `testkit.js`. Config template: `.env.example`. Secrets present but never read or committed: `.env`, `google-sa.json`.
- Tests (co-located, `<module>.test.js`): `server`, `slots`, `contact`, `calendar`, `catalog`, `check-catalog`, `config`, `jobs`, `mailer`, `practitioners`, `smoke`, plus cross-cutting `booking-ui`, `cleanup`, `container`, `launch-doc`, `site` tests.

**`docs/`:**
- `LAUNCH.md` is the top-to-bottom launch-day checklist (domain, production env table, deploy, smoke); `CLIENT-ACTIONS.md` lists items needing a person. Excluded from the image (`**/*.md` in `.dockerignore`) and covered by `booking-api/launch-doc.test.js`.

## Key File Locations

**Entry Points:**
- `booking-api/server.js`: API + static server (`createApp` export; entry block at the bottom)
- `index.html`: site home
- `professionals.html`: booking entry

**Configuration:**
- `booking-api/.env.example`: env var names (template only)
- `booking-api/config.js`: `REQUIRED_ENV`, `checkEnv`
- `booking-api/catalog.json`: practitioners, hours, prices, calendar IDs, `docUrl`, `placeholder`
- `site.config.json`: site origin for SEO tags and sitemap
- `Dockerfile`, `docker-compose.casaos.yml`, `vercel.json`, `.dockerignore`, `.vercelignore`

**Core Logic:**
- `booking-api/server.js`: routes, booking/notify state machine, static allowlist
- `booking-api/jobs.js`: post-payment job queue and sweep
- `booking-api/practitioners.js`: online/in-person availability rules
- `booking-api/slots.js`: slot computation
- `js/booking.js`: booking UI

**Testing:**
- `booking-api/*.test.js` (run with `cd booking-api && npm test`); fixtures in `booking-api/testkit.js`

## Naming Conventions

**Files:**
- Pages: lowercase kebab-case `.html` (`service-life-coaching.html`); service pages prefixed `service-`
- API modules: lowercase `.js` single word, or kebab-case for CLIs (`check-catalog.js`); tests `<module>.test.js`; shared test helpers not ending in `.test.js` (`testkit.js`)
- Minified assets: `<name>.min.<ext>`
- Docs: UPPERCASE kebab `.md` in `docs/` (`LAUNCH.md`, `CLIENT-ACTIONS.md`)
- Images: partners kebab-case (`aitken-spence.png`); team `<Name>_photo.jpg`

**Directories:**
- lowercase; underscore prefix (`_partials`) marks non-deployed build helpers

## Where to Add New Code

**New page:**
- Create `<name>.html` in repo root by copying an existing page that has the `<!-- Navigation -->`, `<!-- Footer -->` markers and a `<meta name="description" ... />` line; add to `ACTIVE_MAP` in `_partials/sync.py` if it needs an active nav state (and `NOINDEX_PAGES` if non-public); run `python3 _partials/sync.py`; link `css/styles.min.css` and `js/script.min.js`; commit the regenerated `sitemap.xml`. The Dockerfile `*.html` glob picks it up automatically.

**New service page:**
- `service-<name>.html`, map to `"SERVICES"` in `_partials/sync.py`, add link in `_partials/nav.html` and `services.html`.

**New API endpoint:**
- Route inside `createApp` in `booking-api/server.js`; extract pure logic to a new module in `booking-api/` with a co-located `<module>.test.js` (use `booking-api/testkit.js`). Keep routes under `/api/` so they sit ahead of the static allowlist.

**New post-payment step:**
- Add a kind in `enqueuePostPayment` and a handler in `createHandlers` (`booking-api/jobs.js`), test in `booking-api/jobs.test.js`.

**New env var:**
- Add to `booking-api/.env.example`; if required in production add to `REQUIRED_ENV` in `booking-api/config.js` and the table in `docs/LAUNCH.md`.

**New professional/session type:**
- Entry in `booking-api/catalog.json` (id key, `calendarId`, `hours`, `bufferMin`, `minNoticeHours`, `sessions`, optional `docUrl` on doc.lk, `placeholder` for fields not yet real). Check with `node booking-api/check-catalog.js`. Add a `data-book="<id>"` button on `professionals.html`.

**New static root file type:**
- Update `STATIC_ALLOWED` in `booking-api/server.js` and the `COPY` lines in `Dockerfile` together.

**Site-wide JS/CSS:**
- Edit `js/script.js` / `css/styles.css`, then regenerate `*.min.*` (pages load min files).

**Page-specific JS/CSS:**
- New file in `js/` or `css/` loaded only by the relevant page (pattern: `booking.js`, `booking.css`).

**Operational docs:**
- `docs/` (launch-day steps in `docs/LAUNCH.md`, people-dependent items in `docs/CLIENT-ACTIONS.md`).

**Images:**
- `images/partners/`, `images/services/` or `images/team/`.

## Special Directories

**`graphify-out/`:** generated; ignore.
**`_partials/`:** source-only, absent from the Docker image.
**`docs/`, `.planning/`, `*.md`:** committed, excluded from the Docker image.
**`/data` volume (container):** runtime SQLite DB (`DB_PATH=/data/bookings.db`), owned by uid 1000, not committed.
**`/app/public` (container):** allowlisted copy of root `*.html`, `favicon.svg`, `robots.txt`, `sitemap.xml`, `css/`, `js/`, `images/`.
**`booking-api/node_modules/`:** installed dependencies, not committed.

---

*Structure analysis: 2026-10-20*

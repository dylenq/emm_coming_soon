---
last_mapped_commit: d5d83f6e7be2f53f061c4058db350d75a1ec1c2b
last_mapped_at: 2026-10-18
---
# Codebase Structure

**Analysis Date:** 2026-10-18

## Directory Layout

```
EMM website/
├── *.html                  # Site pages (flat, in repo root)
├── css/                    # Stylesheets (source + minified)
├── js/                     # Browser scripts (source + minified)
├── images/                 # partners/ (logos), team/ (headshots)
├── _partials/              # nav.html, footer.html, sync.py (build-time only)
├── booking-api/            # Express API (own package.json), tests, catalog
├── Dockerfile              # Single image: API + static site
├── docker-compose.casaos.yml  # CasaOS deploy config
├── vercel.json             # Vercel static deploy (outputDirectory ".")
├── .vercelignore / .dockerignore / .gitignore
├── favicon.svg, robots.txt
├── AUDIT.md                # Site audit notes (excluded from deploys)
├── graphify-out/           # Generated knowledge graph (gitignored, ignore)
└── .planning/              # GSD planning docs
```

## Directory Purposes

**Root `*.html`:**
- Purpose: One file per page; no templating at runtime
- Groups: core (`index.html`, `about.html`, `professionals.html`, `contact.html`, `faq.html`, `gallery.html`, `careers.html`, `corporates.html`, `blog.html`, `products.html`, `journal.html`, `journal-instructions.html`), services (`services.html`, `service-<name>.html`: assessments, counselling, energy-healing, financial, fitness, life-coaching, mindfulness, social, yoga), legal (`privacy.html`, `terms.html`, `cookies.html`), booking results (`booking-confirmed.html`, `booking-cancelled.html`)

**`css/`:**
- `styles.css` (source, ~2800 lines), `styles.min.css` (loaded by pages), `booking.css` (booking modal, loaded only by `professionals.html`)

**`js/`:**
- `script.js` (source: nav, dropdowns, scroll, animations, forms), `script.min.js` (loaded by 27 pages), `booking.js` (booking modal, `professionals.html` only), `booking-status.js` (`booking-confirmed.html` only)

**`_partials/`:**
- Purpose: Canonical nav/footer; `sync.py` rewrites every root `*.html` between `<!-- Navigation -->`/`<!-- Footer -->` markers. Not deployed (removed in `Dockerfile`).

**`booking-api/`:**
- Purpose: Backend. Key files: `server.js`, `slots.js`, `db.js`, `calendar.js`, `payhere.js`, `mailer.js`, `contact.js`, `catalog.json`, `.env.example` (template only), tests `slots.test.js`, `contact.test.js`.

## Key File Locations

**Entry Points:**
- `booking-api/server.js`: API + static server
- `index.html`: site home

**Configuration:**
- `booking-api/.env.example`: required env var names
- `booking-api/catalog.json`: professionals, hours, prices (contains placeholder calendar IDs)
- `Dockerfile`, `vercel.json`, `.vercelignore`, `.dockerignore`

**Core Logic:**
- `booking-api/server.js`: routes and booking state machine
- `booking-api/slots.js`: slot computation
- `js/booking.js`: booking UI

**Testing:**
- `booking-api/slots.test.js`, `booking-api/contact.test.js` (co-located with sources)

## Naming Conventions

**Files:**
- Pages: lowercase kebab-case `.html` (`service-life-coaching.html`)
- Service pages: prefix `service-`
- API modules: lowercase single-word `.js` (`slots.js`); tests `<module>.test.js`
- Minified assets: `<name>.min.<ext>`
- Images: partners kebab-case (`aitken-spence.png`); team `<Name>_photo.jpg`

**Directories:**
- lowercase; underscore prefix (`_partials`) marks non-deployed build helpers

## Where to Add New Code

**New page:**
- Create `<name>.html` in repo root by copying an existing page with `<!-- Navigation -->` and `<!-- Footer -->` markers; add to `ACTIVE_MAP` in `_partials/sync.py` if it needs an active nav state; run `python3 _partials/sync.py`; link `css/styles.min.css` and `js/script.min.js`.

**New service page:**
- `service-<name>.html`, map to `"SERVICES"` in `_partials/sync.py`, add link in `_partials/nav.html` and `services.html`.

**New API endpoint:**
- Route in `booking-api/server.js`; extract pure logic to a new module in `booking-api/` with a co-located `<module>.test.js`.

**New professional/session type:**
- Entry in `booking-api/catalog.json` (id key, `calendarId`, `hours`, `sessions`); wire the booking button on `professionals.html` to `openBookingModal('<id>')`.

**Site-wide JS/CSS:**
- Edit `js/script.js` / `css/styles.css`, then regenerate `*.min.*` (pages load min files).

**Page-specific JS/CSS:**
- New file in `js/` or `css/` loaded only by the relevant page (pattern: `booking.js`, `booking.css`).

**Images:**
- `images/partners/` or `images/team/`.

## Special Directories

**`graphify-out/`:** generated, gitignored; ignore.
**`_partials/`:** source-only, removed from the Docker image.
**`booking-api/` data volume (`/data`):** runtime SQLite DB (`DB_PATH`), not committed.
**`.planning/`:** GSD docs, committed.

---

*Structure analysis: 2026-10-18*

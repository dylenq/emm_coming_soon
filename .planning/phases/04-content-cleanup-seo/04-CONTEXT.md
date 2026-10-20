# Phase 4: Content, Cleanup & SEO - Context

**Gathered:** 2026-10-20
**Status:** Ready for planning

<domain>
## Phase Boundary

This phase covers SITE-01, SITE-02 and SEO-01 to SEO-03:
- Every public page shows real content or content the owner can review, with no visible placeholders.
- The dead legacy booking-wizard code is removed and the min files are rebuilt.
- Search engines get a sitemap, a robots.txt `Sitemap:` line, and a canonical link plus `og:url` on every page, all built from a production domain set in one configurable place.

Out of scope:
- New copy or photos from the client.
- Choosing the real domain.
- Launch steps (Phase 5).

</domain>

<decisions>
## Implementation Decisions

### Placeholders (SITE-01)
- **Remove, don't draft.** Delete the gallery "More Photos Coming Soon" `content-placeholder` block (`gallery.html` ~197-206) and the empty About `.story-image` slot (`about.html` ~289, an empty div holding only a TODO comment).
- **Delete the CSS that is no longer used:** the `.content-placeholder` rules (`css/styles.css` ~985-1009, used only on the gallery) and the `.story-image:not(:has(img))` empty-slot rule (~2665).
- **Fix the layout if needed.** If removing the image slot breaks the About story layout (e.g. a two-column grid), the text should span the full width.
- **Sweep every root `*.html`** for any other visible "Coming Soon", TODO, Lorem or placeholder text. Template text inside `journal-instructions.html`'s instructions (e.g. `[Author Name…]`) is legitimate content, not a placeholder.
- **Leave the personal Gmail on `contact.html` alone** (CONCERNS.md). It goes on the client list in `docs/CLIENT-ACTIONS.md`: the client supplies a business contact address.

### Legacy wizard (SITE-02)
- **Delete from `js/script.js`:**
  - the wizard globals (`currentStep`, `currentService`, `totalSteps`, ~lines 3-12);
  - the functions `openBookingModal` (the script.js version; `js/booking.js` overrides `window.openBookingModal`), `handleModalClick` if only the wizard uses it, `nextStep`, `prevStep`, `showStep`, `validateCurrentStep`, `resetBookingForm`, `updateBookingSummary`, `updateProgressIndicator`, and the fake-success `handleBookingFormSubmit`;
  - their wiring: the `#booking-form`, `#preferred-date` and `#preferred-time` listeners in `setupEventListeners`, the `min` date setup in `initializeWebsite`, and the window-click → `handleModalClick` binding if it only serves the wizard.
- **Keep:**
  - `showSuccessMessage`, which `handleContactFormSubmit` uses.
  - A minimal `closeModal`, because `professionals.html:449` calls `closeModal()` on the × button and the Escape handler (`handleKeyboardEvents`) calls it.
  - The live modal (`#booking-modal`, `#booking-form-v2`, driven by `js/booking.js`), which must keep working: open, choice step, Back, × and Escape.
- **Before deleting any function, grep every `*.html` and `js/*.js` for it.**
- **Rebuild with throwaway `npx` calls; add no project dependencies or root package.json:**
  - `npx terser js/script.js -c -m -o js/script.min.js`
  - `npx csso css/styles.css -o css/styles.min.css`

### Domain configuration (SEO-01..03)
- **Precedence:** a `SITE_URL` environment variable wins; otherwise the committed `site.config.json` at the repo root, `{ "siteUrl": "https://emm.yeetserver.org" }` (the current CasaOS host).
- **Change it in one place** when the real domain is chosen. Document this in `docs/CLIENT-ACTIONS.md`, in the operator section and the Phase 5 launch checklist.
- **No trailing slash; validate it is an https (or http) origin.**

### SEO generation
- **Extend `_partials/sync.py`**, the existing build step that already rewrites every page, so one run does all of the following:
  - Inject or replace `<link rel="canonical" href="{siteUrl}/{page}">` and `<meta property="og:url" content="...">` in every page's `<head>`. It must be idempotent: re-running replaces rather than duplicates.
  - Write `sitemap.xml` listing the public pages as `{siteUrl}/{page}`.
  - Ensure `robots.txt` has `Sitemap: {siteUrl}/sitemap.xml`, keeping the existing `Disallow: /_partials/`.
- **URL for index.html:** canonical is `{siteUrl}/`, not `/index.html`.
- **Sitemap contents:** every root `*.html` except `booking-confirmed.html`, `booking-cancelled.html` and `journal-instructions.html`. Those three get `<meta name="robots" content="noindex">`; the two booking pages already have it, so check and add only where missing. There is no 404 page.
- **Clean up `ACTIVE_MAP`:** `sync.py` has a stale `service-corporate.html` entry, which can be removed.
- **Dockerfile:** add `sitemap.xml` to the allowlist `COPY` line now that the file exists. Phase 3 left this to this phase.
- **Tests:** `booking-api/container.test.js` checks that every non-glob COPY source exists, so sitemap.xml must be committed.

### Verification
- **A Node test** (in the booking-api test suite, which is how this repo tests) asserts that:
  - the wizard symbols and the fake-success string ("Booking request submitted successfully") are absent from `js/script.js` and `js/script.min.js`;
  - every page has exactly one canonical link and one `og:url`, built from the configured domain;
  - `sitemap.xml` lists exactly the public pages;
  - `robots.txt` has the `Sitemap:` line;
  - no page contains "Coming Soon".
- **A browser check in the emm-local preview:** booking modal open, choice step, Back, × and Escape all work. Gallery and About render without placeholders.
- **No UI-SPEC.** This phase removes things; it doesn't design new UI.

### Claude's Discretion
- The exact form of the sync.py changes and the site config loader.
- Test file name, e.g. `booking-api/site.test.js`.
- How the sitemap's `lastmod` is set, if at all.

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `_partials/sync.py` is a build-time Python 3 script. It rewrites the nav and footer in every root `*.html` using regex markers (`render_nav`, `sync_file`, `main`, `ACTIVE_MAP`).
- The booking-api test suite (`node --test`, ESM, `node:assert/strict`) is the repo's only test runner, and it can read site files through relative paths from booking-api/.

### Established Patterns
- **Edit the sources, then regenerate.** Pages load `css/styles.min.css` and `js/script.min.js`.
- **Never hand-edit the nav or footer in pages.** Edit the partials and run sync.
- **Browser JS style:** no semicolons, double quotes, 2-space indent.
- **CSS:** design tokens live in `:root`, with section comments.

### Integration Points
- **Booking modal:** `professionals.html` uses `#booking-modal`, `#modal-title` and `#booking-form-v2` from `js/booking.js`. `booking.js` overrides `window.openBookingModal` (line ~128) and closes the modal itself (lines ~64-67).
- **Pages that already have meta tags:** `index.html` and `about.html` have `og:type`, `og:site_name`, `og:title` and `og:description`. No page has a canonical link or `og:url`.
- **Static allowlist:** the Dockerfile copies `*.html favicon.svg robots.txt` into `/app/public/`.

</code_context>

<specifics>
## Specific Ideas

- The default domain is https://emm.yeetserver.org, the current CasaOS host from `.env.example`.
- The client still needs to supply photos for the gallery and About pages, and a business contact email. Add both to `docs/CLIENT-ACTIONS.md`.

</specifics>

<deferred>
## Deferred Ideas

- **Drafted copy** for the About and gallery pages: the user chose removal. Add the sections back when the client supplies content.
- **Choosing the production domain:** Phase 5 launch checklist.

</deferred>

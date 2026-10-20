---
phase: 04-content-cleanup-seo
reviewed: 2026-10-20T00:00:00Z
depth: standard
files_reviewed: 12
files_reviewed_list:
  - _partials/sync.py
  - js/script.js
  - css/styles.css
  - Dockerfile
  - booking-api/cleanup.test.js
  - booking-api/site.test.js
  - robots.txt
  - sitemap.xml
  - site.config.json
  - gallery.html
  - about.html
  - docs/CLIENT-ACTIONS.md
findings:
  critical: 0
  warning: 3
  info: 3
  total: 6
status: issues_found
---

# Phase 4: Code Review Report

**Reviewed:** 2026-10-20
**Depth:** standard
**Files Reviewed:** 12
**Status:** issues_found

## Summary

No blockers. Injection safety holds: the canonical URL is built from the validated origin plus a filename that comes from `glob`, and it is passed through `html.escape(quote=True)`. `ORIGIN_RE` is applied with `fullmatch`, so `javascript:` URLs, paths, queries, spaces and quotes are rejected before any file is written. The sitemap `<loc>` is escaped too. Page titles are never interpolated.

I grepped every `*.html` and `js/*.js` for callers of the removed functions (`openBookingModal` from script.js, `nextStep`, `prevStep`, `showStep`, `resetBookingForm`, `updateBookingSummary`, `clearAllFieldErrors`, `modalTitle`). The only live caller is `js/booking.js`, which defines its own `window.openBookingModal`. Still-used helpers (`validateEmail`, `validatePhone`, `showFieldError`, `clearFieldError`, `trackEvent`, `showSuccessMessage`, `closeModal`) are intact. The Escape handler matches the `display = "block"` that booking.js sets. Skip-link, ARIA and reduced-motion code was not touched by the diff. The remaining findings concern sync.py edge cases and leftover dead code.

## Warnings

### WR-01: sync.py rewrites pages before it knows whether the run will fail, so a partial failure leaves the tree inconsistent

**File:** `_partials/sync.py:155-168`
**Issue:** `main()` writes each page as it goes. If any page is "skipped" (for example a multi-line description meta), the script exits 1 before `write_sitemap` and `ensure_robots`. The earlier pages already carry the new canonical tags while `sitemap.xml` and `robots.txt` still point at the old origin. A domain switch (the documented Phase 5 step) can therefore leave a mixed-origin tree if one page regresses. The test only covers the invalid-origin path, not this one.
**Fix:** Do a dry pass first. Compute all new sources, abort if any is skipped, then write. Alternatively, write the sitemap and robots files regardless of skips and still exit 1.

### WR-02: HEAD_TAG_PATTERN deletes any pre-existing `<meta name="robots"...>`, not just noindex

**File:** `_partials/sync.py:94-97, 110`
**Issue:** The strip regex removes every `meta name="robots"` line and re-adds `noindex` only for names in the hard-coded `NOINDEX_PAGES` set. Any other robots directive (`nofollow`, `noarchive`, or a hand-added `noindex` on a public page) is silently deleted on the next run. Matching also depends on the tag sitting on its own line with `property` or `name` as the first attribute. A reordered tag such as `<meta content=".." property="og:url">` is not stripped, which produces a duplicate og:url.
**Fix:** Strip only `content="noindex"` robots tags, or document that robots is managed solely by `NOINDEX_PAGES`. Make the pattern attribute-order tolerant, or fail loudly when a second canonical or og:url is found after the rewrite.

### WR-03: Tests hard-code page counts, so adding a page breaks the suite for the wrong reason

**File:** `booking-api/site.test.js:21, 40`
**Issue:** `assert.equal(pages.length, 27)` and `assert.equal(locs.length, 24)` fail whenever a page is added or removed (practitioner pages are expected). The failure message then points at a count rather than at a missing canonical tag. The `deepEqual` on the next line already covers correctness.
**Fix:** Drop the literal counts. Derive the expected counts from `pages` and `NOINDEX`.

## Info

### IN-01: Orphaned CSS left after wizard removal

**File:** `css/styles.css:1702-1706, 1767`
**Issue:** `.form-step` and `.form-step.active` have no remaining users in any `*.html` or `js/*.js` (grep for `form-step`, `step-1`, `summary-` found none). `.loading` was only used by the removed fake-success handler. `.story-image` rules remain with the element removed from about.html, though the `.story-image img` rule is still valid for future photos.
**Fix:** Delete the dead rules and regenerate `styles.min.css`. Keep `.story-image img` and the single-column rule, which the cleanup test asserts.

### IN-02: sync.py reads and writes without an explicit encoding

**File:** `_partials/sync.py:23-24, 139, 148`
**Issue:** `read_text()` and `write_text()` use the locale encoding, and the pages contain non-ASCII characters (em dashes). On a developer machine with a non-UTF-8 default such as Windows cp1252, the run would corrupt or crash. The progress output also prints non-ASCII markers.
**Fix:** Pass `encoding="utf-8"` to every read and write.

### IN-03: ORIGIN_RE is looser than its error message claims

**File:** `_partials/sync.py:92`
**Issue:** `[A-Za-z0-9.-]+` accepts hosts such as `https://.`, `https://a..b` and `http://` origins. The latter is probably unwanted for production because the docs say "https origin". Not exploitable, since the value is escaped and constrained, but it would produce silently wrong canonicals.
**Fix:** Require `https` (allow `http` only for `localhost`), and require at least one label character on each side of each dot.

---

_Reviewed: 2026-10-20_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_

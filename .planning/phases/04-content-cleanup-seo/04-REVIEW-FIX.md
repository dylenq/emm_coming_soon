---
phase: 04
fixed_at: 2026-10-20T00:00:00Z
review_path: .planning/phases/04-content-cleanup-seo/04-REVIEW.md
iteration: 2
findings_in_scope: 3
fixed: 3
skipped: 0
status: all_fixed
---

# Phase 04: Code Review Fix Report (iteration 2, Info findings)

**Summary (Info scope):** in scope 3, fixed 3 (IN-02 was mostly done in 198457e; its remaining gaps were fixed), skipped 0. Verification ran in the main checkout. `python3 _partials/sync.py` run twice with no diff in generated files. `cd booking-api && npm test` 206/206 pass.

## Fixed Issues

### IN-01: Orphaned CSS left after wizard removal
**Files modified:** `css/styles.css`, `css/styles.min.css`
**Commit:** ad62cb7
**Applied fix:** Removed `.form-step` and `.form-step.active` (no user in any `*.html` or `js/*.js`). Rebuilt with `npx --yes csso-cli@4`; the min file differs from the previous one only by those two rules. Kept on purpose: `.loading` (and `@keyframes spin`), because `js/script.js:341` still renders `<span class="loading">` in the contact submit button, and `.story-image img` plus the `:has(.story-image img)` single-column rule, which the cleanup test asserts. `.story-image` has no element in any page, so only the `img` rules remain.

### IN-03: ORIGIN_RE looser than its error message
**Files modified:** `_partials/sync.py`, `booking-api/site.test.js`
**Commit:** 5c280ec
**Applied fix:** The origin must be `https://` plus dot-separated non-empty labels (alphanumerics and inner hyphens), with an optional port, or `http://` only for `localhost` or `127.0.0.1`. The error message now says so. This is deliberately stricter than `booking-api/config.js` `plainOrigin`, which accepts any http(s) host, because sync.py writes canonicals and the sitemap. Tests reject `https://.`, `https://a..test`, `https://.a.test`, `https://a.test.`, `https://-a.test`, `https://`, `http://`, `http://override.test`, `https://a.test:` and a host with a space, with the message checked and no file changes, and accept `http://localhost:8091` and `https://sub.example-site.lk:8443`.

### IN-02 (remainder): encoding
**Files modified:** `_partials/sync.py`
**Commit:** 5c280ec
**Reason it is partly a skip:** Commit 198457e already added `encoding="utf-8"` to the reads and the page writes. Two writes were still missing it (`sitemap.xml`, `robots.txt`), and the non-ASCII progress markers could raise on a legacy-codepage console. Both are fixed in the commit above (explicit encoding, `sys.stdout.reconfigure(errors="replace")`).

## Skipped Issues

None.

## Previously fixed (iteration 1, warnings)

Condensed from the iteration-1 report; commits are unchanged.

**Source review:** .planning/phases/04-content-cleanup-seo/04-REVIEW.md
**Iteration:** 1

**Summary:**
- Findings in scope: 3
- Fixed: 3
- Skipped: 0

Verification ran in the main checkout (no worktree). `python3 _partials/sync.py` run twice: 0 changed, 27 no-op, no git diff on generated HTML, sitemap or robots. `cd booking-api && npm test`: 184/184 pass (182 plus 2 new tests).

### Fixed issues (iteration 1)

All three fixes landed in one commit, `198457e`, because WR-01 and WR-02 both rewrote `main()` and `sync_file()` in the same file, and WR-03 shares `site.test.js` with their new tests.

### WR-01: sync.py partial-failure leaves inconsistent tree

**Files modified:** `_partials/sync.py`, `booking-api/site.test.js`
**Commit:** 198457e
**Applied fix:** `sync_file` became `render_page`, which computes the new source without writing. `main()` renders every page first. If any page would be skipped it exits 1 without writing pages, sitemap or robots. Otherwise it writes all changed pages, then the sitemap and robots. New test removes a description meta from one page and asserts every page, the sitemap and robots stay byte-identical. Also added `encoding="utf-8"` to reads and writes (overlaps IN-02).

### WR-02: HEAD_TAG_PATTERN deletes unmanaged robots metas

**Files modified:** `_partials/sync.py`, `booking-api/site.test.js`
**Commit:** 198457e
**Applied fix:** Replaced the single pattern with three attribute-order-tolerant patterns for the canonical link, the og:url meta, and a robots meta whose content is exactly `noindex`. The noindex strip runs only on `NOINDEX_PAGES`. Other robots metas are never touched. New test covers a reordered canonical and og:url, a `nofollow` robots meta kept on a public page, and a reordered noindex meta on a noindex page. Both noindex utility pages end with exactly one robots meta.

### WR-03: Tests hard-code page counts

**Files modified:** `booking-api/site.test.js`
**Commit:** 198457e
**Applied fix:** Removed the literals 27 and 24. `pages` already comes from the root `*.html` listing. The sitemap count is now `pages.length - NOINDEX.length`.

Note: the review's hard-coded constants were the only count-dependent asserts. The `NOINDEX` list itself (3 pages) is still a literal in the test, matching `NOINDEX_PAGES` in sync.py.

---

_Fixed: 2026-10-20_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 2_

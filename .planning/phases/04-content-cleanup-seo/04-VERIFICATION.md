---
phase: 04-content-cleanup-seo
verified: 2026-10-20T09:00:00Z
status: human_needed
score: 3/4
requirements: [SITE-01, SITE-02, SEO-01, SEO-02, SEO-03]
human_verification:
  - test: "Owner confirms or replaces the About 'Our Story' timeline (about.html, Our Story section)"
    expected: "The founder name, the 2009/2012/2018/2024 milestones and the '500+ clients' figure are true for this practice, or the section is rewritten or removed"
    why_human: "Only the owner knows the facts. The copy looks like template filler. It is now tracked in docs/CLIENT-ACTIONS.md."
  - test: "Owner reviews the remaining site copy (practitioner names and credentials on professionals.html, blog.html article teasers, generic claims on index.html)"
    expected: "Every claim is confirmed, or it is removed or rewritten"
    why_human: "Content truth cannot be checked by code"
---

# Phase 4: Content, Cleanup & SEO Verification Report

**Goal:** Every public page has real or owner-reviewable content, no dead booking code ships, and search engines get correct URLs for the configurable production domain.

**Status:** human_needed. All automated and browser checks pass. What's left is owner review of copy.

## Success Criteria

| # | Criterion | Status | Evidence |
|---|-----------|--------|----------|
| 1 | No "Coming Soon" or TODO placeholders; drafted copy is flagged for owner review | ⚠ human_needed | A grep of the root `*.html` files for coming soon, TODO and lorem finds nothing. The gallery placeholder block and the empty About image slot are removed (04-02). The template "Our Story" timeline in about.html and the other copy still need owner review. Both are now tracked in `docs/CLIENT-ACTIONS.md`. |
| 2 | Wizard and fake-success handler gone, min files regenerated, booking still works | ✓ VERIFIED | `nextStep`, `handleBookingFormSubmit` and the fake-success string are absent from `js/script.js` and `js/script.min.js` (`booking-api/cleanup.test.js`). In a browser on a fresh dev server: the modal opens from Book, the Online/In-person choice shows, Online leads to the session picker, and Back returns to the choice. ×, Escape and a backdrop click each close it. The wizard symbols are undefined at runtime. |
| 3 | sitemap.xml lists all public pages on the configured domain, and robots.txt points to it | ✓ VERIFIED | The sitemap has 24 `<loc>` entries, which is the 27 root pages minus the 3 noindex pages, with `index.html` listed as `/`. `robots.txt` has `Sitemap: https://emm.yeetserver.org/sitemap.xml`. The origin comes from `site.config.json` or `SITE_URL`, and `_partials/sync.py` validates it. |
| 4 | Every page has a canonical link and og:url from the configured domain | ✓ VERIFIED | `grep -L` finds no page missing either tag. In the browser, professionals.html shows canonical and og:url as `https://emm.yeetserver.org/professionals.html`. Running sync.py again produces no diff. |

## Requirements

| ID | Plan | Status |
|----|------|--------|
| SEO-01 | 04-01 | Satisfied |
| SEO-02 | 04-01 | Satisfied |
| SEO-03 | 04-01 | Satisfied |
| SITE-02 | 04-02 | Satisfied |
| SITE-01 | 04-02 | Satisfied for the placeholders. The owner still has to review the drafted copy (see human_verification). |

No orphaned IDs.

## Automated Checks

- `cd booking-api && npm test` gives 184 pass, 0 fail.
- Running `python3 _partials/sync.py` twice gives no diff. It is all-or-nothing after review fix WR-01.
- Code review (`04-REVIEW.md`): WR-01 to WR-03 are fixed (`04-REVIEW-FIX.md`, commit 198457e). IN-01 (orphaned `.form-step` and `.loading` CSS) and IN-03 (a loose origin regex) are still open as info; IN-02 was fixed in passing.

## Notes

- The codebase map is stale. It doesn't cover the new `site.config.json` and `sitemap.xml`, which a drift warning flagged. Refresh it with `/gsd-map-codebase` when convenient.
- Writing this report: the verifier subagent returned its findings in its message, and the orchestrator transcribed them here. The verifier listed the plan-to-requirement mapping the wrong way round; the table above was corrected against the plan frontmatter.

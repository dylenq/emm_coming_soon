---
phase: 04-content-cleanup-seo
plan: 01
subsystem: seo
tags: [sitemap, canonical, og-url, robots, sync-py]
requires: []
provides:
  - site.config.json single configurable production origin
  - sync.py canonical/og:url/noindex injection, sitemap.xml and robots.txt generation
affects: [phase-05-launch]
tech-stack:
  added: []
  patterns: [generated-and-committed SEO files via sync.py, SITE_URL env over config file]
key-files:
  created: [site.config.json, sitemap.xml, booking-api/site.test.js]
  modified: [_partials/sync.py, robots.txt, Dockerfile, docs/CLIENT-ACTIONS.md, "27 root *.html (head only)"]
decisions:
  - "SITE_URL env wins over site.config.json; invalid origin exits 2 before any write"
  - "SITE_ORIGIN (API CORS) stays separate from the build-time SEO siteUrl"
status: complete
actuals:
  tokens: 90000
  tasks: 3
  commits: 5
plan_head_before: 577195a7d558ab6fa888cea4e88aeebc2fdb8262
plan_head_after: ef49d0e678975c43aeaad26a30ebba6e6f6dad43
completed: 2026-10-20
---

# Phase 4 Plan 01: SEO generation Summary

Canonical link, og:url, sitemap.xml and robots.txt Sitemap line generated idempotently by sync.py from one configurable origin (SITE_URL env or site.config.json).

## Tasks
1. Tracer: config, sync.py extension, sitemap, robots, site.test.js (d014de1)
2. ACTIVE_MAP stale entry removed (done in task 1 edit), Dockerfile allowlist gets sitemap.xml (RED 3b4158e, GREEN 946697c, fix cdc5a45)
3. CLIENT-ACTIONS.md: domain switch, photos, business email (ef49d0e)

## Results
- 27 pages have one canonical and one og:url; index is `{siteUrl}/`.
- sitemap.xml has 24 public URLs; the three non-public pages carry noindex.
- Second sync run changes nothing. Invalid SITE_URL (ftp:, javascript:, path) exits 2 with no writes.
- Full suite: 175/175 passing.

## Deviations from Plan
- [Rule 1 - Bug] The first Dockerfile comment mentioned `_partials`, tripping the "no _partials in Dockerfile" test and acceptance grep; reworded (cdc5a45).
- The ACTIVE_MAP removal landed in the Task 1 commit (same file as sync.py edits) rather than Task 2.

## Known Stubs
None.

## Threat Flags
None.

## Self-Check: PASSED

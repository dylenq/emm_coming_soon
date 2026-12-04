---
phase: quick-261204-v4f
plan: 01
status: complete
subsystem: frontend
tags: [partners-ribbon, marquee, vanilla-js]
key-files:
  modified: [index.html, about.html, gallery.html, css/styles.css, css/styles.min.css, js/script.js, js/script.min.js]
  created: [.planning/quick/261204-v4f-port-react-bits-logoloop-behaviour-to-th/verify-logoloop.mjs]
commits: 3
plan_head_before: 2b09ca4
plan_head_after: 5ddf7f1
completed: 2026-12-04
---

# Quick 261204-v4f: LogoLoop behaviour on partner ribbons Summary

Vanilla-JS port of React Bits LogoLoop: each ribbon now holds one `ul.partners-list`; `setupLogoLoop()` clones it (aria-hidden), runs an rAF loop with exponential smoothing, eases to a stop on hover/focus, pauses off-screen/hidden tab, and falls back to a static scrollable row without JS or under reduced motion.

## Commits
- 8701b40 feat: markup (index/about/gallery), CSS rewrite, setupLogoLoop, min files, verify script
- 63c63b8 chore: cache-bust `20261125i` -> `20261204a` in 27 root html files
- 5ddf7f1 fix: a stray `.partners-ribbon.is-looping` prefix had scoped the `.partners-list` row layout to the looping state, so the no-JS and reduced-motion fallback stacked vertically; removed, min CSS rebuilt, verify script re-run (all pass) plus a JS-disabled check (single row)

## Verification
`verify-logoloop.mjs` (Playwright): all checks passed (output "All checks passed") across index/about/gallery in light and dark, reduced motion, 375px, hover stop/resume, wrap continuity (1 wrap observed, max step 25.2px vs median 25.0px), contact.html console clean. Wrap test uses an injected `data-speed=1500` to reach the wrap in seconds.

## Deviations
- Real logo count is 25 per page (plan guessed 23); all three pages identical.
- `npx csso` fails (the package has no bin; CLI is `csso-cli`). Used the `csso-cli` copy already present in the npx cache (~/.npm/_npx, registry repo css/csso-cli) rather than installing anything. Min CSS diff is limited to the ribbon changes.
- Hover detection uses pointer events filtered to `pointerType === "mouse"` so taps on touch devices do not leave the loop stuck paused.

## Known Stubs
None.

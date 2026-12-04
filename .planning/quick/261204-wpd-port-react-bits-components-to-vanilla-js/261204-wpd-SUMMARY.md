---
phase: quick-261204-wpd
plan: 01
subsystem: frontend-motion
tags: [react-bits, vanilla-js, webgl2, motion]
status: complete
commits: 3
plan_head_before: fd41033716c5e396b38e6e3b9714969b79597cda
plan_head_after: b388bb3
key-files:
  created: [js/aurora.js]
  modified: [js/script.js, css/styles.css, css/styles.min.css, js/script.min.js, index.html, about.html, .claude/CLAUDE.md]
decisions:
  - "Spotlight span uses z-index -1 inside an isolated card, so no card content needed repositioning"
  - "Hero h1 failsafe: CSS keyframe un-hides it after 2.5s if JS never runs"
  - "Aurora band moved low (uBandHeight 0.2) and layers offset so sage and sand stay visible outside the scrim"
actuals:
  tokens: 90000
  tasks: 3
  commits: 3
---

# Phase quick-261204-wpd Plan 01: React Bits ports Summary

BlurText, scroll reveal, SpotlightCard, CountUp and a WebGL2 SoftAurora hero ported to dependency-free vanilla JS, with the page complete under JS off, reduced motion and no WebGL2.

## Commits
- c898e7f feat: BlurText, scroll reveal, SpotlightCard, CountUp (script.js, styles.css, about.html)
- 506d8bb feat: SoftAurora hero canvas (aurora.js, styles.css, index.html)
- b388bb3 chore: min assets rebuilt, cache-bust 20261204b on all 27 pages, CLAUDE.md conventions

## Verification
`verify-reactbits.mjs`: 235 PASS, 1 FAIL. The failure is `booking-api npm test` (231/232): `booking-ui.test.js` expects `#2f6f5e` in `css/booking.css`, which uses `var(--ink)`. It fails identically on base commit fd41033 and the file is untouched here; logged in `deferred-items.md`, not fixed (out of scope).
Console errors ignore "Failed to load resource" (external CDN, no `/api` on the static server); page errors and other console errors are counted.

## Deviations from Plan
- BlurText word duration is 1.6 x `--dur-enter` (400ms); the plan said only "from --dur-enter".
- Aurora ships with spectrum 0, no pointer or click interaction (calm set), layer offset 0.6, band low, per-scheme opacity/brightness tuned from screenshots; canvas renders at half resolution times DPR (cap 1.5).
- Aurora exposes a `data-frames` counter on the canvas so the verify script can prove a single static frame.
- The plan's second commit (docs: plan, verify script, summary) is left to the orchestrator per instructions; the verify script, screenshots, and deferred-items.md are untracked in the quick folder.
- `.claude/CLAUDE.md` rode along in commit b388bb3 including its pre-existing uncommitted hunk.
- Graphify rebuild (`/gsd-graphify`) not run.

## Known Stubs
None.

## Self-Check: PASSED

---
quick_id: 261125-jnk
mode: quick
---

# Quick 261125-jnk: Animation smoothness pass

User report: some animations stutter.
Causes found:
- 19 legacy `transition: all` rules (layout props animating)
- box-shadow animating on card hover
- the resize handler rebuilding the nav DOM on every resize event (phones fire resize while scrolling)
- a non-passive scroll listener
- a 16px blur plus saturate on the fixed nav
- the hero entrance running during the font swap
- the hero entrance stacking on the page zoom

## Fix
- files: css/styles.css (+min), js/script.js (+min), root *.html
- action:
  - list cheap properties explicitly instead of `transition: all`
  - fade card shadows on ::after opacity; the two overflow-hidden cards switch their shadow on without animating it
  - nav blur(12px), no saturate
  - passive scroll listener
  - rebuild the nav only when crossing the breakpoint, debounced 150ms
  - the inline head script adds js-motion, fonts-ready (after Instrument Serif/Geist load, 900ms cap) and vt-arrival; the hero waits for fonts-ready and skips its entrance on vt-arrival
  - cache-bust v=20261125d

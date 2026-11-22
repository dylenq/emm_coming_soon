---
quick_id: 261123-0ce
status: complete
commit: 0033817
---

# Quick 261123-0ce: Site-wide UI/UX refresh from inspo references

Mobbin MCP was unavailable (paid plan required); references came from the inspo archive instead: headspace-com, functionhealth-com--about, psyche-co.

## Changed
- css/styles.css: appended a "Calm refresh" layer (remove the block to revert). Warm paper #faf8f4, ink #1f1d1a, accent #2f6f5e; Fraunces display + Inter body; pill buttons; soft raised cards with a 4px hover lift; tinted green icon chips; frosted nav that gains a border via `.scrolled`; green CTA band; form focus rings; `.reveal`/`.is-visible` motion; hero rise-in animation; reduced-motion fallbacks.
- Nav: hamburger from 1100px down (was 768px plus a horizontally scrolling nav at 769–1024px that clipped "About" to "bout"). JS uses the shared `MOBILE_NAV_MAX = 1100`.
- js/script.js: navbar scroll toggles a class instead of writing inline styles; scroll reveal is class-based, staggered and skipped under prefers-reduced-motion.
- All 27 root pages: Google Fonts link (Fraunces, Inter), theme-color #faf8f4, `?v=20261123` on styles.min.css/script.min.js. index.html hero wraps "Every Mind Matters" in `<em>`.
- Minified assets regenerated (csso-cli, terser).

## Verified
- Browser preview at 1440, 1280, 800 and 375 widths: no horizontal overflow, nav links unclipped, the 800px hamburger opens and the Services submenu expands, booking modal opens, no console errors, fonts load.
- booking-api `npm test`: 232/232 pass.

## Notes
- Bump the `?v=` value whenever styles.min.css or script.min.js change (the server caches these for an hour).

---
quick_id: 261125-pzt
mode: quick
---

# Quick 261125-pzt: Zoom page transitions from the clicked link

- files: css/styles.css (+min), js/script.js (+min), root *.html
- action:
  - Turn on cross-document View Transitions (`@view-transition { navigation: auto }`).
  - Keep the navbar still (`view-transition-name: site-nav`).
  - Old page: zooms to 1.04 toward the click point and fades out (150ms, ease-in).
  - New page: grows from 0.94 out of the click point (360ms, ease-out).
  - Pass the click point in --vt-x/--vt-y. script.js sets it on click and stores it in sessionStorage; an inline head script on each page reads it before first paint.
  - Reduced motion turns transitions off. Unsupported browsers navigate normally.
  - Cache-bust to v=20261125c.

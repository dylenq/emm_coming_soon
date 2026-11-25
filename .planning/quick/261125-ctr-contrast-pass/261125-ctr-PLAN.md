---
quick_id: 261125-ctr
mode: quick
---

# Quick 261125-ctr: Contrast pass

User report: some text is hard to read (black vs gray).
An audit of all 27 pages in both modes found:
- dark-mode footer headings at 1.07:1: legacy footer text uses --background-primary, which turns dark in dark mode
- footer social icons dark on dark
- step-number and corporate-service icons light on light: the legacy glyph colour sat on the new soft-gray chips

## Fix
- files: css/styles.css (+min), root *.html (cache-bust v=20261125i)
- action:
  - fixed light footer text in both modes
  - raised the gray tokens: light ink-soft #2b2b2b, ink-muted #4f4f4f; dark ink-soft #d8d8d8, ink-muted #bababa; CTA band soft text up
  - hero italic uses ink-soft
  - social and chip icons use explicit colours
- target: body text >= 7:1 and large text >= 4.5:1 (AAA) in both modes

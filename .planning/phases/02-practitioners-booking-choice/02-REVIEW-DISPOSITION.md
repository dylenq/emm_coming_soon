---
phase: 02-practitioners-booking-choice
source: 02-REVIEW.md
review_status: issues_found
findings:
  critical: 0
  warning: 3
  info: 3
  total: 6
---

# Phase 02 code review disposition

One row per finding in `02-REVIEW.md`. Default disposition is `open` until triaged.

| ID | Severity | Summary | Disposition | Note |
|----|----------|---------|-------------|------|
| WR-01 | warning | Book button click is silent when the practitioner has no option | accepted | Owner accepted for launch in UAT 2026-10-19 |
| WR-02 | warning | Choice cards use role="radio" without a radio keyboard model | accepted | Owner accepted for launch in UAT 2026-10-19 |
| WR-03 | warning | Legacy close paths leave booking.js state stale and drop focus | accepted | Owner accepted for launch in UAT 2026-10-19 |
| IN-01 | info | Practitioner name not escaped in generated markdown table | open | |
| IN-02 | info | Hard-coded colours in new booking CSS | open | |
| IN-03 | info | usableCalendar accepts any x@y string | open | |

---
phase: 05
review: 05-REVIEW.md
titles: json
findings:
  - id: WR-01
    severity: warning
    disposition: fixed
    title: "`--book` against a live deployment still creates a real pending booking before it refuses"
  - id: WR-02
    severity: warning
    disposition: fixed
    title: "Canonical check is a string prefix match, so a look-alike host passes"
  - id: WR-03
    severity: warning
    disposition: fixed
    title: "`--site-url` swallows the next flag or a missing value silently"
  - id: WR-04
    severity: warning
    disposition: fixed
    title: "\"blocked path\" checks pass on any non-200, including 5xx, and the image never contains those paths"
  - id: IN-01
    severity: info
    disposition: fixed
    title: "LAUNCH.md gives an incomplete PAYHERE_SANDBOX rule"
  - id: IN-02
    severity: info
    disposition: fixed
    title: "Section 9 and 11 checks say \"every line is PASS\" but the output ends with a summary line, and `SKIP` lines are printed with the name appended"
  - id: IN-03
    severity: info
    disposition: fixed
    title: "Rollback step leaves a detached HEAD and ignores DB schema migrations"
  - id: IN-04
    severity: info
    disposition: fixed
    title: "Test quality gaps"
open: 0
total: 8
recorded: 2026-10-20T10:25:38.511Z
---

# Phase 05: Code Review Disposition

| Finding | Severity | Disposition | Source |
|---------|----------|-------------|--------|
| WR-01 | warning | fixed | 9f6fb31 |
| WR-02 | warning | fixed | 84e8775 |
| WR-03 | warning | fixed | 8032736 |
| WR-04 | warning | fixed | 27e8cb5 |
| IN-01 | info | fixed | d9d3de9 |
| IN-02 | info | fixed | d9d3de9 |
| IN-03 | info | fixed | d9d3de9 |
| IN-04 | info | fixed | b140764 |

Dispositions: `open` (recorded, not yet triaged), `fixed`, `skipped`, `deferred`.
Set `deferred` by hand and put the reason in the Source cell; both are preserved. A `|` in the reason is kept as prose and escaped on the next run.
Re-running the gate keeps every row it can. A row the current review no longer reports is kept and its Source cell flagged, so a finding does not leave this record silently. ONE exception: when a finding id is REUSED by a different finding, the earlier decision cannot keep a row — the id is taken — and it is dropped. A RECORDED decision (anything but `open`) is named on the console when that happens; a row still at `open` is replaced silently, because `open` records no decision to lose.

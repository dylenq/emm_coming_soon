---
phase: 04
review: 04-REVIEW.md
titles: json
findings:
  - id: WR-01
    severity: warning
    disposition: fixed
    title: "sync.py rewrites pages before it knows whether the run will fail, so a partial failure leaves the tree inconsistent"
  - id: WR-02
    severity: warning
    disposition: fixed
    title: "HEAD_TAG_PATTERN deletes any pre-existing `<meta name=\"robots\"...>`, not just noindex"
  - id: WR-03
    severity: warning
    disposition: fixed
    title: "Tests hard-code page counts, so adding a page breaks the suite for the wrong reason"
  - id: IN-01
    severity: info
    disposition: fixed
    title: "Orphaned CSS left after wizard removal"
  - id: IN-02
    severity: info
    disposition: fixed
    title: "sync.py reads and writes without an explicit encoding"
  - id: IN-03
    severity: info
    disposition: fixed
    title: "ORIGIN_RE is looser than its error message claims"
open: 0
total: 6
recorded: 2026-10-20T10:25:37.979Z
---

# Phase 04: Code Review Disposition

| Finding | Severity | Disposition | Source |
|---------|----------|-------------|--------|
| WR-01 | warning | fixed | 198457e |
| WR-02 | warning | fixed | 198457e |
| WR-03 | warning | fixed | 198457e |
| IN-01 | info | fixed | ad62cb7 |
| IN-02 | info | fixed | 198457e, 5c280ec |
| IN-03 | info | fixed | 5c280ec |

Dispositions: `open` (recorded, not yet triaged), `fixed`, `skipped`, `deferred`.
Set `deferred` by hand and put the reason in the Source cell; both are preserved. A `|` in the reason is kept as prose and escaped on the next run.
Re-running the gate keeps every row it can. A row the current review no longer reports is kept and its Source cell flagged, so a finding does not leave this record silently. ONE exception: when a finding id is REUSED by a different finding, the earlier decision cannot keep a row — the id is taken — and it is dropped. A RECORDED decision (anything but `open`) is named on the console when that happens; a row still at `open` is replaced silently, because `open` records no decision to lose.

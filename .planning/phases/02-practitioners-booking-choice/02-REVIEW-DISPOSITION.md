---
phase: 02
review: 02-REVIEW.md
titles: json
findings:
  - id: WR-01
    severity: warning
    disposition: fixed
    title: "`/api/payhere/notify` crashes the process when PayHere config is unset"
  - id: WR-02
    severity: warning
    disposition: fixed
    title: "Empty or missing secret with a set merchant id lets notify signatures be forged"
  - id: WR-03
    severity: warning
    disposition: fixed
    title: "emm-local preview can load real `.env` secrets and live settings"
  - id: IN-01
    severity: info
    disposition: fixed
    title: "Test asserts on the warning only by a substring of the message"
open: 0
total: 4
recorded: 2026-10-19T20:39:27.417Z
---

# Phase 02: Code Review Disposition

| Finding | Severity | Disposition | Source |
|---------|----------|-------------|--------|
| WR-01 | warning | fixed | 02-REVIEW-FIX.md |
| WR-02 | warning | fixed | 02-REVIEW-FIX.md |
| WR-03 | warning | fixed | 02-REVIEW-FIX.md |
| IN-01 | info | fixed | 03-01-PLAN.md |

Dispositions: `open` (recorded, not yet triaged), `fixed`, `skipped`, `deferred`.
Set `deferred` by hand and put the reason in the Source cell; both are preserved. A `|` in the reason is kept as prose and escaped on the next run.
Re-running the gate keeps every row it can. A row the current review no longer reports is kept and its Source cell flagged, so a finding does not leave this record silently. ONE exception: when a finding id is REUSED by a different finding, the earlier decision cannot keep a row — the id is taken — and it is dropped. A RECORDED decision (anything but `open`) is named on the console when that happens; a row still at `open` is replaced silently, because `open` records no decision to lose.

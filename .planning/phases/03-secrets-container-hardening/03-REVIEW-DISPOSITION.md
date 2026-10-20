---
phase: 03
review: 03-REVIEW.md
titles: json
findings:
  - id: WR-01
    severity: warning
    disposition: open
    title: "Readability check passes for a directory (missing bind-mount source)"
  - id: WR-02
    severity: warning
    disposition: open
    title: "Production enforcement can be switched off by the operator's env file"
  - id: WR-03
    severity: warning
    disposition: open
    title: "DB_PATH is not set by the image or required in production, so bookings can land on the ephemeral layer"
  - id: WR-04
    severity: warning
    disposition: open
    title: "`COPY booking-api/ ./` ships tests, test kit, `.env.example` and any untracked `.env.*` / key files"
  - id: WR-05
    severity: warning
    disposition: open
    title: "Production allows PayHere merchant variables to be empty, and the notify path does not guard it"
  - id: IN-01
    severity: info
    disposition: open
    title: "Doubled image layer from `chown -R /app` after `npm ci`"
  - id: IN-02
    severity: info
    disposition: open
    title: "`emm-local` dev preview serves the whole repo root (`STATIC_DIR=..`)"
  - id: IN-03
    severity: info
    disposition: skipped
    title: "Tests do not cover the directory-key case or the NODE_ENV override"
open: 7
total: 8
recorded: 2026-10-20T10:25:37.443Z
---

# Phase 03: Code Review Disposition

| Finding | Severity | Disposition | Source |
|---------|----------|-------------|--------|
| WR-01 | warning | open | - |
| WR-02 | warning | open | - |
| WR-03 | warning | open | - |
| WR-04 | warning | open | - |
| WR-05 | warning | open | - |
| IN-01 | info | open | - |
| IN-02 | info | open | - |
| IN-03 | info | skipped | 03-REVIEW-FIX.md |

Dispositions: `open` (recorded, not yet triaged), `fixed`, `skipped`, `deferred`.
Set `deferred` by hand and put the reason in the Source cell; both are preserved. A `|` in the reason is kept as prose and escaped on the next run.
Re-running the gate keeps every row it can. A row the current review no longer reports is kept and its Source cell flagged, so a finding does not leave this record silently. ONE exception: when a finding id is REUSED by a different finding, the earlier decision cannot keep a row — the id is taken — and it is dropped. A RECORDED decision (anything but `open`) is named on the console when that happens; a row still at `open` is replaced silently, because `open` records no decision to lose.

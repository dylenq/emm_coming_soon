---
phase: 02-practitioners-booking-choice
plan: 03
subsystem: api
tags: [catalog, data-hygiene, cli, checklist, node-test, privacy, markdown]

requires:
  - phase: 02-practitioners-booking-choice
    provides: "02-01: practitioners.js (missingOnline, isOnlineBookable, inPersonUrl, catalogReport), the server gate, the GET /api/catalog whitelist, and MIXED_CATALOG plus makeStubs in testkit.js"
provides:
  - "booking-api/catalog.json states honestly that calendar IDs, hours and prices are still placeholders: all five practitioners carry a placeholder list, so online booking is off for everyone, and the note explains how to change that"
  - "node booking-api/check-catalog.js: a per-practitioner missing-data report (text, or the fill-in checklist with --markdown) built from the same rule the server enforces"
  - ".planning/phases/02-practitioners-booking-choice/CHECKLIST.md: the generated fill-in table, status table and checkbox lines for the current catalog, with field names and status only"
  - "booking-api/catalog.test.js: six guards on the real catalog file, including that GET /api/catalog never contains a calendar ID"
affects: [02-04 real data collection and phase verification, 05-launch-and-monitoring (LAUNCH-01 re-runs the check), 03-secrets-and-hardening (planning files are still served publicly)]

commits: 2
plan_head_before: 4abd08de2c2acf8258e806eb5ece124e2edbdb8f
plan_head_after: 7c79162f743412cc7cae79952ef0645084b0acbc

actuals:
  tokens: 8419   # chars/4 over the full unified diff of the plan's 5 files (added lines alone: 7712)
  tasks: 2
  commits: 2     # MEASURED: git rev-list --count 4abd08d..7c79162

tech-stack:
  added: []
  patterns:
    - "A generated document is committed together with a check that compares it with a fresh run of the generator (command | diff -q - file), so it cannot drift from the data"
    - "Tests that guard real data read it at run time and never hold a private value themselves"
    - "A CLI importing server.js stays safe because starting the server sits behind the import.meta.main guard"
    - "Tests are proven able to fail by throwaway mutation runs on scratch copies outside the repo"

key-files:
  created:
    - booking-api/catalog.test.js
    - booking-api/check-catalog.js
    - booking-api/check-catalog.test.js
    - .planning/phases/02-practitioners-booking-choice/CHECKLIST.md
  modified:
    - booking-api/catalog.json

key-decisions:
  - "Plan 02-03: all five practitioners, including the first one that holds a personal test calendar, list calendarId, hours and prices under placeholder, so none is online-bookable until the owner puts a real value in and deletes its name from that practitioner's list; reopening the staging practitioner is a one-line edit decided at the plan 02-04 checkpoint"
  - "Plan 02-03: check-catalog.js and the committed CHECKLIST.md are built from catalogReport, the exact rule behind the server gate, and print practitioner ids, names and field names only, because planning files are served over HTTP until Phase 3"
  - "Plan 02-03: catalog.test.js guards the real file (slug ids, a sessions object, a priced first session, known placeholder names, vetted docUrl values, REPLACE calendar IDs never bookable, a clean note) and asserts that GET /api/catalog contains no calendar ID read from the file at run time"
  - "Plan 02-03: two practitioners that share one usable calendar ID are a warning in the report and the checklist, not a block; two REPLACE placeholders or flagged calendars do not warn"

patterns-established:
  - "Placeholder state lives in catalog.json as a per-practitioner list of field names, and a reader sees it in one command"
  - "Report renderers take the report (names and statuses), never the catalog, so they cannot print a value"

requirements-completed: [DATA-01, DATA-03]

coverage:
  - id: D1
    description: "catalog.json lists calendarId, hours and prices under placeholder for each of the five practitioners and carries a rewritten note, and no other value changed from the pre-phase file; online booking and the in-person link are off for all five"
    requirement: "DATA-01"
    verification:
      - kind: other
        ref: "node -e compare of git show 2778375:booking-api/catalog.json with the committed file (only placeholder lists and the note differ), exit 0"
        status: pass
      - kind: integration
        ref: "booking-api/catalog.test.js#GET /api/catalog on the real catalog never exposes a calendar ID"
        status: pass
      - kind: unit
        ref: "booking-api/catalog.test.js#catalog.json: the top-level note carries no address or link"
        status: pass
    human_judgment: false
  - id: D2
    description: "The real catalog is guarded: slug ids, a name and a sessions object per entry, a first practitioner whose session has a numeric price, known placeholder names, vetted docUrl values, REPLACE calendar IDs never bookable, and no calendar ID in the public response"
    requirement: "DATA-01"
    verification:
      - kind: unit
        ref: "booking-api/catalog.test.js (6 tests)"
        status: pass
    human_judgment: false
  - id: D3
    description: "node booking-api/check-catalog.js prints, per practitioner, whether online booking and the in-person link are available and which fields are missing, from the same missingOnline rule as the server; with --markdown it prints the fill-in checklist"
    requirement: "DATA-03"
    verification:
      - kind: unit
        ref: "booking-api/check-catalog.test.js#text report lists each practitioner in catalog order with online status, missing fields and in-person status"
        status: pass
      - kind: unit
        ref: "booking-api/check-catalog.test.js#markdown checklist has the fill-in table, a status row and checkbox lines per practitioner"
        status: pass
      - kind: integration
        ref: "booking-api/check-catalog.test.js#node booking-api/check-catalog.js prints the real catalog without any value and exits 0"
        status: pass
    human_judgment: false
  - id: D4
    description: "CHECKLIST.md is the markdown the command prints for the current catalog, lists all five practitioners in catalog order as not bookable with calendarId, hours and prices flagged, and contains no calendar ID, email address or link"
    requirement: "DATA-03"
    verification:
      - kind: other
        ref: "node booking-api/check-catalog.js --markdown | diff -q - .planning/phases/02-practitioners-booking-choice/CHECKLIST.md, exit 0"
        status: pass
      - kind: other
        ref: "! grep -Eq '@|https?://' .planning/phases/02-practitioners-booking-choice/CHECKLIST.md, exit 0"
        status: pass
    human_judgment: false
  - id: D5
    description: "Edge cases: one, none and all fields missing, an optional link that is never an error, an empty catalog, shared calendars warned about while placeholders are not, catalog order and the fixed field order"
    requirement: "DATA-03"
    verification:
      - kind: unit
        ref: "booking-api/check-catalog.test.js#a practitioner with one missing field, none or all renders correctly, and the optional link is never an error"
        status: pass
      - kind: unit
        ref: "booking-api/check-catalog.test.js#an empty catalog prints No practitioners found and exits 0"
        status: pass
      - kind: unit
        ref: "booking-api/check-catalog.test.js#shared calendars are listed as a warning in the report and the checklist, placeholders are not"
        status: pass
    human_judgment: false
  - id: D6
    description: "No private value is printed: neither renderer, the command line nor the committed checklist contains a calendar ID, an email address, a link, hours, prices or session labels"
    requirement: "DATA-03"
    verification:
      - kind: unit
        ref: "booking-api/check-catalog.test.js#neither renderer prints a calendar ID, an email address or a link"
        status: pass
    human_judgment: false

duration: 11min
completed: 2026-10-19
status: complete
---

# Phase 2 Plan 3: Catalog Placeholder State, Missing-Data Report and Practitioner Checklist Summary

**catalog.json now says plainly that every calendar ID, hours and price is still a placeholder (so all five practitioners are closed for online booking), `node booking-api/check-catalog.js` prints what each one still needs from the same rule the server enforces, and the generated CHECKLIST.md plus 13 new tests keep both honest without ever printing a private value**

## Performance

- **Duration:** 11 min
- **Started:** 2026-10-18T20:19:56Z
- **Completed:** 2026-10-18T20:31:25Z
- **Tasks:** 2 (both auto)
- **Files modified:** 5 (4 created, 1 modified)

## Accomplishments

- Each of the five practitioners in `booking-api/catalog.json` now carries `"placeholder": ["calendarId", "hours", "prices"]`, and the top-level note explains in plain words how to replace a value (put the real value in and delete its name from the list), how to add the In person option (a `docUrl`), how to see what is missing (`node booking-api/check-catalog.js`) and how to try the online flow locally (empty one list in a working copy and do not commit it). A comparison with the pre-phase file proves that only those lists and the note changed, so no value was invented. The real `GET /api/catalog` now reports `online: false` and `inPerson: false` with no sessions for all five (DATA-01).
- `booking-api/check-catalog.js` prints one block per practitioner (`online: bookable` or `not bookable (missing: ...)`, `in person: available` or `not available (doc.lk link not set)`, plus a warning line when two practitioners share a usable calendar) and a closing count line. With `--markdown` it prints the fill-in checklist: a field table, a status table and checkbox lines per practitioner in catalog order and the fixed field order. It is built on `catalogReport`, the rule behind the server gate, so the checklist cannot disagree with the server (DATA-03).
- `CHECKLIST.md` is that markdown, generated by redirecting the command's output and committed beside the phase. It shows all five practitioners as not bookable with calendarId, hours and prices flagged. A one-line diff against a fresh run proves it is current, and a grep proves it holds no address or link.
- `booking-api/catalog.test.js` (6 tests) guards the real file so a typo in a later hand edit fails the suite instead of silently opening or hiding booking, and fetches the real `GET /api/catalog` to prove that no calendar ID read from the file at run time appears in it.
- `booking-api/check-catalog.test.js` (7 tests) covers both renderers with `MIXED_CATALOG` and local fixtures: one, none and all fields missing, a malformed placeholder list, a rejected link versus a link that is simply not set, an empty catalog, shared calendars (a pair and a group of three, case-insensitive), ordering, determinism, privacy of calendar IDs, hours, prices, session labels and links, and a run of the real command in both modes.
- Test count went from 126 to 139 (13 new). The dependency list is unchanged and none of the files this plan must not touch changed.

## Task Commits

Each task was committed atomically:

1. **Task 1: Make catalog.json honest about its own state and guard the real catalog with tests (DATA-01)** - `9e872cb` (feat)
2. **Task 2: The missing-data report, check-catalog.js, its tests, and the generated fill-in checklist (DATA-03)** - `7c79162` (feat)

**Plan metadata:** committed separately after this summary (docs commits, not counted in `commits` above).

Task 2 was run test-first as the plan asked: the seven tests were written and seen to fail (the module did not exist), then `check-catalog.js` was written, and the checklist was generated from the finished command rather than typed.

## Files Created/Modified

- `booking-api/catalog.json` - a `placeholder` list on each of the five practitioners and a rewritten `_note`; every other value is byte-for-byte as before, and no `docUrl` key was added
- `booking-api/catalog.test.js` - six guards that read the real catalog through `loadCatalog()` and one that serves it through `createApp`
- `booking-api/check-catalog.js` - `FIELD_HELP`, `renderText`, `renderMarkdown` and the run-only-as-entry command line (`--markdown` selects the checklist)
- `booking-api/check-catalog.test.js` - seven tests for the renderers, the privacy rule and the real command
- `.planning/phases/02-practitioners-booking-choice/CHECKLIST.md` - the generated checklist for the current catalog (86 lines)

## Decisions Made

- The key decisions in the frontmatter were followed as the plan specified. Choices inside the plan's latitude, none of which change behaviour:
  - The placeholder list sits on its own line after `sessions` in each entry, in the file's existing dense style, so the diff shows exactly one added line per practitioner.
  - `check-catalog.js` keeps the sharing-group logic as a small private function instead of changing `practitioners.js`, which this plan does not list as a file to modify. The grouping rule is the same as in `catalogWarnings`.
  - For an empty catalog the markdown shows the "No practitioners found" sentence under Status and leaves the per-practitioner heading bare, exactly as the spec words it.
  - The tests assert more than the plan lists (determinism, no dates, hours/prices/labels never printed, the rejected-link wording, the malformed-list bullet, the group of three) without changing any test name.

## Deviations from Plan

None - plan executed exactly as written. No Rule 1-3 auto-fixes and no Rule 4 stops were needed. One test-authoring slip (the separator row of the markdown table was counted as a table row in the new test) was fixed in the test file before the first commit; the production code was right.

**Total deviations:** 0
**Impact on plan:** None.

## Issues Encountered

- **The REPLACE guard cannot fail yet.** Test 4 of `catalog.test.js` (an entry whose calendar ID starts with REPLACE is never online-bookable) passes trivially today because every entry also carries the placeholder flag, and the flag alone keeps booking off. The guard becomes live the moment an owner deletes `calendarId` from a list but leaves a REPLACE value in place. A scratch-copy run that deletes the flag and weakens the rule showed the test catches it, and a control run with the flag deleted and the rule intact passes.
- **Tests proven able to fail.** A throwaway harness (kept in the session scratchpad, not in the repo) applied 20 mutations to scratch copies of the catalog or the rule for `catalog.test.js` and 30 mutations to `check-catalog.js` and `practitioners.js` for `check-catalog.test.js` (counts swapped, rows sorted, spacing changed, a date appended, the warning grouping broken, a calendar ID leaked through the report name, the entry guard removed, `--markdown` ignored, a non-zero exit, help text with an address or a pipe, and similar). Every one was killed by the intended test, and four control runs were clean.
- **Repeat runs.** 10 runs of the two new test files and 3 full-suite runs showed no failure.
- **Empty catalog by hand.** The command was also run once against a scratch copy with an empty catalog: both modes print "No practitioners found in booking-api/catalog.json." and exit 0.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- **Plan 02-04 (real data and phase verification):** `node booking-api/check-catalog.js` and `CHECKLIST.md` are the owner's worklist. To open a practitioner for online booking: put the real calendar ID, hours and prices in `booking-api/catalog.json`, delete those names from that practitioner's placeholder list, add a `docUrl` for the In person option, then run `node booking-api/check-catalog.js --markdown > .planning/phases/02-practitioners-booking-choice/CHECKLIST.md` and commit both files. The checkpoint in 02-04 still needs to ask whether the first practitioner (a personal staging calendar) should be reopened for staging tests; that is a one-line edit.
- **Visible effect once deployed:** every Book button on the professionals page disappears (all five practitioners now report neither option) until real data arrives. That is the intended closed-by-default state. Before this plan one practitioner was still bookable.
- **Human checks queued by plan 02-02 (seven browser checks) need one open practitioner.** Empty one placeholder list in a working copy of `booking-api/catalog.json` for the check and do not commit that change; the catalog note says so.
- **Phase 5 (LAUNCH-01):** the smoke test needs at least one online-bookable practitioner whose calendar is shared with the service account, and the go-live checklist should re-run `node booking-api/check-catalog.js`.
- **Concern:** `.planning/` is served publicly by the current image until Phase 3, so this summary and `CHECKLIST.md` list practitioner ids and field names only, with no calendar IDs, addresses or doc.lk links.

## Self-Check: PASSED

- Created files exist: `booking-api/catalog.test.js`, `booking-api/check-catalog.js`, `booking-api/check-catalog.test.js`, `.planning/phases/02-practitioners-booking-choice/CHECKLIST.md`; modified file exists: `booking-api/catalog.json`
- Commits exist: `9e872cb`, `7c79162` (2 commits match `(02-03)`, both authored as `dylenq`, no attribution trailers, no address in either message)
- Every task's acceptance criteria re-run against the committed state: all PASS (six and seven named tests present, every practitioner lists exactly calendarId, hours and prices with no `docUrl` key, the note mentions `check-catalog.js` and `placeholder` and holds no address or link, the checklist has five `### ` headings in catalog order with `- [ ] calendarId - placeholder (flagged)` under each, the checklist equals a fresh run, and the grep for an address or link finds nothing)
- Plan-level verification: full suite 139/139 passing, the two new files 13/13, dependency list unchanged (cors, express, googleapis, nodemailer), untouchable files (jobs, calendar, mailer, payhere, db, slots, contact, script.js, script.min.js and the CSS files) unchanged since the plan base
- Stub scan of added lines: none; no new endpoints, file access, auth paths or schema changes beyond the plan's threat model (the command only reads the catalog and prints)

---
*Phase: 02-practitioners-booking-choice*
*Completed: 2026-10-19*

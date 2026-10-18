---
phase: 02-practitioners-booking-choice
plan: 01
subsystem: api
tags: [express, catalog, booking-gate, node-test, node-vm, fake-dom, tracer]

requires:
  - phase: 01-reliable-payments
    provides: importable createApp with injectable calendar and mailer, node:test harness conventions, the post-payment jobs that this plan deliberately leaves untouched
provides:
  - "booking-api/practitioners.js: the one real-data rule (missingOnline, isOnlineBookable, inPersonUrl, publicEntry, catalogReport, catalogWarnings)"
  - "Server-side gate: GET /api/slots and POST /api/bookings answer 403 for a practitioner whose online data is incomplete or flagged placeholder, before any calendar call"
  - "GET /api/catalog is a whitelist (id, name, online, inPerson, docUrl, sessions) and sessions is empty unless online"
  - "Book buttons on professionals.html carry data-book and js/booking.js hides those whose practitioner has neither option"
  - "booking-ui.test.js: fake-DOM harness that runs the real js/booking.js against a real server"
  - "TEST-03 coverage: slot queries, booking creation, conflicts and the gate through the real routes"
affects: [02-02 choice step, 02-03 catalog data and checklist, 02-04 phase verification, 03-secrets-and-hardening]

commits: 3
plan_head_before: 2e7678c2086c350921cab2d62ecba197c8c35447
plan_head_after: dfa89064dffbdf35e18bb42bd5280d221cf8fd4e

actuals:
  tokens: 16159   # chars/4 over the full unified diff of the plan's 8 files (added lines alone: 13637)
  tasks: 3
  commits: 3      # MEASURED: git rev-list --count 2e7678c..dfa8906

tech-stack:
  added: []
  patterns:
    - "One pure module owns a business rule, and the route gate, the public API flags, the boot warnings and the future checklist all derive from it"
    - "Public API shapes are built by an explicit whitelist function, never by spreading catalog entries"
    - "Run the real browser script in node:vm against a fake DOM and a real createApp server, so wiring errors fail in npm test"
    - "Own-property lookups (Object.hasOwn) for ids that arrive from a client"
    - "Date-relative test fixtures via nextWeekday, memoized per run"

key-files:
  created:
    - booking-api/practitioners.js
    - booking-api/practitioners.test.js
    - booking-api/booking-ui.test.js
  modified:
    - booking-api/server.js
    - booking-api/server.test.js
    - booking-api/testkit.js
    - js/booking.js
    - professionals.html

key-decisions:
  - "Plan 02-01: practitioners.js is the only definition of online-bookable. The slot/booking gate, the /api/catalog flags and the boot warnings all derive from it, so they cannot drift apart (a test pins the flag to the gate for every fixture practitioner)"
  - "Plan 02-01: a gated practitioner answers 403 'Online booking is not available for this practitioner' on both GET /api/slots and POST /api/bookings, before any calendar call. Unknown practitioner, session type, date or inherited name (constructor, __proto__) is 400 via Object.hasOwn, and POST no longer reports an unknown practitioner as a misleading 409"
  - "Plan 02-01: GET /api/catalog is built by publicEntry as a whitelist. sessions is [] unless online so placeholder prices never reach a client, and docUrl is published only when it is https on doc.lk or a subdomain with no credentials or port"
  - "Plan 02-01: an optional per-practitioner placeholder list in catalog.json marks fields as not real yet. A name in the list counts as missing, and an unknown name or a non-list fails closed (the practitioner is not bookable and the report shows placeholder)"
  - "Plan 02-01: Book buttons are bound through data-book and hidden with style.display (the hidden attribute loses to .btn). If the catalog cannot load they stay visible and a click shows the 'temporarily unavailable' alert"
  - "Plan 02-01: the gate lives only in openSlots. jobs.js and the notify route are unchanged, so a client who paid before their practitioner became non-bookable still gets the calendar event and confirmation email"

patterns-established:
  - "Gate at the single shared hook (openSlots) so GET /api/slots and POST /api/bookings can never disagree"
  - "Boot-time console.warn lines carry practitioner ids and field names only, never a value"
  - "Test fixtures built by spreading one base entry and overriding only what differs, with obviously fake values"

requirements-completed: [DATA-02, BOOK-04, BOOK-05, TEST-03]

coverage:
  - id: D1
    description: "Pure real-data rule module (missingOnline, isOnlineBookable, inPersonUrl, publicEntry, catalogReport, catalogWarnings) with every edge case pinned"
    requirement: "DATA-02"
    verification:
      - kind: unit
        ref: "booking-api/practitioners.test.js (15 tests covering each rule clause, docUrl vetting, the public entry, the report and the warnings)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The server refuses GET /api/slots and POST /api/bookings with 403 for a practitioner without real online data, before any calendar call, with no PayHere form and no booking row"
    requirement: "DATA-02"
    verification:
      - kind: integration
        ref: "booking-api/server.test.js#GET /api/slots for a practitioner without real online data answers 403 and never queries the calendar"
        status: pass
      - kind: integration
        ref: "booking-api/server.test.js#POST /api/bookings for a practitioner without real online data answers 403 and creates nothing"
        status: pass
      - kind: integration
        ref: "booking-api/server.test.js#online flag matches the slots gate for every fixture practitioner"
        status: pass
    human_judgment: false
  - id: D3
    description: "GET /api/catalog publishes only id, name, online, inPerson, docUrl and sessions, with a vetted doc.lk link or null and no sessions unless online"
    requirement: "BOOK-04"
    verification:
      - kind: integration
        ref: "booking-api/server.test.js#GET /api/catalog lists every practitioner with the public keys only and the right flags"
        status: pass
      - kind: integration
        ref: "booking-api/server.test.js#GET /api/catalog never contains calendar IDs, hours, buffer or notice settings"
        status: pass
    human_judgment: false
  - id: D4
    description: "The Book button of a practitioner with neither option disappears from professionals.html, a complete practitioner keeps it and opens the form, and a catalog outage leaves every button visible with an alert"
    requirement: "BOOK-05"
    verification:
      - kind: integration
        ref: "booking-api/booking-ui.test.js#tracer: a practitioner without real online data is refused by the API and loses its Book button, a complete one keeps both"
        status: pass
      - kind: integration
        ref: "booking-api/booking-ui.test.js#tracer: if the catalog cannot be loaded the Book buttons stay visible and a click shows the alert"
        status: pass
      - kind: integration
        ref: "booking-api/booking-ui.test.js#wiring: professionals.html carries one data-book hook per catalog practitioner and loads script.min.js before booking.js"
        status: pass
    human_judgment: true
    rationale: "The tests run the real script against a fake DOM, so they prove the logic and the wiring but not what a real browser paints (for example the brief moment the buttons are visible before the catalog arrives)"
  - id: D5
    description: "Slot queries, booking creation (PayHere form, hash, pending row, 10-minute hold, price taken from the catalog), conflicts, races, lapsed holds and calendar outages are covered through the real routes"
    requirement: "TEST-03"
    verification:
      - kind: integration
        ref: "booking-api/server.test.js#POST /api/bookings creates a pending booking and returns the PayHere checkout form"
        status: pass
      - kind: integration
        ref: "booking-api/server.test.js#the same slot cannot be booked twice, sequentially or concurrently"
        status: pass
      - kind: integration
        ref: "booking-api/server.test.js#GET /api/slots removes busy blocks plus the buffer around them"
        status: pass
    human_judgment: false
  - id: D6
    description: "A booking paid before its practitioner became non-bookable still gets its calendar event and confirmation email"
    requirement: "DATA-02"
    verification:
      - kind: integration
        ref: "booking-api/server.test.js#a booking paid before its practitioner was gated still gets its event and confirmation"
        status: pass
    human_judgment: false
  - id: D7
    description: "Container logs list each gated practitioner and its missing field names at start-up, never a value"
    requirement: "DATA-02"
    verification:
      - kind: unit
        ref: "booking-api/practitioners.test.js#catalogWarnings returns one line per gated practitioner, rejected docUrl and shared calendar, and never includes a value"
        status: pass
    human_judgment: true
    rationale: "The console.warn wiring in the server entry block was checked once by hand against a real node server.js process and the real catalog, but no committed test asserts it"

duration: 14min
completed: 2026-10-19
status: complete
---

# Phase 2 Plan 1: Practitioner Rule, Booking Gate and Book-Button Gating Summary

**One pure real-data rule decides per practitioner whether online booking exists; the server enforces it with a 403 before any calendar call, publishes it as a whitelisted catalog, and the page hides the Book button of anyone with no option, all proven by 39 new tests (73 to 112)**

## Performance

- **Duration:** 14 min
- **Started:** 2026-10-18T19:42:00Z
- **Completed:** 2026-10-18T19:56:51Z
- **Tasks:** 3 (one tracer, two auto)
- **Files modified:** 8 (3 created, 5 modified)

## Accomplishments

- A practitioner whose online data is incomplete, malformed or flagged placeholder can no longer be booked through the API. `GET /api/slots` and `POST /api/bookings` answer 403 from a single hook at the top of `openSlots`, so Google is never queried, no PayHere form is returned and no bookings row is written, whatever the browser shows.
- `GET /api/catalog` is now a whitelist built by `publicEntry`: `id`, `name`, `online`, `inPerson`, `docUrl`, `sessions`. Calendar IDs, hours, buffer and notice never appear, `sessions` is empty unless the practitioner is online-bookable, and `docUrl` is only an https link on doc.lk or a subdomain.
- The five Book buttons on `professionals.html` use `data-book` instead of inline handlers. `js/booking.js` hides the buttons of practitioners with neither option and leaves every button visible, with an alert on click, if the catalog cannot load.
- The tracer proves that whole path with the real `js/booking.js` running against a real `createApp` server in `node:vm`.
- Slot queries, booking creation, conflicts, races, lapsed holds, outages and the gate are covered through the real HTTP routes (TEST-03), and a test proves post-payment work is independent of the gate.
- Real-catalog check with the committed code: only the first practitioner is online-bookable today; the other four have REPLACE-style calendar IDs, are refused by both routes, lose their Book button and are named (ids and field names only) in the start-up log.

## Task Commits

Each task was committed atomically:

1. **Task 1: Tracer, a practitioner without real online data is refused by the API and loses its Book button** - `2cddd0e` (feat)
2. **Task 2: Pin the real-data rule with unit tests, shared fixtures and call recording in the testkit** - `5181bc9` (test)
3. **Task 3: TEST-03, slot queries, booking creation and the gate through the real routes** - `dfa8906` (test)

**Plan metadata:** committed separately after this summary (docs commits, not counted in `commits` above).

The tracer feedback gate ran after Task 1 (auto mode off, `human_verify_mode` end-of-phase, automated-only verify): all four verify commands were re-run against the committed state and passed before Tasks 2 and 3 started.

## Files Created/Modified

- `booking-api/practitioners.js` - the pure rule module: `ONLINE_FIELDS`, `missingOnline`, `isOnlineBookable`, `inPersonUrl`, `publicEntry`, `catalogReport`, `catalogWarnings` (no imports, no logging, never throws on junk input)
- `booking-api/server.js` - `UNAVAILABLE`, own-property `entry` lookup, the gate in `openSlots`, 403 answers on both routes, `publicEntry`-based catalog, start-up `catalogWarnings` logging; `createApp` signature, notify route and every other route unchanged
- `js/booking.js` - `loadCatalog`, `bindBookButtons`, `gateBookButtons`, new alert text, `openBookingModal` opens only for an online-bookable practitioner until plan 02-02 adds the choice step
- `professionals.html` - five `data-book` attributes replacing five inline click handlers (modal block and script tags unchanged)
- `booking-api/booking-ui.test.js` - `makePage` fake-DOM harness (`FakeEl`, `FakeSelect`), `startServer`, `until`, 2 tracer tests and 2 wiring tests
- `booking-api/practitioners.test.js` - 15 unit tests for the rule, link vetting, public entry, report and warnings
- `booking-api/testkit.js` - `MIXED_CATALOG` (six practitioners with different option support), `nextWeekday`, `calls.freeBusy` recording and a settable `stubs.busy`; `CATALOG` untouched
- `booking-api/server.test.js` - `start(t, { catalog })`, `post` helper and 20 TEST-03 tests; all 22 existing tests unchanged verbatim

## Decisions Made

- The key decisions listed in the frontmatter were followed as the plan specified.
- Choices inside the plan's latitude, none of which change behaviour:
  - `MONDAY` is computed once per test run and `monday()` returns it, so a test cannot straddle midnight and see two different Mondays.
  - The two "bad input answers 400" tests install a pass-through `console.error` spy and assert zero calls, so "no unexpected logging" is checked directly instead of inferred from the status code.
  - The catalog ordering test also gives one practitioner two sessions in non-alphabetical order, so "keeps each practitioner's session order" is asserted, not only practitioner order.
  - Duplicate names inside a `placeholder` list are reported once in `flagged`.
  - The acceptance line "uses no semicolons except the leading one" was read as "no new statement-terminating semicolons": `js/booking.js` already used semicolons as same-line separators before this plan, and none were added in new code.

## Deviations from Plan

None - plan executed as written. No Rule 1-3 auto-fixes and no Rule 4 stops were needed; every tracer and acceptance check passed without a fix cycle.

**Total deviations:** 0
**Impact on plan:** None.

## Issues Encountered

None.

Verification beyond the planned commands (all outside the repo, nothing left behind):
- Mutation checks on scratch copies: 10 changes to `practitioners.js` and 16 changes to `server.js`, `slots.js` and `practitioners.js` (gate removed or moved after the calendar call, inherited names allowed, client price trusted, hold doubled, lapsed holds never released, calendar ID leaked into the catalog and similar) were each caught by at least one new test.
- 25 repeated runs of the three new or changed test files and 5 full-suite runs: no failure, including the concurrent double-booking test.
- A real `node server.js` smoke run against the real catalog: boot warnings printed (ids and field names only), both routes answered 403 for a REPLACE-calendar practitioner, and no calendar ID appeared in the process logs.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- **Plan 02-02 (choice step):** `/api/catalog` already carries `online`, `inPerson` and a vetted `docUrl`. `openBookingModal` currently returns unless the practitioner is online-bookable; 02-02 replaces that line with the choice step. `makePage` already records `window.open` calls (`state.opened`) and has `FakeSelect`, `focus` tracking and `htmlWrites`, so the choice-step tests can extend it. `js/booking.js` still interpolates catalog labels into `innerHTML` for the session select, which 02-02 is expected to replace with safe option creation.
- **Plan 02-03 (data and checklist):** `catalogReport` and `catalogWarnings` are ready to drive the checklist, and the optional `placeholder` list is the one-line switch for closing a field. The first practitioner in the real catalog is online-bookable today because its calendar entry is a real-looking personal test calendar (value deliberately not reproduced here); 02-03 decides whether to flag it as placeholder.
- **Visible effect once deployed:** four of five Book buttons disappear (their calendar IDs are still placeholders and none has a doc.lk link yet). That is the intended BOOK-05 behaviour, and it persists until real data arrives or plan 02-02 offers the in-person option.
- **Concern:** `.planning/` is served publicly by the current image, so this summary lists practitioner ids and field names only.

## Self-Check: PASSED

- Created files exist: `booking-api/practitioners.js`, `booking-api/practitioners.test.js`, `booking-api/booking-ui.test.js`
- Modified files exist: `booking-api/server.js`, `booking-api/server.test.js`, `booking-api/testkit.js`, `js/booking.js`, `professionals.html`
- Commits exist: `2cddd0e`, `5181bc9`, `dfa8906` (3 commits match `(02-01)`, all authored as `dylenq`)
- Every task's acceptance criteria re-run against the committed state: all PASS
- Plan-level verification: full suite 112/112 passing, the three target files 61/61, dependency list unchanged (cors, express, googleapis, nodemailer), untouchable files (jobs, calendar, mailer, payhere, db, slots, contact, script.js, script.min.js and the CSS files) unchanged since the plan base, `node --check js/booking.js` clean
- Stub scan of added lines: none; no new routes, file access or network surface beyond the plan's threat model

---
*Phase: 02-practitioners-booking-choice*
*Completed: 2026-10-19*

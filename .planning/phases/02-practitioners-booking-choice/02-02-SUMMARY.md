---
phase: 02-practitioners-booking-choice
plan: 02
subsystem: ui
tags: [booking-modal, choice-step, accessibility, radio-cards, node-vm, fake-dom, vanilla-js, css]

requires:
  - phase: 02-practitioners-booking-choice
    provides: "02-01: /api/catalog flags (online, inPerson, docUrl, sessions), the server gate, data-book Book buttons, and the booking-ui.test.js fake-DOM harness with MIXED_CATALOG and nextWeekday"
provides:
  - "The booking modal opens on 'Online or in-person?' with two accessible radio-pattern card buttons, never skipped, showing only the cards the server flags allow"
  - "Online continues into the unchanged session, date, slot and PayHere flow; In person opens the vetted doc.lk link in a new tab with noopener, closes the modal and returns focus to the Book button"
  - "A real Back button that clears session type, date, slot, price and error and keeps name, email, phone and notes"
  - "Catalog text (names, session labels, notes) is rendered as text only; an unsafe or missing docUrl does nothing in the browser"
  - "14 new tests (12 planned, 2 regression) that run the real js/booking.js against a real server, pin the markup and styles, and were proven by a 38-mutation run"
affects: [02-03 catalog data and checklist, 02-04 phase verification, 04-site-content-seo (legacy script cleanup must keep closeModal, handleModalClick and handleKeyboardEvents)]

commits: 3
plan_head_before: 7f9b5f39fbe70fb6a74dbbaa5e906f6a2049bd49
plan_head_after: 70f2ec1b34943cfb872ede75a3311aca48a0ff43

actuals:
  tokens: 7023   # chars/4 over the full unified diff of the plan's 4 files (added lines alone: 5915)
  tasks: 2
  commits: 3     # MEASURED: git rev-list --count 7f9b5f3..70f2ec1 (2 task commits plus 1 deviation fix)

tech-stack:
  added: []
  patterns:
    - "Fixed UI is static markup in the page; JS only shows or hides it through a one-line show(el, visible) helper on style.display, never the hidden attribute"
    - "Every element is looked up with a literal $('id') so the fake-DOM harness and the wiring test can see it"
    - "Catalog strings reach the DOM only through textContent and created elements; a test asserts that no catalog string is ever written to innerHTML"
    - "Request-sequence guard: each slot request is tagged and only the latest may draw; the reset bumps the counter"
    - "New characterization tests are proven by throwaway mutation runs on scratch copies outside the repo"

key-files:
  created: []
  modified:
    - professionals.html
    - css/booking.css
    - js/booking.js
    - booking-api/booking-ui.test.js

key-decisions:
  - "Plan 02-02: the choice step is static markup (#bk-choice) with two real buttons using role radio and aria-checked inside a labelled radiogroup; JS shows or hides cards from the server flags pro.online and pro.inPerson via style.display, and the step is never skipped (D-01, D-03)"
  - "Plan 02-02: In person calls window.open(pro.docUrl, '_blank', 'noopener') synchronously from the click after a browser-side https re-check that does nothing at all for an unsafe or missing link, then closes through a private closeBookingModal (display none, overflow auto, focus back to the Book button) instead of the legacy closeModal (D-02, BOOK-03)"
  - "Plan 02-02: Back and every fresh Online choice run resetOnlineFields (first session type, no date, slot, price or error); name, email, phone and notes are kept, while a fresh open still calls form.reset() (D-04)"
  - "Plan 02-02: catalog text is rendered with textContent and created option elements only, and booking-ui.test.js fails if any catalog string reaches innerHTML (T-02-10)"
  - "Plan 02-02: each slot request is tagged and only the latest may draw, and Back supersedes any request still in flight, so a slow answer can never repopulate a cleared form (Rule 1 fix)"

patterns-established:
  - "Open the modal only for a practitioner with at least one option, and assign the shared pro state only after that check"
  - "Reset to the first session type by rebuilding options and selecting the first id, so the displayed price always matches the selected type"
  - "The legacy close handlers (x, backdrop, Escape) stay in script.js and are verified in a real browser rather than re-implemented"

requirements-completed: [BOOK-01, BOOK-02, BOOK-03, BOOK-04, BOOK-05]

coverage:
  - id: D1
    description: "Clicking Book opens the modal on 'Online or in-person?' with two accessible card buttons, the booking form hidden, focus on the first visible card, and the step never skipped"
    requirement: "BOOK-01"
    verification:
      - kind: integration
        ref: 'booking-api/booking-ui.test.js#choice step: Book opens the modal on "Online or in-person?" with both cards and the booking form hidden'
        status: pass
      - kind: integration
        ref: 'booking-api/booking-ui.test.js#choice step: reopening after a close or an In person choice starts again on the choice step'
        status: pass
    human_judgment: false
  - id: D2
    description: "Choosing Online shows the existing form with the practitioner's session types and price, and the date, slot and details path still reaches the PayHere form with a pending booking"
    requirement: "BOOK-02"
    verification:
      - kind: integration
        ref: 'booking-api/booking-ui.test.js#choice step: choosing Online shows the existing form with the session types and price'
        status: pass
      - kind: integration
        ref: 'booking-api/booking-ui.test.js#choice step: the online path continues through date, slot and details to the PayHere form with a pending booking'
        status: pass
    human_judgment: false
  - id: D3
    description: "Choosing In person opens the practitioner's vetted doc.lk link in a new tab with noopener, closes the modal, restores page scrolling and returns focus to the Book button; an unsafe or missing link does nothing"
    requirement: "BOOK-03"
    verification:
      - kind: integration
        ref: 'booking-api/booking-ui.test.js#choice step: choosing In person opens the doc.lk page in a new tab with noopener and closes the modal'
        status: pass
      - kind: integration
        ref: 'booking-api/booking-ui.test.js#choice step: an unsafe docUrl is ignored by the browser (no tab, modal stays open)'
        status: pass
    human_judgment: false
  - id: D4
    description: "The In person card is absent when the practitioner has no doc.lk link, and a short coming-soon note names the missing mode"
    requirement: "BOOK-04"
    verification:
      - kind: integration
        ref: 'booking-api/booking-ui.test.js#choice step: a practitioner with one option still sees the step, with the other card absent and a coming-soon note (D-03)'
        status: pass
    human_judgment: false
  - id: D5
    description: "The Online card is absent when the practitioner is not online-bookable, and a practitioner with neither option never opens the modal or locks scrolling"
    requirement: "BOOK-05"
    verification:
      - kind: integration
        ref: 'booking-api/booking-ui.test.js#choice step: a practitioner with one option still sees the step, with the other card absent and a coming-soon note (D-03)'
        status: pass
      - kind: integration
        ref: 'booking-api/booking-ui.test.js#choice step: a practitioner with neither option never opens the modal'
        status: pass
    human_judgment: false
  - id: D6
    description: "Back returns to the choice step and clears session type, date, slot, price and error while keeping the client's details; a slot list that arrives late can no longer repopulate the cleared form"
    verification:
      - kind: integration
        ref: 'booking-api/booking-ui.test.js#choice step: Back returns to the choice step and clears session type, date and slot but keeps the client details (D-04)'
        status: pass
      - kind: integration
        ref: 'booking-api/booking-ui.test.js#choice step: a slot list that arrives after Back is ignored (D-04)'
        status: pass
      - kind: integration
        ref: 'booking-api/booking-ui.test.js#choice step: when two slot requests overlap, only the latest answer is shown'
        status: pass
    human_judgment: false
  - id: D7
    description: "Practitioner names, session labels and notes containing markup stay inert text and never reach innerHTML"
    verification:
      - kind: integration
        ref: 'booking-api/booking-ui.test.js#choice step: practitioner names and session labels are rendered as text, never as markup'
        status: pass
    human_judgment: false
  - id: D8
    description: "The choice cards are real buttons with radio roles in a labelled radiogroup, icons are hidden from assistive technology, the note is a polite live region, and booking.css styles the checked and focus-visible states, the stacking grid and the Back link with the slot-button accent and design tokens"
    requirement: "BOOK-01"
    verification:
      - kind: unit
        ref: 'booking-api/booking-ui.test.js#markup: the choice cards are keyboard-operable radio buttons in a labelled radiogroup, with icons hidden from assistive technology'
        status: pass
      - kind: unit
        ref: 'booking-api/booking-ui.test.js#styles: booking.css styles the checked and focus-visible states of the choice cards and the Back link'
        status: pass
    human_judgment: false
  - id: D9
    description: "Visual layout, focus ring visibility, responsive stacking, real new-tab behaviour and the legacy x, backdrop and Escape closes in a real browser"
    verification: []
    human_judgment: true
    rationale: "The fake DOM cannot judge layout, focus rings or popup behaviour, so the plan queues seven human checks for the end-of-phase batch. A throwaway real-browser run (headless Chrome over the DevTools protocol, scratch only, not committed) observed all seven, but that is executor evidence, not a human sign-off."

duration: 13min
completed: 2026-10-19
status: complete
---

# Phase 2 Plan 2: Online-or-In-Person Choice Step Summary

**The booking modal now opens on an accessible 'Online or in-person?' step that shows only the options the server says exist, sends Online into the unchanged PayHere flow and In person to the practitioner's doc.lk page in a new tab, with a Back button that clears the form, all proven by 14 new tests against the real script and a real server**

## Performance

- **Duration:** 13 min
- **Started:** 2026-10-18T20:02:31Z
- **Completed:** 2026-10-18T20:16:08Z
- **Tasks:** 2 (both auto), plus 1 deviation fix
- **Files modified:** 4 (none created)

## Accomplishments

- Clicking Book opens the modal on a step headed "Online or in-person?" with two large card buttons (Online session, In person), each with an icon and a one-line explanation. They are real buttons with `role="radio"` and `aria-checked` inside a labelled radiogroup, so Tab and Enter or Space work, and focus lands on the first visible card while the booking form is hidden (BOOK-01, D-01).
- Online hides the step and shows the familiar form with the practitioner's session types and price. Picking a date, a slot and the details still reaches the PayHere form with a pending booking, proven end to end against a real `createApp` server (BOOK-02).
- In person opens the practitioner's vetted doc.lk link with `window.open(pro.docUrl, "_blank", "noopener")` straight from the click, closes the modal, restores scrolling and returns focus to the Book button, so the EMM page stays open behind it (D-02, BOOK-03). The browser re-checks that the link starts with https and does nothing at all for `javascript:`, `http:` or a missing link.
- A card is absent when the server flag is off, and a practitioner with one option still sees the step with a short coming-soon note ("Online sessions with {name} coming soon" or "In-person sessions with {name} coming soon"). A practitioner with neither option never opens the modal (BOOK-04, BOOK-05, D-03).
- A real Back button at the top of the form returns to the choice step and clears session type (back to the first), date, slot, price and error while keeping name, email, phone and notes. Closing and reopening always starts again on the choice step with the form reset (D-04).
- Catalog text (names, session labels, notes) is written with `textContent` and created option elements. The old template that interpolated session labels into markup is gone, and a test fails if any catalog string ever reaches `innerHTML`.
- Test count went from 112 to 126 (14 new tests in `booking-ui.test.js`). Every new test was proven able to fail: 38 mutations of the production file, the markup and the stylesheet, applied to scratch copies outside the repo, were all caught by the intended test.

## Task Commits

Each task was committed atomically:

1. **Task 1: Choice step - Book opens on "Online or in-person?", Online continues into the existing flow, In person opens doc.lk, Back clears** - `62aa45d` (feat)
2. **Task 2: Choice-step edge states and accessibility - neither option, unsafe links, inert text, reopen, markup and style checks** - `340c7b5` (test)
3. **Deviation fix: ignore a slot list that arrives after Back or after a newer request** - `70f2ec1` (fix)

**Plan metadata:** committed separately after this summary (docs commits, not counted in `commits` above).

Task 1 was run test-first: the six Task 1 tests were added and seen to fail (every one died on the missing choice elements) before any markup, style or script change. Task 2's tests characterize Task 1 and passed on first run, which is why they were then proven by mutation (see Issues Encountered).

## Files Created/Modified

- `professionals.html` - Booking Modal block only: the `#bk-choice` step (heading, radiogroup with the two card buttons, polite note) between the modal header and the form, and the `#bk-back` button as the first child of the form. Nav, footer, the Book buttons and both script tags (order unchanged) are untouched
- `css/booking.css` - card, checked, hover, focus-visible, responsive grid and Back link rules in the file's compact one-line style, reusing the slot-button accent and the design tokens for spacing, radius, border, shadow and transition
- `js/booking.js` - `show`, `closeBookingModal`, `resetOnlineFields`, `showChoice`, `chooseOnline`, `chooseInPerson`, the `opener` and `slotRequest` variables, the rewritten `openBookingModal`, the three new listeners, and the request guard in `loadSlots`
- `booking-api/booking-ui.test.js` - 14 new tests plus the `openChoice`, `isShown`, `serving` and `slowSlots` helpers

## Decisions Made

- The key decisions in the frontmatter were followed as the plan specified, with these small choices inside its latitude:
  - `chooseInPerson` checks the link before touching anything, so an unsafe link leaves the cards exactly as they were (the plan's wording allowed marking the card first; "does nothing" was read literally).
  - `openBookingModal` looks the practitioner up into a local name and assigns the shared `pro` only once it has an option to offer, so an unknown id can never replace the state of a modal that is already open.
  - The Back test (test 5 of Task 1) sets an error message before pressing Back, so "Back clears the error" is genuinely exercised instead of passing on an already-empty field.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] A slow slot list could repopulate the form after Back**
- **Found during:** Task 2 (reviewing the Back flow while the edge-state tests were being written; confirmed with a throwaway test on a scratch copy)
- **Issue:** `loadSlots` let any answer draw, whenever it arrived. After the date changed, Back and a fresh Online choice, a slow answer for the old date drew slot buttons into the cleared form while the date input was empty, breaking the D-04 promise that Back clears the date and slot. The same gap also let a slow answer for an earlier date overwrite the list for the date now selected.
- **Fix:** each `loadSlots` call takes a number from `slotRequest` and only the latest may draw (the success and the failure branch both drop a superseded answer); `resetOnlineFields` bumps the counter so Back supersedes anything in flight. Written test-first: two regression tests failed first (a stale list repopulated the form; an older answer overwrote the newer one), then passed.
- **Files modified:** `js/booking.js`, `booking-api/booking-ui.test.js`
- **Verification:** 18/18 in `booking-ui.test.js`, 126/126 in the full suite, three new mutations (guard removed, reset not superseding, newer request not superseding) each caught by the intended test, and a real-browser run showed slots loading and the form clearing after Back
- **Committed in:** `70f2ec1`

---

**Total deviations:** 1 auto-fixed (1 bug)
**Impact on plan:** The plan said to leave `loadSlots` as it was, but Task 2 explicitly allows the smallest fix to `js/booking.js` when a test exposes a production bug, and the race breaks the Back guarantee this plan delivers. The change is four small lines plus one variable and alters nothing for a request that is not superseded. No scope creep.

## Issues Encountered

- **Task 2's tests passed on first run**, as the plan predicted, so they had never been seen failing. To prove they can, a throwaway harness (kept in the session scratchpad, not in the repo) applied 38 single-string mutations to scratch copies of `js/booking.js`, `professionals.html` and `css/booking.css` (noopener dropped, https guard removed, labels via `innerHTML`, form not hidden, focus or scroll not restored, reset steps removed, ARIA attributes stripped, script order reversed, focus and accent styles removed, and so on). All 38 were killed, each by the test meant to catch it, and the control run was clean. Repeated runs (15 of the booking-ui file, 4 of the full suite) showed no flakiness.
- **Real-browser evidence (executor, not a human check).** A throwaway script drove headless Chrome over the DevTools protocol against the real page and a real server on fake practitioner data, with real mouse and key events. Observed: cards side by side at 1280px and stacked at 375px with no horizontal overflow; the green `:focus-visible` ring on Tab; Space on the focused card chooses it and focus moves to the session select; Back returns focus to the first card; In person opened a new tab whose target reported `canAccessOpener: false`, left the EMM page open and restored scrolling and focus to the Book button; the x button, a backdrop click and Escape all still close the modal; slot buttons load and clear after Back. Screenshots were reviewed and nothing was committed.
- **Observations for the end-of-phase human check (nothing here is a defect of this plan):**
  - With a single option the lone card stretches across the full row; it reads fine, but the owner may prefer a narrower card.
  - Programmatic focus on the first card shows the site's existing heavy black `button:focus` ring (keyboard focus shows the green ring); that global rule is not part of this plan.
  - The x close button, the backdrop click and Escape do not return focus to the Book button (only the In person path does); that is existing legacy behaviour in `script.js`, and the x is a `span`, not a button.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- **Human checks queued for the end-of-phase batch** (from this plan's Task 2 verify block; the executor did not stop for them). With the server running from the repository root using the repository's local-run settings (fake calendar, sandbox payments), open the professionals page and, for a practitioner with real or temporarily opened data, check: (1) the modal opens on "Online or in-person?" with two cards side by side on desktop and stacked at about 375px; (2) each card shows icon, title and one-line text, and hover, keyboard focus and the checked state are clearly visible; (3) Enter or Space on a focused card chooses it; (4) Online shows the familiar form with a Back link that returns to the cards; (5) In person opens the doc.lk page in a NEW tab while the EMM page stays open, the modal is closed and the page scrolls normally; (6) a practitioner with one option shows only that card plus the "coming soon" line; (7) the x button, a click on the dark backdrop and Escape still close the modal. Any temporary catalog edit made for the check must be undone and not committed.
- **Plan 02-03 (catalog data and checklist):** nothing here changes `catalog.json` or its keys, so it can run in either order. Today the real catalog still shows only the first practitioner as online-bookable and none has a doc.lk link, so on the live page every other practitioner's Book button stays hidden until real data arrives.
- **Phase 4 (legacy script cleanup):** the modal's x, backdrop and Escape still depend on `closeModal`, `handleModalClick` and `handleKeyboardEvents` in `js/script.js`; keep them when the dead wizard code is removed, and regenerate `js/script.min.js` if `script.js` is ever edited.
- **Concern:** `.planning/` is served publicly by the current image, so this summary lists practitioner ids and field names only, with no calendar IDs, addresses or doc.lk links.

## Self-Check: PASSED

- Modified files exist: `professionals.html`, `css/booking.css`, `js/booking.js`, `booking-api/booking-ui.test.js` (no files created)
- Commits exist: `62aa45d`, `340c7b5`, `70f2ec1` (3 commits match `(02-02)`, all authored as `dylenq`, no attribution trailers)
- Every task's acceptance criteria re-run against the committed state: all PASS (12 named tests present, all markup, style and script strings present, two `role="radio"` cards, `script.min.js` before `booking.js`, `node --check` clean)
- Plan-level verification: full suite 126/126 passing, `booking-ui.test.js` 18/18, dependency list unchanged (cors, express, googleapis, nodemailer), untouchable files (jobs, calendar, mailer, payhere, db, slots, contact, script.js, script.min.js and the CSS files) unchanged since the plan base
- Stub scan of added lines: none (the "coming soon" text is the intended D-03 copy, and the other matches are state resets); no new endpoints, file access, auth paths or schema changes beyond the plan's threat model

---
*Phase: 02-practitioners-booking-choice*
*Completed: 2026-10-19*

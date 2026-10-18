# Phase 2: Practitioners & Booking Choice - Context

**Gathered:** 2026-10-18
**Status:** Ready for planning

<domain>
## Phase Boundary

The booking modal opens on an "Online or in-person?" step. Online continues into the existing session → date → slot → PayHere flow; in-person sends the client to that practitioner's doc.lk page. Each option only appears when the catalog data behind it is real: the server decides whether a practitioner is online-bookable (no placeholder calendar IDs or flagged placeholder values) and whether they have a doc.lk URL. Practitioners with neither keep their profile but have no Book button. The catalog is filled with whatever real data exists, and a checklist shows what is still missing per practitioner. Automated tests cover booking creation and slot queries, including the online-bookable gating.

Covers: DATA-01, DATA-02, DATA-03, BOOK-01, BOOK-02, BOOK-03, BOOK-04, BOOK-05, TEST-03. Not in this phase: secret rotation / env fail-fast / container hardening (Phase 3), page content, dead-code cleanup and SEO (Phase 4), booking in-person sessions on this site (out of scope — doc.lk handles them).

</domain>

<decisions>
## Implementation Decisions

### Choice step UX
- **D-01:** The first modal step shows two large cards: "Online session" (video call, book and pay here) and "In person" (book at the clinic on doc.lk), each with an icon and a one-line explanation. Cards follow the existing accessible radio pattern used by the slot buttons (`role="radio"` / `aria-checked`, keyboard operable).
- **D-02:** Choosing in-person opens the practitioner's doc.lk URL in a new tab (`rel="noopener"`) and closes the modal, so the EMM site stays open behind it.
- **D-03:** If a practitioner has only one available option, the choice step is still shown with just the available card, plus a short note that the other mode isn't available yet (e.g. "Online sessions with {name} coming soon"). The step is never skipped.
- **D-04:** The online form has a "← Back" link at the top that returns to the choice step. Going back clears any session type, date and slot already picked.

### Claude's Discretion
These areas were not discussed; the planner chooses, staying within the requirements and constraints:
- **Real-data rule (DATA-02):** how the server decides a practitioner is online-bookable (e.g. reject `REPLACE…` calendar IDs and fields explicitly flagged as placeholders, require hours + at least one session with a price). Server-side gating must also be enforced on `GET /api/slots` and `POST /api/bookings`, not just hidden in the UI. The current test calendar (`nimethri` → personal Gmail) may be treated as placeholder or flagged; planner decides, but it must be easy to change when the real calendar ID arrives.
- **Catalog API shape:** `/api/catalog` gains whatever the modal and page need (e.g. `online`/`inPerson` availability and the doc.lk URL); never expose `calendarId`.
- **Hiding Book buttons (BOOK-05):** how `professionals.html` learns availability (e.g. fetch `/api/catalog` on load and hide/show buttons) and what happens if the API is unreachable. Keep the "Book" entry points working without JS errors.
- **Data & checklist (DATA-01/DATA-03):** format and location of the per-practitioner missing-data checklist, and how real data that is available gets into `booking-api/catalog.json`. Ask the user for real values during planning/execution where needed; never invent real-looking data.
- Card copy, icons and styling (match `css/booking.css` and design tokens in `css/styles.css`).

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Requirements & scope
- `.planning/REQUIREMENTS.md` — DATA-01..03, BOOK-01..05, TEST-03 wording
- `.planning/ROADMAP.md` §Phase 2 — goal and success criteria
- `.planning/PROJECT.md` — Key Decisions (choice step first, doc.lk link-out, incomplete data hides online), Out of Scope, constraints (partial data at launch, no framework)

### Prior phase
- `.planning/phases/01-reliable-payments/01-CONTEXT.md` — test harness decisions (D-10: `createApp` importable, `node:test`, stubbed calendar/mailer, throwaway SQLite) to reuse for TEST-03

### Codebase maps
- `.planning/codebase/ARCHITECTURE.md`, `.planning/codebase/CONVENTIONS.md`, `.planning/codebase/TESTING.md`

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `js/booking.js` `window.openBookingModal(proId)`: loads `/api/catalog` once, fills `#bk-type`, resets form. The new choice step slots in before this form.
- `js/booking.js` `api()` helper and slot-button radio pattern (role/aria-checked) — reuse for the choice cards.
- `booking-api/server.js` `createApp({ db, catalog, env, calendar, mailer })` — already injectable; tests in `booking-api/server.test.js` show how to spin it up with a custom catalog.

### Established Patterns
- Catalog is JSON data (`booking-api/catalog.json`, keyed by practitioner id), not env.
- `/api/catalog` currently returns only `id`, `name`, `sessions` — `calendarId` is kept server-side.
- Browser JS style: no semicolons, double quotes; server JS: semicolons, single quotes. Errors as `{ error }` JSON.

### Integration Points
- `professionals.html`: five hardcoded `onclick="openBookingModal('<id>')"` Book buttons and the `#booking-modal` / `#booking-form-v2` markup (choice step markup goes here).
- `booking-api/server.js`: `GET /api/catalog`, `openSlots()` (used by `GET /api/slots` and `POST /api/bookings`) — gating hooks in here.
- Watch out: `js/script.js:270` defines a legacy global `openBookingModal(service)`; make sure it does not shadow/clash with the `js/booking.js` version on `professionals.html` (full dead-code removal is Phase 4).

</code_context>

<specifics>
## Specific Ideas

- Card labels along the lines of "Online session — video call, book and pay here" and "In person — book at the clinic on doc.lk".
- Single-option note wording like "Online sessions with {name} coming soon".

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>

---

*Phase: 02-practitioners-booking-choice*
*Context gathered: 2026-10-18*

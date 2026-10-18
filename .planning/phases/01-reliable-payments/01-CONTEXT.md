# Phase 1: Reliable Payments - Context

**Gathered:** 2026-10-18
**Status:** Ready for planning

<domain>
## Phase Boundary

After PayHere confirms a payment, the booking API keeps trying to create the Google Calendar event (with Meet link) and send the confirmation email until both succeed or a retry limit is reached. The admin is emailed when that can't be completed and whenever a paid booking lands in `conflict`. `server.js` becomes importable by tests, and the PayHere notify flow gets automated tests.

Covers: TEST-01, TEST-02, PAY-01, PAY-02, PAY-03. Not in this phase: catalog/booking-choice changes (Phase 2), env fail-fast / container hardening (Phase 3), rate limiting (v2).

</domain>

<decisions>
## Implementation Decisions

### Retry behaviour
- **D-01:** Post-payment work (calendar event, confirmation email, admin alerts) is persisted in SQLite and retried by a background sweep with backoff, so a container restart does not lose pending work. — **Reversibility:** costly — adds columns/table to the bookings DB that existing rows must be migrated for.
- **D-02:** Retries use a bounded schedule (roughly ~6 attempts over ~1 hour; exact numbers are Claude's discretion). Event creation and email are tracked as separate steps so a working step isn't redone when only the other fails.
- **D-03:** Retries must not create duplicate calendar events or duplicate emails (idempotent per booking).

### Client experience while retrying
- **D-04:** As soon as a booking is `paid`, the confirmation page shows it as confirmed and says the Meet link will arrive by email shortly (the page should not hang on "processing" waiting for the event).
- **D-05:** If the calendar event still can't be created after all retries, the client still gets a confirmation email without a Meet link, saying EMM will send the link separately.

### Admin alerts
- **D-06:** Admin alerts go to the existing `CONTACT_TO` address (no new env var).
- **D-07:** Alert triggers: (a) a paid booking that still lacks an event or confirmation email after retries are exhausted — the alert says what's missing and that the event must be created by hand; (b) any paid booking that lands in `conflict`. Alerts include booking id, client name/email/phone, practitioner, session, and start time.
- **D-08:** If sending an alert fails (e.g. SMTP down), the alert is retried on the same persisted schedule and every failure logs a clear ERROR line.

### Conflict handling
- **D-09:** On `conflict`, the client automatically gets an email saying the slot was taken while payment processed and EMM will contact them to rebook or refund; the admin gets the alert from D-07. Refunds stay manual.

### Tests
- **D-10:** `server.js` exports the app (and whatever the sweep needs) without calling `listen` on import; tests use `node:test` + `node:assert/strict` like `booking-api/slots.test.js`, with calendar and mailer stubbed and a throwaway SQLite DB.
- **D-11:** Notify tests cover at minimum: valid payment → `paid`; bad signature → 400; wrong amount/currency → 400; payment after hold lapsed with slot taken → `conflict`; duplicate notify is idempotent. Retry/alert behaviour gets tests too.

### Added during planning (2026-10-18, from plan-checker review)
- **D-12:** A verified PayHere success callback for a booking already marked `failed` (e.g. the client retried the card on the same checkout) is accepted like a payment after an expired hold: the booking becomes `paid` (with the normal post-payment work) if the slot is still free, otherwise `conflict` (client email + admin alert per D-07/D-09). It must never be silently ignored.
- **D-13:** When the calendar event is created but Google returns no Meet link (e.g. a personal Gmail calendar that can't create Meet), the admin gets an alert at `CONTACT_TO` so they send the link by hand; the client's confirmation keeps saying EMM will send the link separately. This extends the D-07 alert triggers and uses the same persisted retry and ERROR-logging rules as D-08.

### Claude's Discretion
- Exact retry counts, intervals and sweep frequency.
- Whether retry state lives as columns on `bookings` or a separate jobs table.
- Wording of the client and admin emails (keep the tone of `booking-api/mailer.js`).
- How the sweep is started (on boot + interval) and stopped in tests.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Project scope
- `.planning/PROJECT.md` — core value, constraints, key decisions
- `.planning/REQUIREMENTS.md` — TEST-01, TEST-02, PAY-01..03
- `.planning/ROADMAP.md` — Phase 1 success criteria

### Codebase
- `.planning/codebase/ARCHITECTURE.md` — paid booking flow, booking status machine, single-instance constraint
- `.planning/codebase/CONCERNS.md` — post-payment failure, conflict-only-logs, untestable `server.js`
- `.planning/codebase/TESTING.md` — existing `node:test` setup

No external specs — requirements fully captured in decisions above.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `booking-api/payhere.js` `verifyNotify` / `fmtAmount`: already tested; reuse in notify tests to build signed bodies.
- `booking-api/mailer.js` `sendConfirmation`: already handles a missing `meetLink`; extend with conflict and admin-alert emails. `sendContact` shows the throw-when-unconfigured pattern alerts should follow.
- `booking-api/db.js` `openDb(path)`: accepts a path, so tests can open a temp DB.

### Established Patterns
- Notify handler (`booking-api/server.js` ~L96-131) replies 200 to PayHere first, then runs post-payment steps; the claim is an idempotent `BEGIN IMMEDIATE` transaction. Keep that ordering.
- Module-level singletons (`db`, `catalog`, mail transport) and `app.listen` at the bottom of `server.js` — the reason it isn't importable today.
- Status values: `pending` → `paid` | `failed` | `expired` | `conflict`.

### Integration Points
- `booking-api/server.js` notify handler: replace the fire-once try/catch with enqueuing persisted work.
- `booking-api/calendar.js` `createEvent({ bookingId, ... })`: check whether it is idempotent per booking before retrying (D-03).
- `js/booking-status.js`: `paid` message should mention the Meet link arriving by email (D-04). Remember pages load the regenerated min file only if one exists for it.

</code_context>

<specifics>
## Specific Ideas

No specific requirements — open to standard approaches.

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>

---

*Phase: 01-reliable-payments*
*Context gathered: 2026-10-18*

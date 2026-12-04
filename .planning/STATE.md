---
gsd_state_version: "1.0"
current_phase: 5
current_phase_name: Launch
status: verifying
stopped_at: Completed 05-02-PLAN.md
last_updated: "2026-12-04T18:16:09.528Z"
last_activity: 2026-12-04
last_activity_desc: Phase 5 execution started
state_head: b388bb36932b89b07c634f509172f4b6a4c33231
progress:
  total_phases: 5
  completed_phases: 1
  total_plans: 14
  completed_plans: 14
  percent: 20
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-10-18)

**Core value:** A client can book and pay for an online session with a real practitioner and reliably receive a confirmed calendar slot with a Meet link — or, for an in-person visit, get sent to the right doc.lk page.
**Current focus:** Phase 5 — Launch

## Current Position

Phase: 5 (Launch) — EXECUTING
Plan: 2 of 2
Status: Phase complete — ready for verification
Last activity: 2026-12-04 - Completed quick task 261204-wpd: Port React Bits components to vanilla JS site-wide (BlurText, scroll reveal, SpotlightCard, CountUp, SoftAurora hero)

Progress: [██░░░░░░░░] 20%

## Performance Metrics

**Velocity:**
- Total plans completed: 3
- Average duration: - min
- Total execution time: 0.0 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| 01 | 3 | - | - |

**Recent Trend:**
- Last 5 plans: -
- Trend: -

*Updated after each plan completion*
**Per-Plan Metrics:**

| Plan | Duration | Tasks | Files |
|------|----------|-------|-------|
| Phase 01 P01 | 12 min | 2 tasks | 5 files |
| Phase 01 P02 | 10 min | 3 tasks | 6 files |
| Phase 01 P03 | 15 min | 3 tasks | 3 files |
| Phase 02 P01 | 14 min | 3 tasks | 8 files |
| Phase 02 P02 | 13 min | 2 tasks | 4 files |
| Phase 02 P03 | 11 min | 2 tasks | 5 files |
| Phase 02 P04 | 10min | 2 tasks | 2 files |
| Phase 03 P01 | 15min | 3 tasks | 7 files |
| Phase 03 P02 | 15min | 3 tasks | 8 files |
| Phase 04 P01 | 15min | 3 tasks | 33 files |
| Phase 05 P01 | 25 min | 3 tasks | 2 files |
| Phase 05 P02 | 10min | 2 tasks | 3 files |

## Accumulated Context

### Decisions

Decisions are logged in PROJECT.md Key Decisions table.
Recent decisions affecting current work:

- Roadmap: TEST-01/02 and payment retries/alerts first; TEST-03 sits with booking gating in Phase 2
- Roadmap: Secrets/config hardening in Phase 3, launch checklist and smoke test last
- [Phase 01]: Plan 01-01: post-payment work is persisted in a separate SQLite jobs table (UNIQUE booking_id+kind, INSERT OR IGNORE) so existing bookings rows need no migration and existing paid rows are not backfilled (D-01)
- [Phase 01]: Plan 01-01: sweep jobs are leased by a guarded UPDATE that bumps attempts at claim time and hides the job for 10 minutes; 6 attempts at 0, 1, 6, 16, 31 and 61 minutes (D-02, T-01-03, T-01-05)
- [Phase 01]: Plan 01-01: a verified PayHere success callback claims pending, expired and failed bookings; replays for paid or conflict bookings claim nothing (D-12, D-03)
- [Phase 01]: Plan 01-01: server.js is importable via createApp({db,catalog,env,calendar,mailer,onWorkQueued}) returning {app,sweep}; listen, DB open and sweep start sit behind an import.meta.main guard (D-10, TEST-01)
- [Phase 01]: Calendar 403 rate limits treated as transient; SMTP timeouts added via connection URL unless operator-set
- [Phase 01]: Jobs whose attempts reach MAX_ATTEMPTS via interrupted claims are given up at claim time; one admin_alert_incomplete per booking queued atomically in finish
- [Phase 02]: Plan 02-01: practitioners.js is the only definition of online-bookable; the slot and booking gate, the /api/catalog flags and the start-up warnings all derive from it so they cannot drift (DATA-02)
- [Phase 02]: Plan 02-01: a gated practitioner answers 403 on GET /api/slots and POST /api/bookings from one hook at the top of openSlots, before any calendar call; unknown or inherited ids are 400 via Object.hasOwn and POST no longer returns a misleading 409 for an unknown practitioner (BOOK-05, TEST-03)
- [Phase 02]: Plan 02-01: GET /api/catalog is a publicEntry whitelist (id, name, online, inPerson, docUrl, sessions); sessions is empty unless online and docUrl is only an https link on doc.lk or a subdomain (BOOK-04)
- [Phase 02]: Plan 02-01: an optional per-practitioner placeholder list in catalog.json flags fields as not real yet; an unknown name or a non-list fails closed (DATA-02)
- [Phase 02]: Plan 02-01: Book buttons use data-book and are hidden with style.display when a practitioner has neither option; they stay visible with an alert if the catalog cannot load (BOOK-05)
- [Phase 02]: Plan 02-01: the gate lives only in openSlots; jobs.js and the notify route are unchanged so already-paid bookings still get their calendar event and confirmation email
- [Phase 02]: Plan 02-02: the choice step is static markup with two real buttons using role radio and aria-checked in a labelled radiogroup; JS shows or hides the cards from the server flags via style.display and the step is never skipped, a single option shows a coming-soon note (BOOK-01, D-01, D-03)
- [Phase 02]: Plan 02-02: In person calls window.open with noopener synchronously from the click after a browser-side https re-check that does nothing for an unsafe or missing link, then closes through a private closeBookingModal (scroll restored, focus back to the Book button) instead of the legacy closeModal (BOOK-03, D-02)
- [Phase 02]: Plan 02-02: Back and every fresh Online choice run resetOnlineFields (first session type, no date, slot, price or error) and keep name, email, phone and notes; a fresh open still calls form.reset() (D-04)
- [Phase 02]: Plan 02-02: catalog text is rendered with textContent and created option elements only, and booking-ui.test.js fails if any catalog string reaches innerHTML (T-02-10)
- [Phase 02]: Plan 02-02: each slot request is tagged and only the latest may draw, and Back supersedes any request in flight, so a slow answer cannot repopulate a cleared form
- [Phase 02]: Plan 02-03: all five practitioners, including the first one that holds a personal test calendar, list calendarId, hours and prices under placeholder, so none is online-bookable until the owner puts a real value in and deletes its name from that list; reopening the staging practitioner is a one-line edit for the plan 02-04 checkpoint (DATA-01)
- [Phase 02]: Plan 02-03: check-catalog.js and the committed CHECKLIST.md are built from catalogReport, the rule behind the server gate, and print ids, names and field names only because planning files are served over HTTP until Phase 3; regenerate the checklist with node booking-api/check-catalog.js --markdown redirected into CHECKLIST.md after every catalog edit (DATA-03)
- [Phase 02]: Plan 02-03: catalog.test.js guards the real catalog file (slug ids, sessions object, priced first session, known placeholder names, vetted docUrl, REPLACE ids never bookable, clean note) and proves that GET /api/catalog holds no calendar ID read from the file at run time (DATA-01)
- [Phase 02]: Plan 02-03: two practitioners sharing one usable calendar ID are a warning in the report and the checklist, not a block; REPLACE placeholders and flagged calendars do not warn (DATA-03)
- [Phase 02]: 02-04: nimethri open on staging test calendar until real calendar ID arrives; Ravindi rate line kept
- [Phase 02]: 02-05: Missing PayHere config returns 503 before insert (no orphaned hold); local preview loads the API env file
- [Phase 03]: checkEnv runs only from the entry block; production exits 1, dev warns; PayHere stays degrade-only
- [Phase 03]: Dockerfile uses explicit COPY allowlist; sitemap.xml COPY deferred to Phase 4
- [Phase 04]: SITE_URL env wins over site.config.json; invalid origin exits 2 before any write
- [Phase 04]: Keep handleModalClick + window click binding (booking.js backdrop close depends on it)
- [Phase 05]: smoke.js --book refuses any non-sandbox checkout action and never submits the PayHere form
- [Phase 05]: LAUNCH.md links CLIENT-ACTIONS, fake env examples only; live switch uses read-only smoke

### Pending Todos

None yet.

### Blockers/Concerns

- Phase 2: practitioner data arrives incrementally; site must launch with partial data
- Phase 4: SEO needs a configurable domain (domain not chosen yet)
- Phase 5: PayHere live switch-over is a checklist item, not code

### Quick Tasks Completed

| # | Description | Date | Commit | Directory |
|---|-------------|------|--------|-----------|
| 261023-wkj | Jitsi video links for online sessions | 2026-10-23 | abcbcca | [261023-wkj-jitsi-video-links-for-online-sessions](./quick/261023-wkj-jitsi-video-links-for-online-sessions/) |
| 261123-0ce | Site-wide UI/UX refresh from inspo references | 2026-11-22 | 0033817 | [261123-0ce-site-wide-ui-ux-refresh-from-inspo-refer](./quick/261123-0ce-site-wide-ui-ux-refresh-from-inspo-refer/) |
| 261123-m0n | Monochrome redesign (taste skill + inspo) | 2026-11-23 | 59f3770 | [261123-m0n](./quick/261123-m0n-monochrome-redesign-taste-inspo/) |
| 261125-mot | 10 motion rules + lighter dark mode | 2026-11-25 | 0ea9cd4 | [261125-mot](./quick/261125-mot-motion-rules-lighter-dark-mode/) |
| 261125-pzt | Zoom page transitions from the clicked link | 2026-11-25 | b2526eb | [261125-pzt](./quick/261125-pzt-page-zoom-transitions/) |
| 261125-jnk | Animation smoothness pass | 2026-11-25 | 6c152c8 | [261125-jnk](./quick/261125-jnk-animation-smoothness-pass/) |
| 261125-mhf | Mobile hero fills the first screen | 2026-11-25 | 364876c | [261125-mhf](./quick/261125-mhf-mobile-hero-first-screen/) |
| 261125-ctr | Contrast pass | 2026-11-25 | 00599f5 | [261125-ctr](./quick/261125-ctr-contrast-pass/) |
| 261204-v4f | Port React Bits LogoLoop behaviour to the partner ribbons in vanilla JS | 2026-12-04 | 5ddf7f1 | [261204-v4f-port-react-bits-logoloop-behaviour-to-th](./quick/261204-v4f-port-react-bits-logoloop-behaviour-to-th/) |
| 261204-wpd | Port React Bits components to vanilla JS site-wide (BlurText, scroll reveal, SpotlightCard, CountUp, SoftAurora hero) | 2026-12-04 | b388bb3 | [261204-wpd-port-react-bits-components-to-vanilla-js](./quick/261204-wpd-port-react-bits-components-to-vanilla-js/) |

## Deferred Items

Items acknowledged and deferred at milestone close, most recent first:

| Category | Item | Status | Deferred At | Milestone |
|----------|------|--------|-------------|-----------|
| *(none)* | | | | |

## Deferred Verification

| Phase | State | Resume |
|-------|-------|--------|
| 2 | verification_deferred_human | /gsd:verify-work 2 |
| 3 | verification_deferred_human | /gsd:verify-work 3 |
| 4 | verification_deferred_human | /gsd:verify-work 4 |
| 5 | verification_deferred_human | /gsd:verify-work 5 |

- Phase 2 is waiting on client data (doc.lk link, practitioner data) and PayHere sandbox credentials.
- Phase 3 is waiting on the client rotating the PayHere secret and on a container image check on a machine with Docker.
- Phase 4 is waiting on the owner reviewing site copy (About "Our Story" timeline, practitioner credentials, blog teasers).
- Phase 5 is waiting on a deployed sandbox run (smoke.js --book, a sandbox payment through to Meet and email, the doc.lk redirect, contact delivery); see docs/LAUNCH.md.
- All are tracked in `docs/CLIENT-ACTIONS.md` and the phase `*-UAT.md` files.

## Session Continuity

Last session: 2026-10-20T08:48:21.978Z
Stopped at: Completed 05-02-PLAN.md
Resume file: None

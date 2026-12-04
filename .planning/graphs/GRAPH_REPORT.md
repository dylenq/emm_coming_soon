# Graph Report - EMM website  (2026-12-05)

## Corpus Check
- 153 files · ~366,948 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 10 file(s) not represented in the graph (top: (none) 4, .css 3, .lock 1)

## Summary
- 1487 nodes · 2371 edges · 141 communities (115 shown, 26 thin omitted)
- Extraction: 76% EXTRACTED · 23% INFERRED · 0% AMBIGUOUS · INFERRED: 555 edges (avg confidence: 0.92)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `f37810ee`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Careers Page
- script.js
- Professionals Page
- createEvent
- Privacy Policy Page
- Partners Ribbon
- package.json
- Corporate Services Page
- Journal Submission Instructions Page
- sync.py
- script.min.js
- vercel.json
- Disallow /_partials/ crawl rule
- favicon.svg - EMM brand mark: white heart on rounded-square tile with pink-to-rose (#ec4899 to #be123c) diagonal gradient
- CLAUDE.md
- v1 Requirements
- server.js
- Every Mind Matters — Website Launch
- practitioners.js
- Architecture
- Phase Details
- Project State
- Optimization Audit & Change Log
- Communities (38 total, 3 thin omitted)
- makeStubs
- Codebase Concerns
- External Integrations
- script.min.js (minified site script)
- sendConfirmation
- server.test.js
- Technology Stack
- Codebase Structure
- verify-reactbits.mjs
- createApp
- Onboarding Summary
- booking.js
- Wellness Products Page
- Q: Which services can actually be booked online, and which have no professional and no booking path?
- check-catalog.test.js
- jobs.test.js
- jobs.js
- mailer.js
- Implementation Decisions
- smoke.test.js
- Launch runbook
- booking-ui.test.js
- ref_node_assert
- checkEnv
- Implementation Decisions
- runSweep
- Previously fixed (iteration 1, warnings)
- api
- Phase 2: Practitioners & Booking Choice - Context
- Tests
- Phase 5: Launch - Context
- staticAllowlist
- Phase 2 Plan 1: Practitioner Rule, Booking Gate and Book-Button Gating Summary
- Phase 2 Plan 2: Online-or-In-Person Choice Step Summary
- Phase 2 Plan 3: Catalog Placeholder State, Missing-Data Report and Practitioner Checklist Summary
- Previously fixed (iteration 1, warnings)
- Phase 4: Content, Cleanup & SEO - Context
- Graph Report - EMM website  (2026-10-18)
- Pattern Assignments
- Per-practitioner checklist
- Info
- Phase 5 Plan 1: Smoke check Summary
- site.test.js
- aurora.js
- Shared Patterns
- Warnings
- Phase 02: Code Review Report (incremental, plan 02-05)
- Phase 5 Plan 2: Launch runbook Summary
- calendar.test.js
- Ravindi Peiris (mindfulness)
- Fixed Issues
- render_page
- Phase 1 Plan 2: Idempotent Calendar and Mail Builders Summary
- Phase 01 Plan 03: Retry-engine proof, admin alerts and conflict handling Summary
- Phase 1: Reliable Payments - Discussion Log
- Phase 1: Reliable Payments Verification Report
- Phase 3 Plan 02: Container hardening Summary
- Phase 3: Secret Exposure Record (SEC-01)
- 03-UAT.md
- Phase 4 Plan 01: SEO generation Summary
- Phase 4 Plan 02: Content cleanup Summary
- Warnings
- 05-UAT.md
- Quick 261023-wkj: Jitsi video links for online sessions
- Info
- container.test.js
- Pattern Assignments
- Phase 2 Plan 4: Real practitioner data Summary
- Shared Patterns
- Phase 2: Practitioners & Booking Choice Verification Report
- Phase 3 Plan 01: Production env gate Summary
- Info
- Implementation Decisions
- 04-UAT.md
- Phase 5: Launch Verification Report
- Phase quick-261204-wpd Plan 01: React Bits ports Summary
- cleanup.test.js
- CasaOS Docker Compose
- load_site_url
- Fixed Issues
- Warnings
- Phase 4: Content, Cleanup & SEO Verification Report
- Quick 261204-v4f: LogoLoop behaviour on partner ribbons Summary
- booking-api/jobs.js and booking-api/testkit.js are created by plan 01-01 (a dependency of this plan); each task lists them under read_first.
- 02-01-PLAN.md
- Phase 2: Practitioners & Booking Choice - Discussion Log
- Quick 261123-0ce: Site-wide UI/UX refresh from inspo references
- Quick 261123-0ce: Site-wide UI/UX refresh from inspo references
- Quick 261123-m0n: Monochrome redesign (taste skill + inspo)
- Existing Code Insights
- 04-02-PLAN.md
- 05-01-PLAN.md
- 05-02-PLAN.md
- Quick 261125-mot: 10 motion rules + lighter dark mode
- catalog.test.js
- 01-02-PLAN.md
- 02-04-PLAN.md
- 261023-wkj-PLAN.md
- Quick 261125-ctr: Contrast pass
- Quick 261125-jnk: Animation smoothness pass
- 261204-v4f-PLAN.md
- 261204-wpd-PLAN.md
- 01-REVIEW-DISPOSITION.md
- COVERAGE.md
- 02-REVIEW-DISPOSITION.md
- 03-REVIEW-DISPOSITION.md
- 04-REVIEW-DISPOSITION.md
- 05-REVIEW-DISPOSITION.md
- 261123-m0n-SUMMARY.md
- 261125-ctr-SUMMARY.md
- 261125-jnk-SUMMARY.md
- 261125-mhf-PLAN.md
- 261125-mhf-SUMMARY.md
- 261125-mot-SUMMARY.md
- 261125-pzt-PLAN.md
- 261125-pzt-SUMMARY.md
- deferred-items.md

## God Nodes (most connected - your core abstractions)
1. `createApp()` - 60 edges
2. `Communities (38 total, 3 thin omitted)` - 36 edges
3. `checkEnv()` - 24 edges
4. `isOnlineBookable()` - 23 edges
5. `createEvent()` - 22 edges
6. `makeStubs()` - 22 edges
7. `Professionals Page` - 22 edges
8. `openSlots()` - 21 edges
9. `runSweep()` - 20 edges
10. `openDb()` - 19 edges

## Surprising Connections (you probably didn't know these)
- `Files Created/Modified` --references--> `slowSlots()`  [INFERRED]
  .planning/phases/02-practitioners-booking-choice/02-02-SUMMARY.md → booking-api/booking-ui.test.js
- `Open: Known Bugs / Edge Cases` --references--> `createEvent()`  [INFERRED]
  .planning/codebase/CONCERNS.md → booking-api/calendar.js
- `What changed` --references--> `createEvent()`  [INFERRED]
  .planning/quick/261023-wkj-jitsi-video-links-for-online-sessions/261023-wkj-SUMMARY.md → booking-api/calendar.js
- `System Overview` --references--> `checkEnv()`  [INFERRED]
  .planning/codebase/ARCHITECTURE.md → booking-api/config.js
- `Claude's Discretion` --references--> `checkEnv()`  [INFERRED]
  .planning/phases/03-secrets-container-hardening/03-CONTEXT.md → booking-api/config.js

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Corporate Wellness Offering** — corporates_eap, corporates_wellness_at_work, corporates_lead_with_purpose, corporates_eera, corporates_cera [EXTRACTED 1.00]
- **Draft legal policies** — privacy_page, terms_page, privacy_draft_notice, terms_draft_notice [EXTRACTED 1.00]
- **Buddhist/mindfulness-based offering** — professionals_nimethri_gunasekara, professionals_don_de_silva, professionals_ravindi_peiris, services_buddhist_based_counseling, service_mindfulness_page [INFERRED 0.75]
- **Youth and non-profit organizations** — partner_aiesec, partner_follow_the_light, partner_parenthrive, partner_rotaract [INFERRED 0.75]
- **Hospitals and healthcare providers** — partner_asia_hospitals, partner_ninewells, partner_odoc, partner_park_hospitals, partner_vida [INFERRED 0.80]
- **Online Booking & PayHere Payment Flow** — js_booking_openbookingmodal, payhere_gateway, booking_api_server_api_payhere_notify, booking_confirmed_page, js_booking_status, booking_cancelled_page [INFERRED 0.80]
- **Online booking & PayHere payment flow** — professionals_booking_modal, js_booking_openbookingmodal, payhere, terms_10min_slot_hold, booking_api_server_api_bookings [INFERRED 0.80]
- **Universities and higher-education institutes** — partner_apiit, partner_nibm, partner_sliit, partner_uni_colombo, partner_uni_kelaniya [INFERRED 0.80]
- **Contact Form Submission Flow** — contact_form, contact_honeypot, js_script_handlecontactformsubmit, booking_api_server_api_contact, contact_rate_limit [INFERRED 0.85]
- **Professionals page team headshot visual set** — images_team_dianka_photo, images_team_don_photo, images_team_kavinda_photo, images_team_nimethri_photo, images_team_ravindi_photo [INFERRED 0.85]

## Communities (141 total, 26 thin omitted)

### Community 0 - "Careers Page"
Cohesion: 0.40
Nodes (5): Send Your CV (mailto Career Enquiry), Careers Page, Roles Welcomed (Psychiatrists, Counsellors, Coaches, Reiki, Fitness, Corporate Facilitators), Why Work With Us, Contact Phone & Email

### Community 1 - "script.js"
Cohesion: 0.10
Nodes (36): clearFieldError(), closeMobileMenu(), closeModal(), handleAnchorScrolling(), handleContactFormSubmit(), handleKeyboardEvents(), handleModalClick(), handleNavbarScroll() (+28 more)

### Community 2 - "Professionals Page"
Cohesion: 0.10
Nodes (33): Catalog entry: dianaka, Catalog entry: don, Catalog entry: kavinda, Catalog entry: nimethri, GET /api/catalog, How to Book a Session, Dianka_photo.jpg - studio fitness portrait (plain white backdrop, athletic wear); appears cropped from a web page screenshot with a carousel arrow overlay at right edge, Don_photo.jpg - informal close-up headshot in a home office / study setting with bookshelves and wall decor behind (+25 more)

### Community 3 - "createEvent"
Cohesion: 0.19
Nodes (17): apiReason(), client(), createEvent(), freeBusy(), httpStatus(), isConferenceRejection(), isPendingMeet(), isTransient() (+9 more)

### Community 4 - "Privacy Policy Page"
Cohesion: 0.13
Nodes (19): Late-Payment Double-Booking Fix (conflict status), POST /api/payhere/notify, GET /api/slots, PayHere payment gateway, Booking request data stored on server, Parental consent for minors, Right to access/correct/delete data, Draft legal notice (not lawyer-reviewed) (+11 more)

### Community 5 - "Partners Ribbon"
Cohesion: 0.11
Nodes (31): Partners Ribbon, AIESEC, Aitken Spence, Asia Pacific Institute of Information Technology (APIIT), Asia Hospitals, Ceylon Business Appliances (Pvt) Ltd, Centrum Marine, CIPM Sri Lanka (+23 more)

### Community 6 - "package.json"
Cohesion: 0.12
Nodes (15): dependencies, cors, express, googleapis, nodemailer, name, private, scripts (+7 more)

### Community 7 - "Corporate Services Page"
Cohesion: 0.23
Nodes (14): Payment Cancelled Page, Payment Cancelled / Hold Released, CERA, Employee Assistance Program (EAP), EERA - Employee Emotional Risk Assessment, Lead with Purpose Leadership Coaching, Corporate Services Page, Wellness at Work: Corporate Yoga & Mindfulness (+6 more)

### Community 8 - "Journal Submission Instructions Page"
Cohesion: 0.22
Nodes (13): Buddhist Based Counseling, Author Guidelines, Psychology, Mindfulness & Buddhist Contemplative Studies scope, Journal Submission Instructions Page, Journal of Mental Health and Wellbeing, Key Dates (deadline 20 Dec 2025, publication 20 Mar 2026), Journal of Mental Health and Wellbeing, Journal Page (+5 more)

### Community 9 - "sync.py"
Cohesion: 0.18
Nodes (14): html, json, os, ensure_robots(), main(), page_url(), Returns new source, or None if the description meta anchor is missing., Sync the canonical nav and footer (from _partials/) into every *.html page in… (+6 more)

### Community 10 - "script.min.js"
Cohesion: 0.10
Nodes (36): clearFieldError(), closeMobileMenu(), closeModal(), handleAnchorScrolling(), handleContactFormSubmit(), handleKeyboardEvents(), handleModalClick(), handleNavbarScroll() (+28 more)

### Community 14 - "CLAUDE.md"
Cohesion: 0.09
Nodes (21): Architecture, Code Style, Comments, Configuration, Constraints, Contact form flow, Conventions, Data Flow (+13 more)

### Community 15 - "v1 Requirements"
Cohesion: 0.12
Nodes (15): Abuse Protection, Booking Choice, Content & Cleanup, Launch, Out of Scope, Payment Reliability, Practitioner Data, Requirements: Every Mind Matters — Website Launch (+7 more)

### Community 16 - "server.js"
Cohesion: 0.06
Nodes (55): EMAIL_RE, LIMITS, rateLimiter(), validateContact(), checkoutHash(), checkoutUrl(), fmtAmount(), md5() (+47 more)

### Community 17 - "Every Mind Matters — Website Launch"
Cohesion: 0.15
Nodes (12): Active, Business Context, Constraints, Context, Core Value, Every Mind Matters — Website Launch, Evolution, Key Decisions (+4 more)

### Community 18 - "practitioners.js"
Cohesion: 0.17
Nodes (30): makePage(), openChoice(), startServer(), catalogReport(), catalogWarnings(), CHECKS, inPersonUrl(), isOnlineBookable() (+22 more)

### Community 19 - "Architecture"
Cohesion: 0.20
Nodes (9): Architectural Constraints, Architectural Constraints, Architecture, Cross-Cutting Concerns, Entry Points, Error Handling, Key Abstractions, System Overview (+1 more)

### Community 20 - "Phase Details"
Cohesion: 0.18
Nodes (10): Overview, Phase 1: Reliable Payments, Phase 2: Practitioners & Booking Choice, Phase 3: Secrets & Container Hardening, Phase 4: Content, Cleanup & SEO, Phase 5: Launch, Phase Details, Phases (+2 more)

### Community 21 - "Project State"
Cohesion: 0.15
Nodes (12): Accumulated Context, Blockers/Concerns, Current Position, Decisions, Deferred Items, Deferred Verification, Pending Todos, Performance Metrics (+4 more)

### Community 22 - "Optimization Audit & Change Log"
Cohesion: 0.15
Nodes (17): Accessibility Pass (skip link, aria, button hamburger), _backup_pre_optimization Backup, Optimization Audit & Change Log, Open: Placeholder Catalog Data / Calendar IDs, Open: Production Domain for SEO (og:url, sitemap), Contact Form Sends via Booking API (Round 5), Secrets Removed from booking-api .env.example, POST /api/contact (+9 more)

### Community 23 - "Communities (38 total, 3 thin omitted)"
Cohesion: 0.06
Nodes (36): Communities (38 total, 3 thin omitted), Community 0 - "Canonical Footer Partial", Community 10 - "script.min.js", Community 14 - "CLAUDE.md", Community 15 - "v1 Requirements", Community 16 - "slots.test.js", Community 17 - "Every Mind Matters — Website Launch", Community 18 - "validateContact" (+28 more)

### Community 24 - "makeStubs"
Cohesion: 0.11
Nodes (20): addBooking(), makeStubs(), nextWeekday(), Common Patterns, Coverage, Fixtures and Factories, Guidance for New Tests, Mocking (+12 more)

### Community 25 - "Codebase Concerns"
Cohesion: 0.22
Nodes (8): Codebase Concerns, Missing Critical Features, Open: Client / Content Items (launch blockers), Open: Fragile Areas, Open: Known Bugs / Edge Cases, Performance, Scaling Limits, Test Coverage Gaps

### Community 26 - "External Integrations"
Cohesion: 0.22
Nodes (8): APIs & External Services, Authentication & Identity, CI/CD & Deployment, Data Storage, Environment Configuration, External Integrations, Monitoring & Observability, Webhooks & Callbacks

### Community 27 - "script.min.js (minified site script)"
Cohesion: 0.11
Nodes (26): Our Story Timeline 2009-2024, Core Values (Compassion, Balance, Innovation, Integrity, Community, Growth), Dr. Sarah Johnson (Founder, 2009), Holistic Client-Centered Approach, EMM Mission, About Us Page, EMM Vision, CSS/JS Minification (styles.min.css, script.min.js) (+18 more)

### Community 28 - "sendConfirmation"
Cohesion: 0.27
Nodes (10): sendConfirmation(), sendContact(), status(), Error Handling, Reusable Assets, `booking-api/server.js` (route + composition root, request-response then background hand-off), File Classification, Metadata (+2 more)

### Community 29 - "server.test.js"
Cohesion: 0.09
Nodes (20): book(), bookingCount(), CONFLICT_PAIR, ENV, freePort(), GOOD, iso(), md5() (+12 more)

### Community 30 - "Technology Stack"
Cohesion: 0.29
Nodes (6): Frameworks, Key Dependencies, Languages, Platform Requirements, Runtime, Technology Stack

### Community 31 - "Codebase Structure"
Cohesion: 0.25
Nodes (7): Codebase Structure, Directory Layout, Directory Purposes, Key File Locations, Naming Conventions, Special Directories, Where to Add New Code

### Community 32 - "verify-reactbits.mjs"
Cohesion: 0.09
Nodes (18): { chromium }, require, root, server, { chromium }, here, LAUNCH, PAGES (+10 more)

### Community 33 - "createApp"
Cohesion: 0.11
Nodes (21): createApp(), jobs(), Pattern Overview, Open: Tech Debt, Resolved Since The Last Audit, Accomplishments, Auto-fixed Issues, Deviations from Plan (+13 more)

### Community 34 - "Onboarding Summary"
Cohesion: 0.33
Nodes (5): Codebase Context, Docs Context, Onboarding Summary, Project State, Recommended Next Step

### Community 35 - "booking.js"
Cohesion: 0.17
Nodes (19): isShown(), serving(), bindBookButtons(), chooseInPerson(), chooseOnline(), closeBookingModal(), currentType(), gateBookButtons() (+11 more)

### Community 36 - "Wellness Products Page"
Cohesion: 0.40
Nodes (5): Guided Journals, Mindfulness & Meditation Aids, Wellness Products Page, Self-Help & Psychology Books, Sleep & Relaxation Aids

### Community 37 - "Q: Which services can actually be booked online, and which have no professional and no booking path?"
Cohesion: 0.50
Nodes (3): Answer, Q: Which services can actually be booked online, and which have no professional and no booking path?, Source Nodes

### Community 38 - "check-catalog.test.js"
Cohesion: 0.15
Nodes (16): checklist(), count(), FIELD_HELP, inPersonText(), renderMarkdown(), renderText(), sharedGroups(), bullets() (+8 more)

### Community 39 - "jobs.test.js"
Cohesion: 0.11
Nodes (9): openDb(), MAX_ATTEMPTS, BOOKING, queue(), setup(), T0, start(), `booking-api/db.js` (model / schema, CRUD) (+1 more)

### Community 40 - "jobs.js"
Cohesion: 0.22
Nodes (16): alertIfIncomplete(), createHandlers(), DELAYS_MS, errorMessage(), finish(), settle(), jitsiLink(), videoProvider() (+8 more)

### Community 41 - "mailer.js"
Cohesion: 0.23
Nodes (17): adminAlertMail(), confirmationMail(), conflictMail(), fmtWhen(), MISSING_TEXT, sendAdminAlert(), sendConflict(), SMTP_TIMEOUTS (+9 more)

### Community 42 - "Implementation Decisions"
Cohesion: 0.11
Nodes (18): Added during planning (2026-10-18, from plan-checker review), Admin alerts, Canonical References, Claude's Discretion, Client experience while retrying, Codebase, Conflict handling, Deferred Ideas (+10 more)

### Community 43 - "smoke.test.js"
Cohesion: 0.14
Nodes (11): BLOCKED_PATHS, CHECKOUT_FIELDS, main(), parseArgs(), runSmoke(), PAY_ENV, SITE, SMOKE (+3 more)

### Community 44 - "Launch runbook"
Cohesion: 0.11
Nodes (16): Client, Client actions, Operator / developer actions, Practitioner: running an online session, 10. PayHere sandbox to live, 11. Rollback, 1. Prerequisites, 2. Domain (+8 more)

### Community 45 - "booking-ui.test.js"
Cohesion: 0.16
Nodes (11): BOOKING_JS, ENV, LOOKED_UP_IDS, ONLINE_ENTRY, PAGE_HTML, slowSlots(), ok, session (+3 more)

### Community 46 - "ref_node_assert"
Cohesion: 0.18
Nodes (10): REQUIRED_ENV, check(), FILE(), PROD, ok, doc, SECTIONS, ref_node_assert (+2 more)

### Community 47 - "checkEnv"
Cohesion: 0.16
Nodes (13): checkEnv(), Artifacts this phase produces (plan 01), STRIDE Threat Register, Trust Boundaries, Anti-Patterns, Gaps Summary, Goal Achievement, Human Verification Required (+5 more)

### Community 48 - "Implementation Decisions"
Cohesion: 0.13
Nodes (14): Claude's Discretion, Deferred Ideas, Established Patterns, Existing Code Insights, Folded in, Implementation Decisions, Integration Points, Phase 3: Secrets & Container Hardening - Context (+6 more)

### Community 49 - "runSweep"
Cohesion: 0.33
Nodes (13): enqueue(), enqueuePostPayment(), retryDelay(), runSweep(), startSweep(), Error Handling, Artifacts this phase produces, Flagged assumptions (unresolved edge-probe rows) (+5 more)

### Community 50 - "Previously fixed (iteration 1, warnings)"
Cohesion: 0.15
Nodes (12): Fixed issues (iteration 1), IN-03: Tests do not cover the directory-key case or the NODE_ENV override, Notes, Phase 3: Code Review Fix Report (iteration 2, Info findings), Previously fixed (iteration 1, warnings), Skipped Issues, Skipped Issues, WR-01: Readability check passes for a directory (+4 more)

### Community 51 - "api"
Cohesion: 0.20
Nodes (11): Error Handling, api(), loadCatalog(), loadSlots(), Cross-phase carry-forward (for the Phase 3-5 planners), File Classification, `js/booking.js` (browser component) - modify, Metadata (+3 more)

### Community 52 - "Phase 2: Practitioners & Booking Choice - Context"
Cohesion: 0.17
Nodes (11): Canonical References, Choice step UX, Claude's Discretion, Codebase maps, Deferred Ideas, Implementation Decisions, Phase 2: Practitioners & Booking Choice - Context, Phase Boundary (+3 more)

### Community 53 - "Tests"
Cohesion: 0.17
Nodes (11): 1. Modal layout on desktop and phone widths, 2. Keyboard use of the choice cards (Tab, focus ring, Enter, Space), 3. Choose Online, continue, then Back, 4. Choose In person, 5. Practitioner with a single option (nimethri: online only), 6. Legacy close paths (x, backdrop, Escape) then reopen, 7. Review warnings WR-01, WR-02, WR-03, Current Test (+3 more)

### Community 54 - "Phase 5: Launch - Context"
Cohesion: 0.17
Nodes (11): Claude's Discretion, Deferred Ideas, Established Patterns, Existing Code Insights, Implementation Decisions, Integration Points, Launch checklist (LAUNCH-01), Phase 5: Launch - Context (+3 more)

### Community 55 - "staticAllowlist"
Cohesion: 0.18
Nodes (11): staticAllowlist(), Anti-Patterns, Editing nav/footer or SEO head tags in individual pages, Editing only the source JS/CSS, Layers, Serving the repo root without the allowlist, Configuration, Fixed Issues (+3 more)

### Community 56 - "Phase 2 Plan 1: Practitioner Rule, Booking Gate and Book-Button Gating Summary"
Cohesion: 0.18
Nodes (10): MONDAY, Accomplishments, Decisions Made, Deviations from Plan, Issues Encountered, Performance, Phase 2 Plan 1: Practitioner Rule, Booking Gate and Book-Button Gating Summary, Self-Check: PASSED (+2 more)

### Community 57 - "Phase 2 Plan 2: Online-or-In-Person Choice Step Summary"
Cohesion: 0.18
Nodes (10): Accomplishments, Auto-fixed Issues, Deviations from Plan, Issues Encountered, Next Phase Readiness, Performance, Phase 2 Plan 2: Online-or-In-Person Choice Step Summary, Self-Check: PASSED (+2 more)

### Community 58 - "Phase 2 Plan 3: Catalog Placeholder State, Missing-Data Report and Practitioner Checklist Summary"
Cohesion: 0.18
Nodes (10): Accomplishments, Decisions Made, Deviations from Plan, Issues Encountered, Next Phase Readiness, Performance, Phase 2 Plan 3: Catalog Placeholder State, Missing-Data Report and Practitioner Checklist Summary, Self-Check: PASSED (+2 more)

### Community 59 - "Previously fixed (iteration 1, warnings)"
Cohesion: 0.18
Nodes (10): Fixed Issues, Fixed issues (iteration 1), IN-01, IN-02, IN-03: LAUNCH.md corrections, IN-04: Test quality gaps, Phase 5: Code Review Fix Report (iteration 2, Info findings), Previously fixed (iteration 1, warnings), Skipped Issues, WR-01: `--book` created a pending booking before refusing a live deployment (+2 more)

### Community 60 - "Phase 4: Content, Cleanup & SEO - Context"
Cohesion: 0.20
Nodes (9): render_nav(), Deferred Ideas, Established Patterns, Existing Code Insights, Integration Points, Phase 4: Content, Cleanup & SEO - Context, Phase Boundary, Reusable Assets (+1 more)

### Community 61 - "Graph Report - EMM website  (2026-10-18)"
Cohesion: 0.20
Nodes (9): Ambiguous Edges - Review These, Community Hubs (Navigation), Corpus Check, Graph Freshness, Graph Report - EMM website  (2026-10-18), Hyperedges (group relationships), Import Cycles, Suggested Questions (+1 more)

### Community 62 - "Pattern Assignments"
Cohesion: 0.20
Nodes (10): `booking-api/catalog.json` (config / data) - modify, `booking-api/check-catalog.js` (CLI utility) - new, optional, `booking-api/practitioners.js` (utility, pure transform) - new, `booking-api/practitioners.test.js` (test, unit) - new, `booking-api/server.js` (route, request-response) - modify, `booking-api/server.test.js` (test, HTTP integration) - modify, `css/booking.css` (stylesheet) - modify, Pattern Assignments (+2 more)

### Community 63 - "Per-practitioner checklist"
Cohesion: 0.20
Nodes (9): dianaka - Dianaka Dharmapriya, don - Don de Silva, kavinda - Dr. Kavinda De Silva, nimethri - Nimethri Gunasekara, Per-practitioner checklist, Practitioner data checklist, ravindi - Ravindi Peiris, Status (+1 more)

### Community 64 - "Info"
Cohesion: 0.20
Nodes (9): IN-01: Orphaned CSS left after wizard removal, IN-02: sync.py reads and writes without an explicit encoding, IN-03: ORIGIN_RE is looser than its error message claims, Info, Phase 4: Code Review Report, Summary, Warnings, WR-02: HEAD_TAG_PATTERN deletes any pre-existing `<meta name="robots"...>`, not just noindex (+1 more)

### Community 65 - "Phase 5 Plan 1: Smoke check Summary"
Cohesion: 0.20
Nodes (9): Accomplishments, Deviations from Plan, HUMAN_NEEDED, Known Stubs, Local proof run (read-only, free port, temp DB, DEV_FAKE_CALENDAR=1), Phase 5 Plan 1: Smoke check Summary, Self-Check: PASSED, Task commits (+1 more)

### Community 66 - "site.test.js"
Cohesion: 0.22
Nodes (5): config, NOINDEX, pages, root, siteUrl

### Community 67 - "aurora.js"
Cohesion: 0.42
Nodes (6): canRun(), draw(), frame(), resize(), smoother(), sync()

### Community 68 - "Shared Patterns"
Cohesion: 0.22
Nodes (9): Asia/Colombo date formatting in emails, Code style, Env access, Idempotent state claim via guarded UPDATE + `.changes`, Log failures with context ids and an operator-greppable marker, Shared Patterns, Short synchronous transactions, no `await` inside, Test conventions (+1 more)

### Community 69 - "Warnings"
Cohesion: 0.22
Nodes (8): Phase 1: Code Review Report, Summary, Warnings, WR-02: A 409 recovery can return a cancelled or deleted event as success, WR-03: A Meet link that Google creates asynchronously is never re-fetched, WR-04: The Meet-less fallback hides permanent configuration errors, WR-05: Weak input validation and no throttling on `POST /api/bookings`, WR-06: The status page does not handle `expired` or non-OK responses

### Community 70 - "Phase 02: Code Review Report (incremental, plan 02-05)"
Cohesion: 0.22
Nodes (8): IN-01: Test asserts on the warning only by a substring of the message, Info, Phase 02: Code Review Report (incremental, plan 02-05), Summary, Warnings, WR-01: `/api/payhere/notify` crashes the process when PayHere config is unset, WR-02: Empty or missing secret with a set merchant id lets notify signatures be forged, WR-03: emm-local preview can load real `.env` secrets and live settings

### Community 71 - "Phase 5 Plan 2: Launch runbook Summary"
Cohesion: 0.22
Nodes (8): Accomplishments, Deviations from Plan, HUMAN_NEEDED, Known Stubs, Phase 5 Plan 2: Launch runbook Summary, Self-Check: PASSED, Task commits, Threat Flags

### Community 72 - "calendar.test.js"
Cohesion: 0.25
Nodes (3): args, confRej, pending

### Community 73 - "Ravindi Peiris (mindfulness)"
Cohesion: 0.29
Nodes (8): Catalog entry: ravindi, Kavinda_photo.jpg - formal studio headshot, shirt and tie, plain light-grey/lavender backdrop, Ravindi_photo.jpg - smiling casual-professional headshot against a plain light wall, Colour You, IMMA-certified Mindfulness & Meditation Teacher (100-hour), Dr. Kavinda De Silva (Medical Officer in Psychiatry), Ravindi Peiris (mindfulness), LKR 4,000 per 60-minute session

### Community 74 - "Fixed Issues"
Cohesion: 0.25
Nodes (7): plainOrigin(), Fixed Issues, IN-01: Orphaned CSS left after wizard removal, IN-02 (remainder): encoding, IN-03: ORIGIN_RE looser than its error message, Phase 04: Code Review Fix Report (iteration 2, Info findings), Skipped Issues

### Community 75 - "render_page"
Cohesion: 0.25
Nodes (8): Returns (src, new) where new is the rendered page, or None if a…, render_page(), Path, Fixed issues (iteration 1), Previously fixed (iteration 1, warnings), WR-01: sync.py partial-failure leaves inconsistent tree, WR-02: HEAD_TAG_PATTERN deletes unmanaged robots metas, WR-03: Tests hard-code page counts

### Community 76 - "Phase 1 Plan 2: Idempotent Calendar and Mail Builders Summary"
Cohesion: 0.25
Nodes (7): Accomplishments, Deviations from Plan, Human check outstanding, Known Stubs, Phase 1 Plan 2: Idempotent Calendar and Mail Builders Summary, Self-Check: PASSED, Verification

### Community 77 - "Phase 01 Plan 03: Retry-engine proof, admin alerts and conflict handling Summary"
Cohesion: 0.25
Nodes (7): Deviations from Plan, Issues Encountered, Known Stubs, Next Phase Readiness, Phase 01 Plan 03: Retry-engine proof, admin alerts and conflict handling Summary, Self-Check: PASSED, TDD

### Community 78 - "Phase 1: Reliable Payments - Discussion Log"
Cohesion: 0.25
Nodes (7): Admin alerts, Claude's Discretion, Client while pending, Conflict handling, Deferred Ideas, Phase 1: Reliable Payments - Discussion Log, Retry behaviour

### Community 79 - "Phase 1: Reliable Payments Verification Report"
Cohesion: 0.25
Nodes (7): Anti-Patterns, Behavioral Spot-Checks, Gaps, Human Verification, Phase 1: Reliable Payments Verification Report, Requirements Coverage, Review Warnings Weighed (01-REVIEW.md, 6 warnings; all fixed in 218b73d..267d520, assessment below is the pre-fix view)

### Community 80 - "Phase 3 Plan 02: Container hardening Summary"
Cohesion: 0.25
Nodes (7): Commits, Deviations from Plan, human_needed, Known Stubs, Phase 3 Plan 02: Container hardening Summary, Self-Check: PASSED, Verification

### Community 81 - "Phase 3: Secret Exposure Record (SEC-01)"
Cohesion: 0.25
Nodes (7): Decision, Impact, Phase 3: Secret Exposure Record (SEC-01), Verification status, What to rotate, What was exposed, Where

### Community 82 - "03-UAT.md"
Cohesion: 0.25
Nodes (7): 1. Client rotates the PayHere sandbox secret (SEC-01), 2. Build and inspect the container image (SEC-04), 3. Production start on the host after the one-time prep (SEC-02, SEC-04), Current Test, Gaps, Summary, Tests

### Community 83 - "Phase 4 Plan 01: SEO generation Summary"
Cohesion: 0.25
Nodes (7): Deviations from Plan, Known Stubs, Phase 4 Plan 01: SEO generation Summary, Results, Self-Check: PASSED, Tasks, Threat Flags

### Community 84 - "Phase 4 Plan 02: Content cleanup Summary"
Cohesion: 0.25
Nodes (7): Deviations from Plan, Known Stubs, Phase 4 Plan 02: Content cleanup Summary, Results, Self-Check: PASSED, Tasks, Threat Flags

### Community 85 - "Warnings"
Cohesion: 0.25
Nodes (7): Phase 5: Code Review Report, Summary, Warnings, WR-01: `--book` against a live deployment still creates a real pending booking before it refuses, WR-02: Canonical check is a string prefix match, so a look-alike host passes, WR-03: `--site-url` swallows the next flag or a missing value silently, WR-04: "blocked path" checks pass on any non-200, including 5xx, and the image never contains those paths

### Community 86 - "05-UAT.md"
Cohesion: 0.25
Nodes (7): 1. Deployed sandbox booking through to Meet link and email (LAUNCH-02), 2. In-person redirect and contact form delivery (LAUNCH-02), 3. Follow docs/LAUNCH.md end to end on the real host (LAUNCH-01), Current Test, Gaps, Summary, Tests

### Community 87 - "Quick 261023-wkj: Jitsi video links for online sessions"
Cohesion: 0.25
Nodes (7): Commits, Deviations from Plan, Known Stubs, Quick 261023-wkj: Jitsi video links for online sessions, Self-Check: PASSED, Verification, What changed

### Community 88 - "Info"
Cohesion: 0.29
Nodes (7): ok(), Knowledge Gaps, IN-01: LAUNCH.md gives an incomplete PAYHERE_SANDBOX rule, IN-02: Section 9 and 11 checks say "every line is PASS" but the output ends with a summary line, and `SKIP` lines are printed with the name appended, IN-03: Rollback step leaves a detached HEAD and ignores DB schema migrations, IN-04: Test quality gaps, Info

### Community 89 - "container.test.js"
Cohesion: 0.29
Nodes (5): dockerfile, lines, root, ref_node_events, ref_node_os

### Community 90 - "Pattern Assignments"
Cohesion: 0.29
Nodes (7): `booking-api/db.test.js` (new, conditional) and `booking-api/mailer.test.js` (new, optional), `booking-api/.env.example` (config, comment only), `booking-api/jobs.js` (new; service, batch / timer-driven sweep), `booking-api/jobs.test.js` (new; test), `booking-api/server.test.js` (new; test, HTTP integration), `js/booking-status.js` (browser component, polling request-response), Pattern Assignments

### Community 91 - "Phase 2 Plan 4: Real practitioner data Summary"
Cohesion: 0.29
Nodes (6): Deviations from Plan, Known Stubs, Phase 2 Plan 4: Real practitioner data Summary, Self-Check: PASSED, Verification, What changed

### Community 92 - "Shared Patterns"
Cohesion: 0.29
Nodes (7): Accessibility, Code style, Data hygiene, Rendering catalog strings, Server error responses, Shared Patterns, Test conventions

### Community 93 - "Phase 2: Practitioners & Booking Choice Verification Report"
Cohesion: 0.29
Nodes (6): Anti-Patterns, Gap Closure Check (G-02-3, plan 02-05), Phase 2: Practitioners & Booking Choice Verification Report, Privacy, Requirements Coverage, Warnings

### Community 94 - "Phase 3 Plan 01: Production env gate Summary"
Cohesion: 0.29
Nodes (6): Commits, Deviations from Plan, Known Stubs, Notes for later plans, Phase 3 Plan 01: Production env gate Summary, Self-Check: PASSED

### Community 95 - "Info"
Cohesion: 0.29
Nodes (6): IN-01: Doubled image layer from `chown -R /app` after `npm ci`, IN-02: `emm-local` dev preview serves the whole repo root (`STATIC_DIR=..`), IN-03: Tests do not cover the directory-key case or the NODE_ENV override, Info, Phase 3: Code Review Report, Summary

### Community 96 - "Implementation Decisions"
Cohesion: 0.29
Nodes (7): Claude's Discretion, Domain configuration (SEO-01..03), Implementation Decisions, Legacy wizard (SITE-02), Placeholders (SITE-01), SEO generation, Verification

### Community 97 - "04-UAT.md"
Cohesion: 0.29
Nodes (6): 1. Owner confirms or replaces the About "Our Story" timeline, 2. Owner reviews the remaining site copy, Current Test, Gaps, Summary, Tests

### Community 98 - "Phase 5: Launch Verification Report"
Cohesion: 0.29
Nodes (6): Behavioral checks, Gaps, Observable truths, Open items carried in docs, Phase 5: Launch Verification Report, Requirements coverage

### Community 99 - "Phase quick-261204-wpd Plan 01: React Bits ports Summary"
Cohesion: 0.29
Nodes (6): Commits, Deviations from Plan, Known Stubs, Phase quick-261204-wpd Plan 01: React Bits ports Summary, Self-Check: PASSED, Verification

### Community 100 - "cleanup.test.js"
Cohesion: 0.40
Nodes (5): pages, path(), read(), WIZARD, ref_node_child_process

### Community 101 - "CasaOS Docker Compose"
Cohesion: 0.53
Nodes (6): CasaOS Dashboard, booking-api Container (profile booking, port 8092), booking-data Volume, emm-website Static Site Container (port 8091), CasaOS Docker Compose, Google Service Account Key (google-sa.json)

### Community 102 - "load_site_url"
Cohesion: 0.33
Nodes (5): load_site_url(), SITE_URL env wins over site.config.json. Exits 2 on an invalid origin., Artifacts this phase produces, STRIDE Threat Register, Trust Boundaries

### Community 103 - "Fixed Issues"
Cohesion: 0.33
Nodes (5): Fixed Issues, Phase 02: Code Review Fix Report, WR-01: `/api/payhere/notify` crashes the process when PayHere config is unset, WR-02: Empty or missing secret with a set merchant id lets notify signatures be forged, WR-03: emm-local preview can load real `.env` secrets and live settings

### Community 104 - "Warnings"
Cohesion: 0.33
Nodes (6): Warnings, WR-01: Readability check passes for a directory (missing bind-mount source), WR-02: Production enforcement can be switched off by the operator's env file, WR-03: DB_PATH is not set by the image or required in production, so bookings can land on the ephemeral layer, WR-04: `COPY booking-api/ ./` ships tests, test kit, `.env.example` and any untracked `.env.*` / key files, WR-05: Production allows PayHere merchant variables to be empty, and the notify path does not guard it

### Community 105 - "Phase 4: Content, Cleanup & SEO Verification Report"
Cohesion: 0.33
Nodes (5): Automated Checks, Notes, Phase 4: Content, Cleanup & SEO Verification Report, Requirements, Success Criteria

### Community 106 - "Quick 261204-v4f: LogoLoop behaviour on partner ribbons Summary"
Cohesion: 0.33
Nodes (5): Commits, Deviations, Known Stubs, Quick 261204-v4f: LogoLoop behaviour on partner ribbons Summary, Verification

### Community 107 - "booking-api/jobs.js and booking-api/testkit.js are created by plan 01-01 (a dependency of this plan); each task lists them under read_first."
Cohesion: 0.40
Nodes (4): booking-api/jobs.js and booking-api/testkit.js are created by plan 01-01 (a dependency of this plan); each task lists them under read_first., Flagged assumptions (unresolved edge-probe rows), STRIDE Threat Register, Trust Boundaries

### Community 108 - "02-01-PLAN.md"
Cohesion: 0.40
Nodes (4): Edge coverage disposition (spec-less probe fallback; 16 rows), Planner decisions (CONTEXT "Claude's Discretion" and PATTERNS "Open decisions"), STRIDE Threat Register, Trust Boundaries

### Community 109 - "Phase 2: Practitioners & Booking Choice - Discussion Log"
Cohesion: 0.40
Nodes (4): Choice step UX, Claude's Discretion, Deferred Ideas, Phase 2: Practitioners & Booking Choice - Discussion Log

### Community 110 - "Quick 261123-0ce: Site-wide UI/UX refresh from inspo references"
Cohesion: 0.40
Nodes (4): Quick 261123-0ce: Site-wide UI/UX refresh from inspo references, Task 1: CSS refresh layer, Task 2: JS motion + nav behaviour, Task 3: Fonts + hero accent

### Community 111 - "Quick 261123-0ce: Site-wide UI/UX refresh from inspo references"
Cohesion: 0.40
Nodes (4): Changed, Notes, Quick 261123-0ce: Site-wide UI/UX refresh from inspo references, Verified

### Community 112 - "Quick 261123-m0n: Monochrome redesign (taste skill + inspo)"
Cohesion: 0.40
Nodes (4): Quick 261123-m0n: Monochrome redesign (taste skill + inspo), Task 1: Monochrome CSS layer, Task 2: Motion per taste, Task 3: Heads

### Community 113 - "Existing Code Insights"
Cohesion: 0.50
Nodes (4): Established Patterns, Existing Code Insights, Integration Points, Reusable Assets

### Community 114 - "04-02-PLAN.md"
Cohesion: 0.50
Nodes (3): Artifacts this phase produces, STRIDE Threat Register, Trust Boundaries

### Community 115 - "05-01-PLAN.md"
Cohesion: 0.50
Nodes (3): Artifacts this phase produces, STRIDE Threat Register, Trust Boundaries

### Community 116 - "05-02-PLAN.md"
Cohesion: 0.50
Nodes (3): Artifacts this phase produces, STRIDE Threat Register, Trust Boundaries

### Community 117 - "Quick 261125-mot: 10 motion rules + lighter dark mode"
Cohesion: 0.50
Nodes (3): Quick 261125-mot: 10 motion rules + lighter dark mode, Task 1: Motion layer, Task 2: Lighter dark mode

## Ambiguous Edges - Review These
- `Professionals Page` → `Psychological Screenings & Assessments Service Page`  [AMBIGUOUS]
  service-assessments.html · relation: conceptually_related_to
- `Professionals Page` → `Energy Healing Service Page`  [AMBIGUOUS]
  service-energy-healing.html · relation: conceptually_related_to
- `Professionals Page` → `Financial Wellbeing Service Page`  [AMBIGUOUS]
  service-financial.html · relation: conceptually_related_to
- `Professionals Page` → `Life Coaching & NLP Service Page`  [AMBIGUOUS]
  service-life-coaching.html · relation: conceptually_related_to
- `Professionals Page` → `Social Wellbeing Service Page`  [AMBIGUOUS]
  service-social.html · relation: conceptually_related_to
- `Professionals Page` → `Yoga & Pilates Service Page`  [AMBIGUOUS]
  service-yoga.html · relation: conceptually_related_to
- `Dianka_photo.jpg - studio fitness portrait (plain white backdrop, athletic wear); appears cropped from a web page screenshot with a carousel arrow overlay at right edge` → `Dianaka Dharmapriya (fitness)`  [AMBIGUOUS]
  images/team/Dianka_photo.jpg · relation: references
- `Dr. Sarah Johnson (Founder, 2009)` → `About Us Page`  [AMBIGUOUS]
  about.html · relation: conceptually_related_to
- `CERA` → `EERA - Employee Emotional Risk Assessment`  [AMBIGUOUS]
  corporates.html · relation: conceptually_related_to
- `Government of Sri Lanka (state crest)` → `Government`  [AMBIGUOUS]
  images/partners/govt-sri-lanka.png · relation: conceptually_related_to

## Knowledge Gaps
- **650 isolated node(s):** `require`, `{ chromium }`, `root`, `server`, `require` (+645 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 794 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **26 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **What is the exact relationship between `Professionals Page` and `Psychological Screenings & Assessments Service Page`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._
- **What is the exact relationship between `Professionals Page` and `Energy Healing Service Page`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._
- **What is the exact relationship between `Professionals Page` and `Financial Wellbeing Service Page`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._
- **What is the exact relationship between `Professionals Page` and `Life Coaching & NLP Service Page`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._
- **What is the exact relationship between `Professionals Page` and `Social Wellbeing Service Page`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._
- **What is the exact relationship between `Professionals Page` and `Yoga & Pilates Service Page`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._
- **What is the exact relationship between `Dianka_photo.jpg - studio fitness portrait (plain white backdrop, athletic wear); appears cropped from a web page screenshot with a carousel arrow overlay at right edge` and `Dianaka Dharmapriya (fitness)`?**
  _Edge tagged AMBIGUOUS (relation: references) - confidence is low._
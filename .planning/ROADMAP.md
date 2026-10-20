# Roadmap: Every Mind Matters — Website Launch

## Overview

The site already books and pays for online sessions in sandbox. This milestone makes that flow trustworthy (tests, retries, admin alerts), puts real practitioner data and the online/in-person choice in front of clients, hardens secrets and the container, replaces placeholder content and adds SEO, then closes with a launch checklist and an end-to-end smoke test against the deployed container.

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

- [x] **Phase 1: Reliable Payments** - Importable server, payment tests, post-payment retries and admin alerts (completed 2026-10-18)
- [ ] **Phase 2: Practitioners & Booking Choice** - Real practitioner data gating an online/in-person first step
- [ ] **Phase 3: Secrets & Container Hardening** - Rotated secret, fail-fast env, safe prod flags, non-root allowlisted container
- [ ] **Phase 4: Content, Cleanup & SEO** - Drafted copy, dead wizard code removed, sitemap/canonical/robots
- [ ] **Phase 5: Launch** - Launch checklist and sandbox smoke test on the deployed container

## Phase Details

### Phase 1: Reliable Payments

**Goal**: A client who pays for an online session reliably ends up with a calendar event and confirmation email, and the owner is told when that cannot happen
**Mode:** mvp
**Depends on**: Nothing (first phase)
**Requirements**: TEST-01, TEST-02, PAY-01, PAY-02, PAY-03
**Success Criteria** (what must be TRUE):
  1. Automated tests import `server.js` without it listening and pass for PayHere notify: valid payment, bad signature, wrong amount, expired hold / conflict
  2. When the calendar event or confirmation email fails after payment, the system retries until it succeeds or a retry limit is hit, and the client ends up with the event and email once the failure clears
  3. The admin receives an email when a paid booking still has no event or email after retries are exhausted
  4. The admin receives an email when a paid booking lands in `conflict`

**Plans**: 3/3 plans complete

Plans:
**Wave 1**
- [x] 01-01-PLAN.md — Tracer: importable `createApp`, persisted jobs table and sweep, signed notify to paid booking to event and confirmation, plus the PayHere notify test matrix
- [x] 01-02-PLAN.md — Idempotent Google Calendar event call, confirmation / conflict / admin-alert emails that fail loudly, confirmation-page copy and env comments

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 01-03-PLAN.md — Retry-engine proof (schedule, boundaries, concurrency, durability), admin alerts for exhausted work and conflicts, HTTP-level conflict and outage tests

### Phase 2: Practitioners & Booking Choice

**Goal**: Clients choose online or in-person as the first booking step and only see options that are actually available for each practitioner, backed by real catalog data
**Mode:** mvp
**Depends on**: Phase 1
**Requirements**: DATA-01, DATA-02, DATA-03, BOOK-01, BOOK-02, BOOK-03, BOOK-04, BOOK-05, TEST-03
**Success Criteria** (what must be TRUE):
  1. Clicking "Book" opens the modal on an "Online or in-person?" step; choosing online continues into the existing session, date, slot and PayHere flow
  2. Choosing in-person sends the client to that practitioner's doc.lk page, and the in-person option is absent for practitioners with no doc.lk URL
  3. Practitioners with incomplete or placeholder data keep their profile but show no online option; if neither option is available the Book button is hidden
  4. The catalog holds real name, hours, session types, LKR prices, calendar ID and optional doc.lk URL for each practitioner whose data is available, and a checklist shows what is still missing per practitioner
  5. Automated tests cover booking creation and slot queries, including online-bookable gating

**Plans**: 5/5 plans executed
**UI hint**: yes

Plans:
- [x] 02-05-PLAN.md

**Wave 1**
- [x] 02-01-PLAN.md — Tracer: the server decides what each practitioner offers (real-data rule, 403 gate on slots and bookings, catalog flags, Book button hidden when neither option exists) plus the TEST-03 slot, booking and gate tests

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 02-02-PLAN.md — "Online or in-person?" choice step in the booking modal: Online continues into the existing flow, In person opens doc.lk, Back, single-option states
- [x] 02-03-PLAN.md — Honest placeholder flags in catalog.json, real-catalog guard tests, the check-catalog command and the generated per-practitioner data checklist

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 02-04-PLAN.md — Checkpoint: the owner supplies the real practitioner data that exists; apply it exactly and regenerate the checklist

### Phase 3: Secrets & Container Hardening

**Goal**: The deployed service cannot start in an unsafe configuration and exposes only what it should
**Mode:** mvp
**Depends on**: Phase 2
**Requirements**: SEC-01, SEC-02, SEC-03, SEC-04
**Success Criteria** (what must be TRUE):
  1. The leaked PayHere sandbox secret is rotated, the old value no longer works, and the git-history exposure is documented
  2. Starting the server with any required env var missing fails immediately with a clear message naming the variable
  3. Starting the server with `DEV_FAKE_CALENDAR` enabled in production mode is refused
  4. The built container runs as a non-root user and contains only site and API files (no `.git`, `.planning`, `.claude` or other dev files are reachable over HTTP)

**Plans**: TBD
- [x] 03-01-PLAN.md
- [x] 03-02-PLAN.md

### Phase 4: Content, Cleanup & SEO

**Goal**: Every public page has real or owner-reviewable content, no dead booking code ships, and search engines get correct URLs for the configurable production domain
**Mode:** mvp
**Depends on**: Phase 3
**Requirements**: SITE-01, SITE-02, SEO-01, SEO-02, SEO-03
**Success Criteria** (what must be TRUE):
  1. About, gallery and other pages show drafted copy for owner review (or the empty image slots are gone) with no "Coming Soon" or TODO placeholders visible
  2. The legacy booking-wizard and its fake-success handler are gone from `js/script.js`, the min files are regenerated, and booking still works from the live pages
  3. `sitemap.xml` lists all public pages using the configured production domain, and `robots.txt` points to it
  4. Every page has a canonical link and `og:url` built from the configured domain

**Plans**: TBD
- [x] 04-01-PLAN.md
- [x] 04-02-PLAN.md

**UI hint**: yes

### Phase 5: Launch

**Goal**: The owner can switch the site to production with a checklist and a passing end-to-end check
**Mode:** mvp
**Depends on**: Phase 4
**Requirements**: LAUNCH-01, LAUNCH-02
**Success Criteria** (what must be TRUE):
  1. A launch checklist covers setting the domain, production env values, PayHere sandbox to live switch-over, and Google Calendar sharing per practitioner
  2. Against the deployed container in sandbox mode, an online booking runs through to a confirmed event with a Meet link and confirmation email
  3. Against the same deployment, the in-person choice redirects to doc.lk and the contact form delivers a message

**Plans**: TBD
- [x] 05-01-PLAN.md
- [ ] 05-02-PLAN.md

## Progress

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Reliable Payments | 3/3 | Complete    | 2026-10-18 |
| 2. Practitioners & Booking Choice | 5/5 | In Progress | - |
| 3. Secrets & Container Hardening | 2/2 | In Progress | - |
| 4. Content, Cleanup & SEO | 2/2 | In Progress | - |
| 5. Launch | 1/2 | In Progress | - |

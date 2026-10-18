# Graph Report - EMM website  (2026-10-18)

## Corpus Check
- 33 files · ~73,794 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: (none) 4, .css 3, .example 1)

## Summary
- 518 nodes · 853 edges · 38 communities (35 shown, 3 thin omitted)
- Extraction: 79% EXTRACTED · 20% INFERRED · 1% AMBIGUOUS · INFERRED: 170 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `dc88bc6d`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Canonical Footer Partial
- script.js
- Professionals Page
- server.js
- Privacy Policy Page
- Partners Ribbon
- package.json
- script.min.js (minified site script)
- Journal Submission Instructions Page
- sync.py
- script.min.js
- vercel.json
- Disallow /_partials/ crawl rule
- favicon.svg - EMM brand mark: white heart on rounded-square tile with pink-to-rose (#ec4899 to #be123c) diagonal gradient
- CLAUDE.md
- v1 Requirements
- slots.test.js
- Every Mind Matters — Website Launch
- validateContact
- Architecture
- Phase Details
- Project State
- Optimization Audit & Change Log
- openSlots
- Testing Patterns
- Codebase Concerns
- External Integrations
- Gallery Page
- sendContact
- Coding Conventions
- Technology Stack
- Codebase Structure
- About Us Page
- Corporate Services Page
- Onboarding Summary
- Cookie Policy Page
- Wellness Products Page
- Q: Which services can actually be booked online, and which have no professional and no booking path?

## God Nodes (most connected - your core abstractions)
1. `Professionals Page` - 22 edges
2. `Services Overview Page` - 19 edges
3. `openSlots()` - 17 edges
4. `script.min.js (minified site script)` - 13 edges
5. `validateContact()` - 12 edges
6. `Architecture` - 12 edges
7. `Optimization Audit & Change Log` - 12 edges
8. `Privacy Policy Page` - 12 edges
9. `computeSlots()` - 11 edges
10. `setupEventListeners()` - 11 edges

## Surprising Connections (you probably didn't know these)
- `Fixtures and Factories` --references--> `md5()`  [INFERRED]
  .planning/codebase/TESTING.md → booking-api/payhere.js
- `Site-Wide Conventions` --references--> `fmtAmount()`  [INFERRED]
  .planning/codebase/CONVENTIONS.md → booking-api/payhere.js
- `Performance Bottlenecks` --references--> `openSlots()`  [INFERRED]
  .planning/codebase/CONCERNS.md → booking-api/server.js
- `Primary Request Path: Paid booking` --references--> `createEvent()`  [INFERRED]
  .planning/codebase/ARCHITECTURE.md → booking-api/calendar.js
- `Known Bugs` --references--> `createEvent()`  [INFERRED]
  .planning/codebase/CONCERNS.md → booking-api/calendar.js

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

## Communities (38 total, 3 thin omitted)

### Community 0 - "Canonical Footer Partial"
Cohesion: 0.24
Nodes (12): DRY Nav/Footer Partials System, Send Your CV (mailto Career Enquiry), Careers Page, Roles Welcomed (Psychiatrists, Counsellors, Coaches, Reiki, Fitness, Corporate Facilitators), Why Work With Us, Contact Phone & Email, Contact Form (#contact-form), Contact Honeypot Field (+4 more)

### Community 1 - "script.js"
Cohesion: 0.11
Nodes (39): clearAllFieldErrors(), clearFieldError(), closeMobileMenu(), closeModal(), handleAnchorScrolling(), handleBookingFormSubmit(), handleContactFormSubmit(), handleKeyboardEvents() (+31 more)

### Community 2 - "Professionals Page"
Cohesion: 0.08
Nodes (40): Catalog entry: dianaka, Catalog entry: don, Catalog entry: kavinda, Catalog entry: nimethri, Catalog entry: ravindi, How to Book a Session, Dianka_photo.jpg - studio fitness portrait (plain white backdrop, athletic wear); appears cropped from a web page screenshot with a carousel arrow overlay at right edge, Don_photo.jpg - informal close-up headshot in a home office / study setting with bookshelves and wall decor behind (+32 more)

### Community 3 - "server.js"
Cohesion: 0.23
Nodes (9): client(), createEvent(), freeBusy(), EMAIL_RE, LIMITS, openDb(), db, ref_node_fs (+1 more)

### Community 4 - "Privacy Policy Page"
Cohesion: 0.07
Nodes (38): Late-Payment Double-Booking Fix (conflict status), checkoutUrl(), GET /api/bookings/:id, POST /api/bookings, GET /api/catalog, POST /api/payhere/notify, GET /api/slots, app (+30 more)

### Community 5 - "Partners Ribbon"
Cohesion: 0.11
Nodes (31): Partners Ribbon, AIESEC, Aitken Spence, Asia Pacific Institute of Information Technology (APIIT), Asia Hospitals, Ceylon Business Appliances (Pvt) Ltd, Centrum Marine, CIPM Sri Lanka (+23 more)

### Community 6 - "package.json"
Cohesion: 0.12
Nodes (16): dependencies, cors, express, googleapis, nodemailer, name, private, scripts (+8 more)

### Community 7 - "script.min.js (minified site script)"
Cohesion: 0.20
Nodes (11): CSS/JS Minification (styles.min.css, script.min.js), Latest Blog Posts (Anxiety, Mindfulness, Sleep, Workplace, Relationships, Habits), Blog Page, Payment Cancelled Page, Payment Cancelled / Hold Released, 24-Hour Reschedule/Cancel Guidance, Session Confidentiality, Online Session Payment via PayHere (+3 more)

### Community 8 - "Journal Submission Instructions Page"
Cohesion: 0.22
Nodes (13): Buddhist Based Counseling, Author Guidelines, Psychology, Mindfulness & Buddhist Contemplative Studies scope, Journal Submission Instructions Page, Journal of Mental Health and Wellbeing, Key Dates (deadline 20 Dec 2025, publication 20 Mar 2026), Journal of Mental Health and Wellbeing, Journal Page (+5 more)

### Community 9 - "sync.py"
Cohesion: 0.24
Nodes (9): main(), Sync the canonical nav and footer (from _partials/) into every *.html page in…, Returns 'changed', 'no-op', 'skipped' (no nav/footer found)., render_nav(), sync_file(), Path, pathlib, re (+1 more)

### Community 10 - "script.min.js"
Cohesion: 0.11
Nodes (39): clearAllFieldErrors(), clearFieldError(), closeMobileMenu(), closeModal(), handleAnchorScrolling(), handleBookingFormSubmit(), handleContactFormSubmit(), handleKeyboardEvents() (+31 more)

### Community 14 - "CLAUDE.md"
Cohesion: 0.06
Nodes (32): Anti-Patterns, Architectural Constraints, Architecture, Code Style, Comments, Configuration, Constraints, Conventions (+24 more)

### Community 15 - "v1 Requirements"
Cohesion: 0.12
Nodes (15): Abuse Protection, Booking Choice, Content & Cleanup, Launch, Out of Scope, Payment Reliability, Practitioner Data, Requirements: Every Mind Matters — Website Launch (+7 more)

### Community 16 - "slots.test.js"
Cohesion: 0.23
Nodes (10): ok, checkoutHash(), fmtAmount(), md5(), now, pro, Site-Wide Conventions, ref_node_assert (+2 more)

### Community 17 - "Every Mind Matters — Website Launch"
Cohesion: 0.15
Nodes (12): Active, Business Context, Constraints, Context, Core Value, Every Mind Matters — Website Launch, Evolution, Key Decisions (+4 more)

### Community 18 - "validateContact"
Cohesion: 0.31
Nodes (11): rateLimiter(), validateContact(), verifyNotify(), Component Responsibilities, Naming Patterns, Component Responsibilities, Cross-Cutting Concerns, Security Considerations (+3 more)

### Community 19 - "Architecture"
Cohesion: 0.18
Nodes (10): Anti-Patterns, Architectural Constraints, Architecture, Editing nav/footer in individual pages, Editing only the source JS/CSS, Entry Points, Key Abstractions, Layers (+2 more)

### Community 20 - "Phase Details"
Cohesion: 0.18
Nodes (10): Overview, Phase 1: Reliable Payments, Phase 2: Practitioners & Booking Choice, Phase 3: Secrets & Container Hardening, Phase 4: Content, Cleanup & SEO, Phase 5: Launch, Phase Details, Phases (+2 more)

### Community 21 - "Project State"
Cohesion: 0.18
Nodes (10): Accumulated Context, Blockers/Concerns, Current Position, Decisions, Deferred Items, Pending Todos, Performance Metrics, Project Reference (+2 more)

### Community 22 - "Optimization Audit & Change Log"
Cohesion: 0.24
Nodes (10): Accessibility Pass (skip link, aria, button hamburger), _backup_pre_optimization Backup, Optimization Audit & Change Log, Open: Placeholder Catalog Data / Calendar IDs, Contact Form Sends via Booking API (Round 5), Secrets Removed from booking-api .env.example, POST /api/contact, contactLimit (+2 more)

### Community 23 - "openSlots"
Cohesion: 0.31
Nodes (9): openSlots(), releaseExpired(), computeSlots(), toIso(), weekday(), Contact form flow, Contact form flow, Data Flow (+1 more)

### Community 24 - "Testing Patterns"
Cohesion: 0.20
Nodes (9): Common Patterns, Coverage, Fixtures and Factories, Guidance for New Tests, Test File Organization, Test Framework, Test Structure, Test Types (+1 more)

### Community 25 - "Codebase Concerns"
Cohesion: 0.22
Nodes (8): AUDIT.md Staleness, Codebase Concerns, Dependencies at Risk, Fragile Areas, Performance Bottlenecks, Scaling Limits, Tech Debt, Test Coverage Gaps

### Community 26 - "External Integrations"
Cohesion: 0.22
Nodes (8): APIs & External Services, Authentication & Identity, CI/CD & Deployment, Data Storage, Environment Configuration, External Integrations, Monitoring & Observability, Webhooks & Callbacks

### Community 27 - "Gallery Page"
Cohesion: 0.29
Nodes (8): Open: Placeholder Photos (gallery, about journey), More Photos Coming Soon Placeholder, Gallery Page, Our Team Section, Home Page, Home Services Overview (Individual, Online, Life Coaching, Alternative Therapy), Why Choose Us (Expert, Compassionate, Flexible, Confidential), Partner Organizations (AIESEC, SLIIT, Aitken Spence, oDoc, Univ. of Colombo, ...)

### Community 28 - "sendContact"
Cohesion: 0.43
Nodes (7): sendConfirmation(), sendContact(), transport(), Error Handling, Known Bugs, Missing Critical Features, Error Handling

### Community 29 - "Coding Conventions"
Cohesion: 0.25
Nodes (7): Code Style, Coding Conventions, Comments, Import Organization, Logging, Module Design, Site-Wide Conventions

### Community 30 - "Technology Stack"
Cohesion: 0.25
Nodes (7): Configuration, Frameworks, Key Dependencies, Languages, Platform Requirements, Runtime, Technology Stack

### Community 31 - "Codebase Structure"
Cohesion: 0.25
Nodes (7): Codebase Structure, Directory Layout, Directory Purposes, Key File Locations, Naming Conventions, Special Directories, Where to Add New Code

### Community 32 - "About Us Page"
Cohesion: 0.33
Nodes (7): Our Story Timeline 2009-2024, Core Values (Compassion, Balance, Innovation, Integrity, Community, Growth), Dr. Sarah Johnson (Founder, 2009), Holistic Client-Centered Approach, EMM Mission, About Us Page, EMM Vision

### Community 33 - "Corporate Services Page"
Cohesion: 0.62
Nodes (7): CERA, Employee Assistance Program (EAP), EERA - Employee Emotional Risk Assessment, Lead with Purpose Leadership Coaching, Corporate Services Page, Wellness at Work: Corporate Yoga & Mindfulness, FAQ: Corporate Programs

### Community 34 - "Onboarding Summary"
Cohesion: 0.33
Nodes (5): Codebase Context, Docs Context, Onboarding Summary, Project State, Recommended Next Step

### Community 35 - "Cookie Policy Page"
Cohesion: 0.40
Nodes (5): Open: Production Domain for SEO (og:url, sitemap), Draft Legal Notice (needs counsel review), No Tracking/Analytics Cookies Policy, Cookie Policy Page, Third-Party CDN (cdnjs.cloudflare.com)

### Community 36 - "Wellness Products Page"
Cohesion: 0.40
Nodes (5): Guided Journals, Mindfulness & Meditation Aids, Wellness Products Page, Self-Help & Psychology Books, Sleep & Relaxation Aids

### Community 37 - "Q: Which services can actually be booked online, and which have no professional and no booking path?"
Cohesion: 0.50
Nodes (3): Answer, Q: Which services can actually be booked online, and which have no professional and no booking path?, Source Nodes

## Ambiguous Edges - Review These
- `Dr. Sarah Johnson (Founder, 2009)` → `About Us Page`  [AMBIGUOUS]
  about.html · relation: conceptually_related_to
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
- `Government of Sri Lanka (state crest)` → `Government`  [AMBIGUOUS]
  images/partners/govt-sri-lanka.png · relation: conceptually_related_to
- `CERA` → `EERA - Employee Emotional Risk Assessment`  [AMBIGUOUS]
  corporates.html · relation: conceptually_related_to

## Knowledge Gaps
- **180 isolated node(s):** `LIMITS`, `ok`, `name`, `version`, `private` (+175 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 207 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **3 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **What is the exact relationship between `Dr. Sarah Johnson (Founder, 2009)` and `About Us Page`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._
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
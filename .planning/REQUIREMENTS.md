# Requirements: Every Mind Matters — Website Launch

**Defined:** 2026-10-18
**Core Value:** A client can book and pay for an online session with a real practitioner and reliably receive a confirmed calendar slot with a Meet link — or, for an in-person visit, get sent to the right doc.lk page.

## v1 Requirements

### Booking Choice

- [x] **BOOK-01**: Clicking "Book" opens the modal on a first step asking "Online or in-person?"
- [x] **BOOK-02**: Choosing online continues into the existing session → date → slot → PayHere flow
- [x] **BOOK-03**: Choosing in-person sends the client to that practitioner's doc.lk page
- [x] **BOOK-04**: The in-person option is hidden for practitioners without a doc.lk URL
- [x] **BOOK-05**: The online option is hidden for practitioners whose booking data is incomplete; if neither option is available, the Book button is hidden

### Practitioner Data

- [x] **DATA-01**: The catalog holds each practitioner's real name, hours, session types, LKR prices, calendar ID and optional doc.lk URL
- [x] **DATA-02**: The server marks a practitioner online-bookable only when all required fields are real (no placeholder calendar IDs or flagged placeholder values)
- [x] **DATA-03**: A fill-in template/checklist lists, per practitioner, which data is still missing

### Payment Reliability

- [x] **PAY-01**: When the calendar event or confirmation email fails after payment, it is retried until it succeeds or a retry limit is reached
- [x] **PAY-02**: The admin receives an email when a paid booking still has no event or email after retries
- [x] **PAY-03**: The admin receives an email when a paid booking lands in `conflict`

### Secrets & Config

- [ ] **SEC-01**: The leaked PayHere sandbox secret is rotated and the git-history exposure is documented (pending: client rotation, see docs/CLIENT-ACTIONS.md; history exposure documented)
- [x] **SEC-02**: The server refuses to start when a required env var is missing
- [x] **SEC-03**: `DEV_FAKE_CALENDAR` cannot be enabled in production
- [x] **SEC-04**: The container runs as a non-root user and ships only site + API files (allowlist, not the whole repo)

### Tests

- [x] **TEST-01**: `server.js` can be imported by tests without starting to listen
- [x] **TEST-02**: Automated tests cover PayHere notify: valid payment, bad signature, wrong amount, expired hold / conflict
- [x] **TEST-03**: Automated tests cover booking creation and slot queries, including online-bookable gating

### Content & Cleanup

- [x] **SITE-01**: Placeholder blocks on about, gallery and other pages are replaced with drafted copy for owner review, or removed
- [x] **SITE-02**: Dead legacy booking-wizard code is removed from `js/script.js` and the min files are regenerated

### SEO

- [x] **SEO-01**: `sitemap.xml` lists all public pages using a configurable production domain
- [x] **SEO-02**: Every page has a canonical link and `og:url`
- [x] **SEO-03**: `robots.txt` points to the sitemap

### Launch

- [x] **LAUNCH-01**: A launch checklist covers setting the domain, production env values, PayHere sandbox → live switch, and Google Calendar sharing per practitioner
- [ ] **LAUNCH-02**: An end-to-end smoke test passes against the deployed container in sandbox mode (online booking through to Meet link, in-person redirect, contact form) (pending: deployed sandbox run)

## v2 Requirements

### Abuse Protection

- **ABUSE-01**: Rate limits on `/api/bookings` and `/api/slots`
- **ABUSE-02**: Length/type validation on all booking fields
- **ABUSE-03**: Security headers on all responses

### Tooling

- **TOOL-01**: Build script that regenerates `js/script.min.js` and `css/styles.min.css`

## Out of Scope

| Feature | Reason |
|---------|--------|
| Vercel hosting | Bookings need the same-origin API; launch runs from the container |
| Booking in-person sessions on this site | doc.lk handles physical bookings |
| Admin dashboard / practitioner self-service | Not needed for launch |
| Framework migration | Keep plain HTML/JS + Express |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| BOOK-01 | Phase 2 | Complete |
| BOOK-02 | Phase 2 | Complete |
| BOOK-03 | Phase 2 | Complete |
| BOOK-04 | Phase 2 | Complete |
| BOOK-05 | Phase 2 | Complete |
| DATA-01 | Phase 2 | Complete |
| DATA-02 | Phase 2 | Complete |
| DATA-03 | Phase 2 | Complete |
| PAY-01 | Phase 1 | Complete |
| PAY-02 | Phase 1 | Complete |
| PAY-03 | Phase 1 | Complete |
| SEC-01 | Phase 3 | Pending (rotation by client) |
| SEC-02 | Phase 3 | Complete |
| SEC-03 | Phase 3 | Complete |
| SEC-04 | Phase 3 | Complete |
| TEST-01 | Phase 1 | Complete |
| TEST-02 | Phase 1 | Complete |
| TEST-03 | Phase 2 | Complete |
| SITE-01 | Phase 4 | Complete |
| SITE-02 | Phase 4 | Complete |
| SEO-01 | Phase 4 | Complete |
| SEO-02 | Phase 4 | Complete |
| SEO-03 | Phase 4 | Complete |
| LAUNCH-01 | Phase 5 | Complete |
| LAUNCH-02 | Phase 5 | Pending |

**Coverage:**
- v1 requirements: 25 total
- Mapped to phases: 25
- Unmapped: 0 ✓

---
*Requirements defined: 2026-10-18*
*Last updated: 2026-10-18 after initial definition*

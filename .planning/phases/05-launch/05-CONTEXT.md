# Phase 5: Launch - Context

**Gathered:** 2026-10-20
**Status:** Ready for planning

<domain>
## Phase Boundary

This phase covers LAUNCH-01 and LAUNCH-02:
- **LAUNCH-01:** the owner and operator can switch the site to production by following a launch checklist.
- **LAUNCH-02:** an end-to-end smoke check exists and can be run against the deployed container in sandbox mode.

What can't be done in this session:
- Running the check against the real deployment. That needs client data (doc.lk links, practitioner calendars and prices), PayHere sandbox credentials, the secret rotation, Docker and a deployment. The deployed run is `human_needed`.
- Completing a PayHere sandbox payment through to the Meet link and email. That is a human step in a browser.

</domain>

<decisions>
## Implementation Decisions

### Launch checklist (LAUNCH-01)
- Create a new operator runbook, `docs/LAUNCH.md`.
- `docs/CLIENT-ACTIONS.md` stays the list of things to ask the client. LAUNCH.md links to it and doesn't duplicate its wording; it references each item.
- **Ordered sections**, each step with a ✓ check command where one exists:
  1. **Prerequisites:** client actions done (link), Docker host ready.
  2. **Domain:** choose it; set `siteUrl` in `site.config.json` or `SITE_URL`; run `python3 _partials/sync.py`; commit; confirm `sitemap.xml`, `robots.txt` and canonical tags with grep.
  3. **Production env:** a table of every variable from `booking-api/config.js` `REQUIRED_ENV` (SITE_ORIGIN, API_BASE_URL, SMTP_URL, MAIL_FROM, CONTACT_TO), plus GOOGLE_SERVICE_ACCOUNT_JSON, PAYHERE_MERCHANT_ID, PAYHERE_MERCHANT_SECRET, PAYHERE_SANDBOX, TRUST_PROXY, DB_PATH and TZ, with an example value and a note for each. The Dockerfile already sets NODE_ENV=production and DB_PATH, and compose pins NODE_ENV. A missing required variable stops the container with `config error:` lines. **Never include real values.**
  4. **Host prep:** the volume chown and the key-file permissions (link to the CLIENT-ACTIONS operator section).
  5. **Secret rotation** (link).
  6. **Google Calendar sharing per practitioner:** share each practitioner's calendar with the service-account email (`client_email` in `google-sa.json`; the operator reads it on the host and never commits it) with "Make changes to events" permission; put the calendar ID in `booking-api/catalog.json`; run `node booking-api/check-catalog.js` and regenerate the CHECKLIST.
  7. **Catalog data and doc.lk links:** from the client; `check-catalog`.
  8. **Deploy:** `docker compose -f docker-compose.casaos.yml up -d --build`; check the startup logs have no `config error:`; `docker exec … id` gives uid 1000.
  9. **Smoke test (sandbox):** run `smoke.js` (below), then the manual steps: a sandbox payment through to the Meet link and email, an in-person redirect, and the contact form arriving.
  10. **PayHere sandbox → live:** live merchant ID and secret, `PAYHERE_SANDBOX=false`, domain/app approved in the PayHere live account, notify URL reachable over https, restart, re-run the smoke test read-only.
  11. **Rollback:** the previous image tag or commit; the DB volume is preserved.

### Smoke test (LAUNCH-02)
- Create `booking-api/smoke.js`: no dependencies, ESM, built-in `fetch`, run as `node booking-api/smoke.js <BASE_URL> [--book] [--send-contact]`. It exits non-zero on any failure and prints one PASS/FAIL line per check.
- **Checks it always runs (read-only):**
  - `/`, `/professionals.html` and `/sitemap.xml` return 200;
  - the page's canonical tag starts with the configured domain, which it reads from the sitemap's first `<loc>` or a `--site-url` flag;
  - `/.git/config` and `/.planning/ROADMAP.md` are not 200;
  - `/api/catalog` returns 200 with at least one practitioner;
  - for the first online-bookable practitioner, `/api/slots` returns 200 for some day in the next 14 days with at least one slot;
  - if any practitioner has a doc.lk URL in the catalog response, it is an https doc.lk URL.
- **`--book` (opt-in):**
  - posts a booking for the first open slot with test client details and checks that the response is a PayHere checkout form for the sandbox URL with the expected fields;
  - refuses unless the checkout action is the sandbox host, so it can't create a live checkout;
  - warns that this leaves a pending booking that holds the slot for 10 minutes.
- **`--send-contact` (opt-in):** posts the contact form with a clearly marked test message and checks for 200. Delivery is a manual inbox check.
- **Tests:** `booking-api/smoke.test.js` runs `smoke.js` against `createApp` on an ephemeral port with fake calendar and mailer stubs (the testkit pattern) and a temp static dir. The read-only checks pass. `--book` refuses a non-sandbox checkout. Failures give a non-zero exit.
- **Proof in this session:** run `smoke.js` against the local emm-local dev preview, read-only. The deployed run is recorded as `human_needed`.

### Claude's Discretion
- The exact output format and the structure of the helper functions.
- Whether the API exposes doc.lk URLs in `/api/catalog`. Read `server.js`, adapt the check to what it really returns, and skip it if the catalog doesn't include it.

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- **API routes** (`booking-api/server.js`): `GET /api/catalog`, `GET /api/slots?pro=&type=&date=`, `POST /api/bookings`, `POST /api/payhere/notify`, `POST /api/contact` (it has a `website` honeypot field that must be left empty), `GET /api/bookings/:id`.
- **Configuration and tests:** `booking-api/config.js` exports `REQUIRED_ENV` and `checkEnv`. `booking-api/testkit.js` provides `CATALOG`, `makeStubs`, `nextWeekday` and `addBooking`. `booking-api/check-catalog.js` produces the practitioner data report.
- **Docs and infrastructure:** `docs/CLIENT-ACTIONS.md` is the client and operator list. The `docker-compose.casaos.yml` header has the host-prep notes, and the Dockerfile runs as non-root with an allowlist.

### Established Patterns
- **Style:** server JS uses ESM, semicolons and single quotes, and each file starts with a one-line purpose comment.
- **Tests:** `node --test`, flat `test()` calls, `createApp` on `listen(0)`.
- **Timezone:** Asia/Colombo (+05:30). Slot dates are `YYYY-MM-DD` in Colombo time.
- **Security:** never print secrets.

### Integration Points
- PayHere checkout uses the sandbox URL `https://sandbox.payhere.lk/pay/checkout` (`booking-api/payhere.js` `checkoutUrl`).
- `js/booking.js` shows how the browser calls the API: query parameter names and the bookings POST body shape.

</code_context>

<specifics>
## Specific Ideas

- The checklist is the single place an operator follows on launch day, so it should be skimmable: numbered steps, each with a check.
- Never write real secrets, the service-account email, or personal data into the docs.

</specifics>

<deferred>
## Deferred Ideas

- Running the smoke test against the deployment, and completing a sandbox payment: human_needed, after client data and deployment.
- Monitoring and alerting beyond the existing admin alert emails: not in this milestone.

</deferred>

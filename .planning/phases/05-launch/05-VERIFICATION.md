---
phase: 05-launch
verified: 2026-10-20T00:00:00Z
status: human_needed
score: 2/4 must-haves verified (SC1 verified; SC2 and SC3 tooling verified, deployed run pending)
requirements:
  LAUNCH-01: satisfied
  LAUNCH-02: pending (tooling verified; deployed sandbox run not done)
human_verification:
  - test: "Deploy the container (docker compose -f docker-compose.casaos.yml up -d --build) with sandbox PayHere credentials, then run node booking-api/smoke.js https://<domain> (add --book and --send-contact if wanted). Then book an online session in a browser and complete the PayHere sandbox payment."
    expected: "Smoke exits 0 with every line PASS. The sandbox payment ends on a confirmed booking page with a Google Calendar event, a Meet link, and a confirmation email in the client inbox."
    why_human: "Needs a deployed container, real client catalog data, PayHere sandbox credentials, Docker and a browser payment. None exist in the verification environment."
  - test: "On the deployment, choose the in-person option for a practitioner that has a docUrl, then submit the contact form."
    expected: "In-person redirects to that practitioner's https doc.lk page. The contact message arrives in the CONTACT_TO inbox."
    why_human: "No practitioner has a docUrl yet (smoke reports doc.lk as SKIP), and email delivery needs real SMTP and an inbox check."
  - test: "Follow docs/LAUNCH.md top to bottom on the real host (domain, env, Calendar sharing, deploy)."
    expected: "Each Check line gives the stated result, with no config error lines in docker logs."
    why_human: "Needs the real host and the client's calendars and domain. The runbook content is verified, its execution is not."
---

# Phase 5: Launch Verification Report

**Phase goal:** The owner can switch the site to production with a checklist and a passing end-to-end check.
**Status:** human_needed. Nothing failed, but SC2 and SC3 need a deployed run.

## Observable truths

| # | Truth (ROADMAP SC) | Status | Evidence |
|---|---|---|---|
| 1 | Launch checklist covers domain, production env, PayHere sandbox to live, Calendar sharing per practitioner | VERIFIED | `docs/LAUNCH.md` has 11 ordered sections: 2 Domain, 3 Production env (table with all 5 `REQUIRED_ENV` names from `booking-api/config.js` plus the PayHere, Google, proxy, DB and TZ variables), 6 Calendar sharing, 10 PayHere sandbox to live, plus rollback. It uses fake example values only and links to `docs/CLIENT-ACTIONS.md`. `launch-doc.test.js` guards structure and the absence of secrets, and passes. |
| 2 | On the deployed container in sandbox mode, an online booking runs to a confirmed event with Meet link and email | PRESENT_BEHAVIOR_UNVERIFIED (human) | `booking-api/smoke.js` is real and substantive. It runs read-only checks, a `--book` mode that refuses unless `GET /api/config` reports `sandbox`, and a check that the checkout action is exactly the PayHere sandbox URL. `GET /api/config` exists at `server.js:43`. 20 smoke and launch-doc tests pass. The orchestrator's local run was 12 passed and 0 failed, and `--book` refused with payments off. No deployed run and no sandbox payment through to Meet link and email were done. |
| 3 | On the same deployment, in-person redirects to doc.lk and contact form delivers | PRESENT_BEHAVIOR_UNVERIFIED (human) | The smoke check validates that any `docUrl` is https doc.lk, and `--send-contact` posts a marked message. The doc.lk check is SKIP because no practitioner has a docUrl yet. Delivery is a manual inbox check. |
| 4 | Runbook and smoke tool have no leaked secrets and no unreferenced debt markers | VERIFIED | Grep for TBD, FIXME and XXX in `docs/LAUNCH.md`, `docs/CLIENT-ACTIONS.md` and `booking-api/smoke.js` found none. The WR-01 to WR-04 review fixes are present in the code: the `--book` sandbox pre-check, exact origin comparison, `--site-url` validation, and the 403/404-only blocked paths list including `/server.js`, `/.env` and `/bookings.db`. |

**Score:** 2 verified (1, 4), 2 present but needing a deployed run (2, 3).

## Requirements coverage

| Requirement | Status | Evidence |
|---|---|---|
| LAUNCH-01 | SATISFIED | `docs/LAUNCH.md` as above. REQUIREMENTS.md marks it complete. |
| LAUNCH-02 | PENDING | The smoke tooling is built and tested, but the requirement text says "passes against the deployed container". REQUIREMENTS.md correctly keeps it Pending with "(pending: deployed sandbox run)". Left unchanged. |

No orphaned requirement IDs: LAUNCH-01 and LAUNCH-02 are the only Phase 5 entries in REQUIREMENTS.md, and both are claimed in the PLAN frontmatter (05-02 covers LAUNCH-01, 05-01 covers LAUNCH-02).

## Behavioral checks

| Check | Result |
|---|---|
| `node --test smoke.test.js launch-doc.test.js` | 20 pass, 0 fail |
| Orchestrator: `npm test` | 205 pass, 0 fail |
| Orchestrator: local smoke run | 12 passed, 0 failed (doc.lk SKIP) |

## Open items carried in docs

`docs/CLIENT-ACTIONS.md` still lists client items as open: PayHere secret rotation, business email, photos, About copy and site copy review. These are the owner's launch prerequisites, and the runbook section 1 gates on them. They are not phase gaps.

## Gaps

None. Status is human_needed because SC2, SC3 and the real-host runbook execution cannot be exercised in this session.

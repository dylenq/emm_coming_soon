# Phase 1: Reliable Payments - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-10-18
**Phase:** 01-reliable-payments
**Areas discussed:** Retry behaviour, Client while pending, Admin alerts, Conflict handling (user gave no area preference, so all four were covered)

---

## Retry behaviour

| Option | Description | Selected |
|--------|-------------|----------|
| Saved, survives restart | Persist work in SQLite; background sweep with backoff | ✓ |
| In-memory only | Timers in process; lost on restart | |
| You decide | Decide in planning | |

**User's choice:** Saved, survives restart

---

## Client while pending

| Option | Description | Selected |
|--------|-------------|----------|
| Confirmed, link to follow | Page shows confirmed; Meet link arrives by email | ✓ |
| Keep showing 'processing' | Poll until Meet link exists | |
| You decide | | |

**User's choice:** Confirmed, link to follow

| Option | Description | Selected |
|--------|-------------|----------|
| Yes, confirmation without link | Email client; admin creates event by hand | ✓ |
| No, admin handles it | No automatic client email | |

**User's choice:** Yes, confirmation without link (when event creation gives up)

---

## Admin alerts

| Option | Description | Selected |
|--------|-------------|----------|
| New ADMIN_EMAIL var | Separate address, fallback CONTACT_TO | |
| Reuse CONTACT_TO | Same inbox as contact form | ✓ |
| You decide | | |

**User's choice:** Reuse CONTACT_TO

| Option | Description | Selected |
|--------|-------------|----------|
| Retry + loud log | Retry alert on same schedule, ERROR log each failure | ✓ |
| Log only | Log once | |

**User's choice:** Retry + loud log

---

## Conflict handling

| Option | Description | Selected |
|--------|-------------|----------|
| Auto email client | Client told slot taken, EMM will contact; refunds manual | ✓ |
| Admin alert only | Page message is only client notice | |
| You decide | | |

**User's choice:** Auto email client

---

## Claude's Discretion

- Retry counts/intervals/sweep frequency; retry-state storage shape; email wording; sweep lifecycle in tests.

## Deferred Ideas

None.

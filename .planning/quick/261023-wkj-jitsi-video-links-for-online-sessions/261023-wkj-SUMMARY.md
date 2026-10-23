---
phase: quick-261023-wkj
plan: 01
subsystem: booking-api
tags: [jitsi, video, calendar, mailer]
status: complete
commits: 5
plan_head_before: 9552356b846df46a6db94ea41f2296e7a018dd4b
plan_head_after: abcbccacd9fa5eafcee763e77d7a4e89f826be0b
actuals:
  tokens: 30000
  tasks: 3
  commits: 5
key-files:
  created: [booking-api/video.js, booking-api/video.test.js]
  modified: [booking-api/calendar.js, booking-api/jobs.js, booking-api/mailer.js, booking-api/config.js, booking-api/.env.example, js/booking-status.js, docs/LAUNCH.md, docs/CLIENT-ACTIONS.md, .planning/codebase/INTEGRATIONS.md]
decisions:
  - Jitsi is the default provider; Google Meet kept behind VIDEO_PROVIDER=meet
  - Link persisted to bookings.meet_link before the Google call (column name unchanged)
---

# Quick 261023-wkj: Jitsi video links for online sessions

Per-booking Jitsi links (`https://meet.jit.si/EMM-<20 base32>` from `crypto.randomBytes`) replace Google Meet by default, because free gmail.com calendars cannot create Meet. `VIDEO_PROVIDER=meet` keeps the old path.

## What changed
- `video.js`: `jitsiLink(base)` and `videoProvider(env)`.
- `jobs.js` `calendar_event`: in Jitsi mode generates and persists the link before calling Google, reuses it on retry, passes `videoLink` to `createEvent`; missing-link admin alerts only fire in meet mode.
- `calendar.js` `createEvent`: Jitsi mode inserts a plain event (location + "Join:" line, no conferenceData), 409 recovery with cancelled check intact; DEV_FAKE_CALENDAR returns the passed link.
- Wording: confirmation email, admin alerts and `booking-status.js` no longer mention Google Meet.
- `config.js`: warnings (not errors) for unknown `VIDEO_PROVIDER` and non-https `JITSI_BASE_URL`; `.env.example` documents both.
- Docs: LAUNCH.md, CLIENT-ACTIONS.md (practitioner steps), INTEGRATIONS.md.

## Commits
- 68518e2 test: RED for video/calendar/jobs
- a54896f feat: video.js, jobs, calendar (GREEN)
- (test RED) mailer/config tests
- 485ef3a feat: wording and config
- abcbcca docs

## Deviations from Plan
**[Rule 1 - Bug] Two server.test.js assertions** (entry-module boot sweep expected the fake Meet URL; the calendar-outage test expected a null link) now assert the Jitsi link, which is the intended new behaviour. Committed with the GREEN task (a54896f).

## Verification
`npm --prefix booking-api test`: 232 pass, 0 fail (was 221).

## Known Stubs
None.

## Self-Check: PASSED

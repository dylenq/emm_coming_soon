---
phase: quick-261023-wkj
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - booking-api/video.js
  - booking-api/video.test.js
  - booking-api/calendar.js
  - booking-api/calendar.test.js
  - booking-api/jobs.js
  - booking-api/jobs.test.js
  - booking-api/mailer.js
  - booking-api/mailer.test.js
  - booking-api/config.js
  - booking-api/config.test.js
  - booking-api/.env.example
  - js/booking-status.js
  - docs/LAUNCH.md
  - docs/CLIENT-ACTIONS.md
  - .planning/codebase/INTEGRATIONS.md
autonomous: true
requirements: [QUICK-261023-wkj]
estimate:
  tokens: 90000
  raw_tokens: 45000
  tasks: 3
  confidence: low
must_haves:
  truths:
    - "A paid booking in default config gets a https://meet.jit.si/EMM-<20 base32> link persisted to bookings.meet_link before Google is called"
    - "Retries of calendar_event reuse the persisted link; confirmation after calendar_event gave_up still carries it"
    - "Jitsi mode never enqueues admin_alert_incomplete for a missing link"
    - "createEvent in jitsi mode sends no conferenceData, sets location and a Join line, and returns meetLink = videoLink"
    - "VIDEO_PROVIDER=meet keeps the existing Meet behaviour unchanged"
    - "npm --prefix booking-api test passes in full (was 221)"
  artifacts:
    - { path: booking-api/video.js, provides: "jitsiLink, videoProvider" }
    - { path: booking-api/video.test.js, provides: "link format and uniqueness tests" }
  key_links:
    - "jobs.js calendar_event -> video.js jitsiLink -> calendar.js createEvent({videoLink}) -> bookings.meet_link -> mailer.sendConfirmation"
---

<objective>
Replace Google Meet with per-booking Jitsi links for online sessions (free gmail.com calendars cannot create Meet; allowedConferenceSolutionTypes is []). Follows the user-approved design at /Users/dylenquyn/.claude/plans/can-we-finish-everything-cosmic-honey.md steps 1-7 exactly. Meet path stays behind VIDEO_PROVIDER=meet. Column name meet_link unchanged (no schema change).
Output: video.js, link-first calendar_event job, jitsi createEvent, reworded mail/status text, env/config, tests, docs.
</objective>

<execution_context>
@~/.claude/gsd-core/workflows/execute-plan.md
@~/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@.claude/CLAUDE.md
@/Users/dylenquyn/.claude/plans/can-we-finish-everything-cosmic-honey.md
@booking-api/calendar.js
@booking-api/jobs.js
@booking-api/mailer.js
@booking-api/config.js
@booking-api/testkit.js
@js/booking-status.js
Style: server JS uses semicolons, single quotes, ESM, one-line purpose comment per file; browser JS uses no semicolons and double quotes. Never read booking-api/.env or booking-api/google-sa.json.
</context>

<tasks>

<task type="auto" tdd="true">
  <name>Task 1: video.js, link-first calendar_event job, jitsi createEvent</name>
  <files>booking-api/video.js, booking-api/video.test.js, booking-api/calendar.js, booking-api/calendar.test.js, booking-api/jobs.js, booking-api/jobs.test.js</files>
  <behavior>
    - jitsiLink() matches /^https:\/\/meet\.jit\.si\/EMM-[A-Z2-7]{20}$/; custom base honoured (trailing slash trimmed); 200 calls all distinct
    - videoProvider({}) = 'jitsi'; VIDEO_PROVIDER=meet -> 'meet'; unknown value -> 'jitsi'
    - createEvent jitsi: insert body has no conferenceData and no conferenceDataVersion, location = videoLink, description contains "Join: <link>", returns { eventId, meetLink: videoLink }; 409 recovery incl. cancelled check still works; meet mode tests unchanged (set VIDEO_PROVIDER=meet explicitly in existing Meet-asserting tests)
    - DEV_FAKE_CALENDAR returns the passed videoLink (meet mode keeps its old stub value)
    - jobs: link persisted to bookings.meet_link before createEvent is called and passed as videoLink; retry after a failed createEvent reuses the same link; confirmation after calendar_event gave_up has the link; no admin_alert_incomplete for a missing link in jitsi mode
  </behavior>
  <action>
    Create booking-api/video.js (one-line purpose comment, per design step 1): export jitsiLink(base = 'https://meet.jit.si') returning base (trailing slash stripped) + '/EMM-' + 20 base32 chars (A-Z2-7) derived from crypto.randomBytes; export videoProvider(env = process.env) returning 'meet' only when env.VIDEO_PROVIDER === 'meet', else 'jitsi'. Pure aside from randomness.

    calendar.js createEvent (step 3): accept videoLink in the params object. After the DEV_FAKE_CALENDAR check (stub returns meetLink: videoLink in jitsi mode, the old fake Meet URL in meet mode), if videoProvider() is 'jitsi': build body with location: videoLink and description extended with a "Join: <link>" line; insert via cal.events.insert({ calendarId, requestBody: body }) with no conferenceData; on 409 use the existing existing() helper (keeps the cancelled check); return { eventId: r.data.id, meetLink: videoLink }. Leave the entire existing Meet path (conferenceData, isConferenceRejection fallback, pending polls) untouched, reached only when provider is 'meet'.

    jobs.js calendar_event (step 2): after load() and the event_id early return, if videoProvider() is 'jitsi' and !bk.meet_link, generate jitsiLink(process.env.JITSI_BASE_URL || undefined), UPDATE bookings SET meet_link = ? WHERE id = ? immediately, and use it as the local link; pass videoLink to createEvent. Final UPDATE keeps event_id and sets meet_link = ev.meetLink ?? existing link (do not null out the persisted link). In jitsi mode alertIfIncomplete's noLink and admin_alert_incomplete's meet_link missing push must not fire: gate both on videoProvider() === 'meet' (a jitsi link is always persisted first). Never log the full link or booking PII; console messages keep using booking id only (threat T-Q-02).

    Tests (step 6): add video.test.js; extend calendar.test.js and jobs.test.js following testkit.js patterns; set/restore process.env.VIDEO_PROVIDER in tests so existing Meet-default assertions run under 'meet' and new ones under default jitsi.
  </action>
  <verify>
    <automated>npm --prefix booking-api test -- booking-api/video.test.js booking-api/calendar.test.js booking-api/jobs.test.js</automated>
  </verify>
  <done>New and updated tests for video, calendar and jobs pass; link is persisted before the Google call and reused on retry; meet mode behaviour unchanged under VIDEO_PROVIDER=meet.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 2: wording, env example, config warnings</name>
  <files>booking-api/mailer.js, booking-api/mailer.test.js, js/booking-status.js, booking-api/.env.example, booking-api/config.js, booking-api/config.test.js</files>
  <behavior>
    - confirmationMail with meetLink contains "Join your video session: <link>" and "open it at your session time; your practitioner will let you in"; without a link, generic text mentioning "video link" and no "Google Meet"
    - admin alert meet_link and calendar_event texts reworded generically (no Google Meet wording)
    - checkEnv: unknown VIDEO_PROVIDER value and non-https JITSI_BASE_URL each add a warning, never an error; unset/valid values add none
  </behavior>
  <action>
    mailer.js (step 4): change confirmation line to "Join your video session: ${meetLink}" followed by the open-at-session-time / practitioner-will-let-you-in sentence; no-link fallback "EMM will send you your video link separately."; reword MISSING_TEXT calendar_event/confirmation_email/meet_link entries to say "video link" instead of Meet. Update the existing mailer tests that assert the old strings. js/booking-status.js: replace "Your Google Meet link will arrive by email shortly." with "Your video call link will arrive by email shortly." (no semicolons, double quotes); update any test asserting the old text (grep booking-ui.test.js and site.test.js).

    .env.example (step 5): add VIDEO_PROVIDER=jitsi with a comment (jitsi default, 'meet' needs a Google Workspace calendar) and a commented optional JITSI_BASE_URL line (https only, for self-hosting). config.js checkEnv: push to warnings (not errors) when VIDEO_PROVIDER is set to a value other than 'jitsi'/'meet', or JITSI_BASE_URL is set and does not start with https://. Warning text names the variable only, never echoing values beyond the variable name. Update the DEV_FAKE_CALENDAR warning to say "video links" instead of "Meet links" if config.test.js tolerates it (update the test accordingly). Add config tests.
  </action>
  <verify>
    <automated>npm --prefix booking-api test -- booking-api/mailer.test.js booking-api/config.test.js booking-api/booking-ui.test.js booking-api/site.test.js</automated>
  </verify>
  <done>Wording is provider-neutral everywhere users or admins see it; config warnings fire only for bad values; related tests pass.</done>
</task>

<task type="auto">
  <name>Task 3: docs and full-suite check</name>
  <files>docs/LAUNCH.md, docs/CLIENT-ACTIONS.md, .planning/codebase/INTEGRATIONS.md</files>
  <action>
    docs/LAUNCH.md (step 7 of design): the step 9 manual check (currently "...through to the Meet link and the confirmation email") names the Jitsi link (a https://meet.jit.si/EMM-... link in the email and the calendar event location). Add practitioner guidance: open the link from the calendar event at session time, sign in on meet.jit.si with a Google account to start the call, then admit the client. docs/CLIENT-ACTIONS.md: add a matching practitioner note in the relevant section (read the file first, append without altering existing content). .planning/codebase/INTEGRATIONS.md: change the Google Calendar line (no longer attempts Meet by default) and add a "Video provider" section covering VIDEO_PROVIDER (jitsi default | meet), JITSI_BASE_URL, link-first persistence in bookings.meet_link, and why Meet is unavailable on free gmail.com calendars. Check booking-api/launch-doc.test.js for assertions on LAUNCH.md text and keep them passing. Do not edit the external client form doc, deploy, or change .claude/CLAUDE.md or PROJECT.md wording (out of scope).
    Then run the full suite.
  </action>
  <verify>
    <automated>npm --prefix booking-api test</automated>
  </verify>
  <done>Docs describe Jitsi flow and practitioner steps; entire suite passes with no failures.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| server -> email/calendar | Room link is a bearer secret sent to client email and practitioner calendar |
| env -> config | VIDEO_PROVIDER / JITSI_BASE_URL operator-controlled values flow into links |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-Q-01 | Spoofing/Info disclosure | video.js room names | high | mitigate | 20 base32 chars (100 bits) from crypto.randomBytes, never Math.random or booking id; per-booking unique |
| T-Q-02 | Information disclosure | logs / jobs.last_error | medium | mitigate | never log the full link or booking PII; log booking id only; errorMessage in jobs.js stays the only error path |
| T-Q-03 | Tampering | JITSI_BASE_URL | medium | mitigate | checkEnv warns on non-https base; default is https://meet.jit.si |
| T-Q-04 | Information disclosure | link in calendar location | low | accept | calendar is practitioner-private; link needed there by design |
| T-Q-05 | Elevation of privilege | uninvited joiner | low | accept | public Jitsi; unguessable room plus practitioner admits client (documented) |
| T-Q-SC | Tampering | npm/pip/cargo installs | high | mitigate | no new packages added; crypto is node built-in |
</threat_model>

<verification>
npm --prefix booking-api test passes in full; grep shows no "Google Meet" user-facing wording left in mailer.js or js/booking-status.js.
</verification>

<success_criteria>
Default config produces a meet.jit.si/EMM-... link persisted first, passed to a plain calendar event, emailed in the confirmation, with no incomplete-link admin alert; Meet retained behind VIDEO_PROVIDER=meet; docs updated; suite green.
</success_criteria>

<output>
Create `.planning/quick/261023-wkj-jitsi-video-links-for-online-sessions/261023-wkj-SUMMARY.md` when done
</output>

# API Coverage — Google Calendar, PayHere and SMTP (as used by booking-api)

> Full coverage by default. Opt-outs are explicit, reasoned decisions.
> Scope note: Phase 1 adds no new external service or SDK. It hardens three integrations that already exist (Google Calendar event creation, the PayHere notify webhook, SMTP mail) and adds one Calendar read (`events.get`). This matrix records which capabilities of those APIs are in use and which are deliberately not.

| capability | decision | reason |
|---|---|---|
| google-calendar events.insert (create booking event, optional Meet link) | INTEGRATE | |
| google-calendar events.get (resolve the existing event after a 409) | INTEGRATE | |
| google-calendar freebusy.query (slot availability) | INTEGRATE | |
| google-calendar events.update and events.patch (reschedule) | OPT-OUT | rescheduling is not offered online; clients are asked to contact EMM, so out of scope for this milestone |
| google-calendar events.delete (cancel) | OPT-OUT | cancellation and refund tooling is out of scope (no admin dashboard; refunds stay manual per D-09) |
| google-calendar events.list, instances and watch (push notifications) | OPT-OUT | not needed: availability comes from freebusy and booking state is kept in SQLite |
| google-calendar calendars, calendarList, acl, settings and colors | OPT-OUT | not needed: sharing each practitioner calendar with the service account is a manual launch-checklist step (LAUNCH-01) |
| payhere notify webhook (md5sig-verified payment callback) | INTEGRATE | |
| payhere checkout form and hash | INTEGRATE | |
| payhere refund, payment retrieval and recurring-charge APIs | OPT-OUT | refunds stay manual per D-09 and no recurring payments exist |
| smtp sendMail (plain-text messages) | INTEGRATE | |
| smtp html templates, attachments and delivery-status notifications | OPT-OUT | plain-text mail only for this milestone; success means SMTP acceptance, not inbox delivery |

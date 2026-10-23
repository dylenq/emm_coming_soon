# Launch runbook

Follow this top to bottom on launch day. Each step is a checkbox; a "Check:" line gives the command and the result to expect. Items that need the client are listed in [CLIENT-ACTIONS.md](CLIENT-ACTIONS.md); this file refers to them and does not repeat them.

Never put real values in this file. Every example below is fake.

## 1. Prerequisites

- [ ] The client items in [CLIENT-ACTIONS.md](CLIENT-ACTIONS.md) are done: PayHere secret rotation, business contact email, About "Our Story" review, site copy review, photos. Anything still open is removed or rewritten on the site before launch.
- [ ] The Docker host is ready (Docker with the compose plugin, the repository checked out, `booking-api/.env` and `booking-api/google-sa.json` present on the host).
  Check: `docker compose version` prints a version.

## 2. Domain

- [ ] Choose the domain. Set `siteUrl` in `site.config.json` (or export `SITE_URL` for the run). Rule: an https origin with no trailing slash and no path.
- [ ] Regenerate the pages: `python3 _partials/sync.py`, then commit the regenerated pages, `sitemap.xml` and `robots.txt`.
  Check: `grep -c 'https://example.org' sitemap.xml robots.txt index.html` shows matches in each file (use your real domain in place of the example), and `grep -rL 'rel="canonical" href="https://example.org' *.html` lists no page that should have a canonical tag.

## 3. Production env

Edit `booking-api/.env` on the host. The Dockerfile sets `NODE_ENV=production` and `DB_PATH`, and compose pins `NODE_ENV`, so the production startup check cannot be turned off from `.env`. A missing required variable stops the container with `config error:` lines in the log (names only, never values). `DEV_FAKE_CALENDAR` must be unset in production; any non-empty value, even `0`, is refused.

| Variable | Example | Note |
|----------|---------|------|
| SITE_ORIGIN | https://example.org | Required. Plain https origin, no trailing slash or path. Feeds the CORS match. |
| API_BASE_URL | https://example.org | Required. Same origin as the site; used for the PayHere notify URL. |
| SMTP_URL | smtp://user:pass@smtp.example.org:587 | Required. Confirmation, contact and alert emails. |
| MAIL_FROM | EMM <bookings@example.org> | Required. Sender shown on emails. |
| CONTACT_TO | inbox@example.org | Required. Receives contact-form messages and booking alerts. |
| GOOGLE_SERVICE_ACCOUNT_JSON | /run/secrets/google-sa.json | Required. Path of the bind-mounted key file; it must be a readable file. |
| PAYHERE_MERCHANT_ID | 12345 | Sandbox id until section 10, then the live id. |
| PAYHERE_MERCHANT_SECRET | REPLACE_ME | Sandbox secret until section 10, then the live secret. Never commit it. |
| PAYHERE_SANDBOX | true | Keep `true` until section 10. Only the exact lowercase value `false` turns sandbox off. Unset, `False`, `FALSE`, `0`, `no` or a value with a trailing space all stay in sandbox. |
| TRUST_PROXY | 1 | Number of reverse proxies in front of the container (per-IP rate limiting). |
| DB_PATH | /data/bookings.db | Set by the Dockerfile; lives on the booking-data volume. |
| TZ | Asia/Colombo | Fixed site timezone. |

- [ ] All required variables are set and `DEV_FAKE_CALENDAR` is empty.
  Check: after section 8, `docker logs emm-website` has no `config error:` line.

## 4. Host prep

Details are in the Operator section of [CLIENT-ACTIONS.md](CLIENT-ACTIONS.md).

- [ ] One-time chown of an existing booking-data volume before the first start of the non-root image (new volumes need nothing).
  Check: `docker run --rm -v emm-website_booking-data:/data alpine ls -ln /data` shows owner 1000.
- [ ] Make `booking-api/google-sa.json` readable by uid 1000 on the host only. The file is bind-mounted read-only.
  Check: `ls -ln booking-api/google-sa.json` shows owner 1000 or mode 644.

## 5. Secret rotation

- [ ] Rotate the PayHere sandbox merchant secret as described in [CLIENT-ACTIONS.md](CLIENT-ACTIONS.md) (client item), set it in `booking-api/.env`, and restart.

## 6. Google Calendar sharing

Repeat for every online-bookable practitioner.

- [ ] On the host, read `client_email` from `booking-api/google-sa.json`. Never paste it into the repository, a commit or this file.
- [ ] In the practitioner's Google Calendar settings, share the calendar with that address using the permission "Make changes to events".
- [ ] Put the calendar ID in `booking-api/catalog.json` (`calendarId`).
- [ ] Run the data report and refresh the fill-in checklist:
  `node booking-api/check-catalog.js` then `node booking-api/check-catalog.js --markdown > .planning/phases/02-practitioners-booking-choice/CHECKLIST.md`.
  Check: the report lists no missing `calendarId` for practitioners you are launching with.

## 7. Catalog data and doc.lk links

- [ ] Hours, prices, session types and each practitioner's https doc.lk page come from the client. Enter them in `booking-api/catalog.json`.
  Check: `node booking-api/check-catalog.js` reports nothing missing for the launching practitioners.

## 8. Deploy

- [ ] Back up `/data/bookings.db` before every deploy. Stop the app first so the SQLite write-ahead log is flushed, then copy the database and any `-wal` and `-shm` files into a timestamped folder on the volume: `docker compose -f docker-compose.casaos.yml stop`, then `docker run --rm -v emm-website_booking-data:/data alpine sh -c 'd=/data/backups/$(date +%Y%m%d-%H%M%S); mkdir -p "$d" && cp -p /data/bookings.db* "$d"/'`. Also copy the folder off the volume.
  Check: `docker run --rm -v emm-website_booking-data:/data alpine ls -lR /data/backups` lists `bookings.db` in the newest folder.
- [ ] `docker compose -f docker-compose.casaos.yml up -d --build`
  Check: `docker logs emm-website` shows the server listening and no `config error:` line.
- [ ] Check the container runs non-root.
  Check: `docker exec emm-website id` shows `uid=1000`.

## 9. Smoke test (sandbox)

- [ ] Read-only run (GET requests only): `node booking-api/smoke.js https://<domain>`. Add `--site-url https://<domain>` if the sitemap is not yet the source of truth. Exit codes: 0 all passed, 1 a check failed, 2 bad usage.
  Check: the exit code is 0 and no line starts with `FAIL`. Each check prints one `PASS`, `SKIP` or `FAIL` line, and the run ends with a summary line `N passed, M failed`. A `SKIP` (doc.lk shows it until a practitioner has a link) is not a failure; it is counted in `N passed`. `WARN` and `NOTE` lines (printed with `--book` and `--send-contact`) are informational.
- [ ] Optional `--book`: books the first open slot and checks the PayHere sandbox checkout form. Sandbox only: it reads `GET /api/config` first and refuses, with no booking created, unless the payments mode is `sandbox` (it also refuses any non-sandbox checkout URL). Against a sandbox server it leaves a pending booking that holds the slot for 10 minutes.
- [ ] Optional `--send-contact`: posts a message marked "[SMOKE TEST - please ignore]". Delivery is a manual inbox check at `CONTACT_TO`.
- [ ] Manual: complete a sandbox payment in a browser through to the Jitsi video link (a `https://meet.jit.si/EMM-...` link) in the confirmation email and in the calendar event location.
  Practitioner note: at session time, open the link from the calendar event, sign in on meet.jit.si with a Google account to start the call, then admit the client.
- [ ] Manual: choosing the in-person option redirects to the practitioner's doc.lk page.
- [ ] Manual: a contact form message arrives in the inbox.

## 10. PayHere sandbox to live

Do these in order.

- [ ] The domain and app are approved in the PayHere live account.
- [ ] The notify URL `https://<domain>/api/payhere/notify` is reachable over https from outside.
- [ ] In `booking-api/.env` set the live `PAYHERE_MERCHANT_ID` and `PAYHERE_MERCHANT_SECRET`, and `PAYHERE_SANDBOX=false`.
- [ ] Restart: `docker compose -f docker-compose.casaos.yml up -d`.
  Check: `docker logs emm-website` has no `config error:` and no sandbox warning.
- [ ] Re-run the smoke test read-only: `node booking-api/smoke.js https://<domain>`. Do not use `--book` against live.

## 11. Rollback

- [ ] Tag every release you deploy (`git tag release-YYYYMMDD-N`, push the tag). To roll back, stop the app, then go to the previous release without detaching HEAD: `git switch -c rollback-<date> <previous-release-tag>` (or deploy the previous image tag if you build images elsewhere), then `docker compose -f docker-compose.casaos.yml up -d --build`. When the fix is ready, `git switch <your-branch>` and deploy again.
- [ ] The `booking-data` volume is kept, so bookings survive a rollback. If the newer release changed the database schema, the older code runs against a migrated database; if it fails to start or misbehaves, stop the app and restore the pre-deploy backup from `/data/backups` (section 8) over `/data/bookings.db` (and its `-wal` and `-shm` files), accepting that bookings made after the backup are lost.
  Check: `node booking-api/smoke.js https://<domain>` exits 0.

# Client actions

Open items that need a person, not code. [LAUNCH.md](LAUNCH.md) is the launch-day runbook; it links back to this list.

## Client

- [ ] **Rotate the PayHere sandbox merchant secret.** Owner: the client (owns the PayHere account). Status: open.
  The old value leaked in git history; see `.planning/phases/03-secrets-container-hardening/03-SECRET-EXPOSURE.md`.
  Generate a new secret in the PayHere dashboard, set `PAYHERE_MERCHANT_SECRET` in `booking-api/.env` on the server, restart the container.
- [ ] **Supply real photos** for the gallery page and the About "Our Journey" slot. Owner: the client. Status: open.
  The empty placeholder slots were removed in Phase 4; add the sections back once photos arrive.
- [ ] **Supply a business contact email.** Owner: the client. Status: open.
  `contact.html` still shows a personal Gmail address; replace it with a business contact address.
- [ ] **Confirm or replace the About "Our Story" timeline.** Owner: the client. Status: open.
  `about.html` (Our Story section) still has template copy that has not been checked: a 2009 founding by "Dr. Sarah Johnson", milestones in 2012, 2018 and 2024, and "Serving 500+ clients". Send the real founder, dates and figures, or approve removing the section.
- [ ] **Review the rest of the site copy before launch.** Owner: the client. Status: open.
  Check the practitioner names and credentials on `professionals.html`, the six article teasers on `blog.html` (do the articles exist?), and the generic claims on `index.html`. Anything not confirmed gets removed or rewritten.

## Operator / developer actions

- [ ] **One-time chown of the existing booking-data volume** before the first start of the non-root image (the volume was created root-owned). Confirm the name with `docker volume ls`:
  `docker run --rm -v emm-website_booking-data:/data alpine chown -R 1000:1000 /data`
  New volumes need nothing.
- [ ] **Make the key file readable by uid 1000 on the host.** `booking-api/google-sa.json` is bind-mounted read-only. If it is chmod 600 and owned by another uid, the production readability check exits 1. On the host only: `chown 1000 booking-api/google-sa.json` or `chmod 644 booking-api/google-sa.json`.
- [ ] **Set the production domain** (part of the Phase 5 launch checklist). Edit `siteUrl` in `site.config.json` (or export `SITE_URL` for the run), run `python3 _partials/sync.py`, commit the regenerated pages, `sitemap.xml` and `robots.txt`, then rebuild the image.
  Rule: an https origin with no trailing slash and no path; the `SITE_URL` env var wins over the file. Separately update `SITE_ORIGIN` and `API_BASE_URL` in `booking-api/.env`.

## Practitioner: running an online session

- [ ] Each online booking gets its own private video link (`https://meet.jit.si/EMM-...`), shown in the calendar event location and sent to the client by email.
  At session time, open the link from the calendar event, sign in on meet.jit.si with a Google account to start the call, then admit the client when they arrive.

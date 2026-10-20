# Phase 3: Secrets & Container Hardening - Context

**Gathered:** 2026-10-20
**Status:** Ready for planning

<domain>
## Phase Boundary

The deployed service cannot start in an unsafe configuration and exposes only what it should. Covers:
- **SEC-01:** document the leaked-secret exposure; the rotation itself is a client action.
- **SEC-02:** fail fast when required env is missing.
- **SEC-03:** no fake calendar in production.
- **SEC-04:** a non-root, allowlisted container.

Out of scope: the PayHere live switch-over, the domain choice and content/SEO, which belong to Phases 4 and 5.

</domain>

<decisions>
## Implementation Decisions

### SEC-01 — Leaked PayHere sandbox secret
- The value leaked in commit `9a91c72` (`booking-api/.env.example`), was blanked later, and is still present in git history.
- Document the exposure (commit, file, date range, what to rotate). Never write the secret value anywhere.
- Rotation is done by the client in the PayHere dashboard, so it goes on the client checklist (the Phase 5 launch checklist, and in the meantime a client-actions doc).
- **No git history rewrite.**
- The verifier should mark the "old value no longer works" criterion `human_needed`, not failed.

### SEC-02 — Required env and fail-fast
- **Required variables:**
  - `SITE_ORIGIN`, `API_BASE_URL`, `SMTP_URL`, `MAIL_FROM`, `CONTACT_TO`.
  - `GOOGLE_SERVICE_ACCOUNT_JSON`, unless `DEV_FAKE_CALENDAR` is on (and that is not allowed in production, see SEC-03).
- **PayHere stays optional (degrade-only).** If `PAYHERE_MERCHANT_ID` or `PAYHERE_MERCHANT_SECRET` is missing, the server still starts with the existing startup warning, and `POST /api/bookings` and `/api/payhere/notify` answer 503 (the existing `payhereReady` logic in `booking-api/server.js`). This is deliberate: the site must launch with partial data.
- **Implementation:**
  - A pure `checkEnv(env)` in a new `booking-api/config.js` returns `{ errors, warnings }` and reports names only, never values.
  - It is called only from the entry block in `booking-api/server.js` (`isEntry`, ~lines 181-192), never from `createApp`, so tests that inject env keep working.
- **Failure behaviour:** print one line per missing variable, then exit 1 before `listen`. Report every problem, not just the first.
- **Key file:** check that the `GOOGLE_SERVICE_ACCOUNT_JSON` file exists and is readable (an `fs.accessSync`-style check). Never read or print its contents.

### SEC-03 — Production mode
- **Production signal:** `NODE_ENV=production`, set in the `Dockerfile`.
- **Fake calendar:** in production, a truthy `DEV_FAKE_CALENDAR` makes the server refuse to start with a clear message.
- **Sandbox in production:** `PAYHERE_SANDBOX` left on gives a warning only. The site stays on sandbox until launch, and the live switch is a checklist item.
- **CORS:** no extra guard. `SITE_ORIGIN` is now required, so the allow-all CORS fallback can't happen.

### SEC-04 — Container
- **User:** `USER node` (the built-in user in `node:24-alpine`). `/app` and `/data` are owned by `node`.
- **Allowlist:** replace `COPY . /app/public` with explicit copies:
  - root `*.html`, `css/`, `js/`, `images/`, `robots.txt`;
  - `sitemap.xml`, if present (Phase 4 adds it, so copy it in a way that doesn't break the build when it's missing, or add the line in Phase 4);
  - favicon and other root assets that actually exist.
  - Drop the old `rm -rf` strip list.
- **`.dockerignore`:** add `.planning`, `.claude`, `.gsd` and `*.md` (keep the existing entries).
- **Static serving:** set `express.static(..., { dotfiles: 'deny' })` explicitly.
- **Tests:** `/.git/config`, `/.planning/ROADMAP.md` and `/.claude/launch.json` must 404 (or be denied), not 200.
- **Existing CasaOS volume:** it was created root-owned. Document a one-time `chown` (e.g. `docker run --rm -v booking-data:/data alpine chown -R 1000:1000 /data`) in the launch notes. New volumes inherit `node` ownership from the image's `/data`.

### Folded in
- **IN-01** from the Phase 2 review (`02-REVIEW.md`): the PayHere warning test matches the warning by a substring. Assert on a stable message prefix instead.
  - It sits in `booking-api/server.test.js`, which this phase edits anyway.
  - Update `02-REVIEW-DISPOSITION.md` when it's done.

### Claude's Discretion
- Exact message wording.
- Whether `checkEnv` also validates URL shapes for `SITE_ORIGIN` and `API_BASE_URL`; a light check is fine.
- How to structure the Dockerfile COPY lines.
- Where the SEC-01 exposure doc lives, e.g. `.planning/phases/03-.../03-SECRET-EXPOSURE.md` plus a short `docs/` or launch-notes entry.

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `createApp({ db, catalog, env, calendar, mailer })` in `booking-api/server.js` is dependency-injected, with no import-time side effects.
- `booking-api/testkit.js` provides `CATALOG`, `MIXED_CATALOG`, `addBooking`, `makeStubs` and `nextWeekday`.
- `server.test.js` already launches the real entry with `spawn`/`spawnSync` (~line 157). Use the same pattern for the startup tests.

### Established Patterns
- **Style:** server JS uses ESM, semicolons and single quotes, and each file starts with a one-line purpose comment.
- **Validation:** functions return `{ error }` or `{ value }` rather than throwing (`booking-api/contact.js`).
- **Optional integrations:** they degrade with `console.warn`.
- **Tests:** `node --test` with flat `test()` calls and `node:assert/strict`.
- **Fake calendar:** `DEV_FAKE_CALENDAR` is read straight from `process.env` in `booking-api/calendar.js:16,47`.

### Integration Points
- **Env reads:** `SITE_ORIGIN` (CORS, return URLs), `API_BASE_URL` (notify URL), `PAYHERE_SANDBOX` (`!== 'false'`) and `TRUST_PROXY` in `server.js`; `SMTP_URL`, `MAIL_FROM` and `CONTACT_TO` are read lazily in `mailer.js`.
- **Static serving:** `express.static` at `server.js:172`, mounted after the `/api` routes.
- **Docker:** the `Dockerfile` uses `node:24-alpine`, has no `USER`, and uses `COPY . /app/public` plus an rm strip list. `docker-compose.casaos.yml` uses `env_file` and the volume `booking-data:/data`.
- **Preview:** `.claude/launch.json` emm-local runs with `DEV_FAKE_CALENDAR=1` and no `NODE_ENV`, so it must keep working.
  - That means a local dev run (no `NODE_ENV=production`) with the fake calendar must still start.
  - Required vars missing in the preview (`SMTP_URL` is blank by design since WR-03, and `MAIL_FROM`/`CONTACT_TO` may be missing) must not break the preview.
  - Decide: fail-fast only when `NODE_ENV=production`, and warn otherwise. **Recommended: enforce in production, warn in development**, so the emm-local preview keeps working.

</code_context>

<specifics>
## Specific Ideas

- Fail-fast must not contradict the Phase 2 degrade mode for PayHere.
- The emm-local preview has the fake calendar on, `SMTP_URL` blank and no `.env`, and it must keep starting. So required-env enforcement is a hard failure only in production and only warnings in development.

</specifics>

<deferred>
## Deferred Ideas

- Rewriting git history to purge the leaked secret: not done; rotation makes the old value useless.
- The PayHere live switch-over and the production domain: Phase 5 checklist.

</deferred>

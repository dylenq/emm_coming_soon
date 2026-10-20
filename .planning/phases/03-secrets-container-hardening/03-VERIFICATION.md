---
phase: 03-secrets-container-hardening
verified: 2026-10-20T00:00:00Z
status: human_needed
score: 2/4 must-haves verified
covered_files:
  - .dockerignore
  - .planning/phases/03-secrets-container-hardening/03-01-PLAN.md
  - .planning/phases/03-secrets-container-hardening/03-01-SUMMARY.md
  - .planning/phases/03-secrets-container-hardening/03-02-PLAN.md
  - .planning/phases/03-secrets-container-hardening/03-02-SUMMARY.md
  - Dockerfile
  - booking-api/config.js
  - booking-api/container.test.js
  - booking-api/server.js
  - docker-compose.casaos.yml
  - docs/CLIENT-ACTIONS.md
covered_digest: "v2:sha256:f29911658f631daecc7fcaee8c60609ebd6e922693dbf46b22b5c0843c8d3818"
behavior_unverified: 0
human_verification:
  - test: "Client rotates the PayHere sandbox merchant secret in the PayHere dashboard, updates PAYHERE_MERCHANT_SECRET in booking-api/.env on the server, restarts the container"
    expected: "A notify signed with the old (leaked) secret is rejected; a notify signed with the new one is accepted. docs/CLIENT-ACTIONS.md item ticked."
    why_human: "Rotation happens in the client's PayHere account; code cannot prove the old value is dead"
  - test: "On a machine with Docker: docker compose -f docker-compose.casaos.yml up -d --build, then docker exec emm-website id, docker exec emm-website ls -a /app /app/public"
    expected: "uid=1000(node), not root; /app contains only API files and public/ with the allowlisted site files; no .git/.planning/.claude/.env; curl /.git/config, /.planning/ROADMAP.md, /.claude/launch.json return non-200"
    why_human: "Docker is not installed here; no image was built. Only static checks of Dockerfile/.dockerignore and Docker-free tests were possible"
  - test: "On the server: run the one-time volume chown and make google-sa.json readable by uid 1000 (docs/CLIENT-ACTIONS.md), then start the container with a real .env"
    expected: "Container starts, logs 'booking-api listening', no 'config error' lines, DB written to /data/bookings.db"
    why_human: "Host-specific permissions and real env; production-mode start with a full config was not exercised"
---

# Phase 3: Secrets and Container Hardening Verification Report

**Phase Goal:** The deployed service cannot start in an unsafe configuration and exposes only what it should
**Verified:** 2026-10-20
**Status:** human_needed (no code gaps found; two success criteria need out-of-band confirmation)
**Re-verification:** Yes, digest refresh after later commits (see Re-check note)

## Goal Achievement

### Observable Truths (ROADMAP success criteria)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Leaked PayHere sandbox secret rotated, old value dead, git-history exposure documented | ? UNCERTAIN (human_needed) | Exposure documented in `03-SECRET-EXPOSURE.md` (commit ids, file, impact, no-rewrite decision, value not recorded). `booking-api/.env.example` has `PAYHERE_MERCHANT_SECRET=` blank (line 16). Rotation is an open client item in `docs/CLIENT-ACTIONS.md` ("Status: open"). Rotation has NOT happened, so the criterion is not met yet. |
| 2 | Missing required env var fails immediately with a clear message naming the variable | VERIFIED | `booking-api/config.js` `checkEnv` + `server.js` entry block (lines ~183-190): prints `config error: X is not set` per variable, `process.exit(1)` before `openDb`/`listen`. Ran `NODE_ENV=production node server.js` with nothing set: lists SITE_ORIGIN, API_BASE_URL, SMTP_URL, MAIL_FROM, CONTACT_TO, GOOGLE_SERVICE_ACCOUNT_JSON by name only. Non-production degrades to `config warning`. PayHere id/secret deliberately never fatal (documented design, unchanged 503 behaviour). |
| 3 | DEV_FAKE_CALENDAR enabled in production is refused | VERIFIED | `checkEnv` pushes `DEV_FAKE_CALENDAR must not be set in production` for any truthy value (incl. '0', matching calendar.js truthiness). Observed live: `NODE_ENV=production DEV_FAKE_CALENDAR=1 node server.js` printed that error and exited non-zero. Dockerfile sets `NODE_ENV=production`; compose pins it in `environment:` so `.env` cannot override. |
| 4 | Container non-root and ships only site + API files | ? PRESENT, image unbuilt (human_needed) | Static evidence: `Dockerfile` ends `USER node`; site copied by explicit allowlist (`*.html favicon.svg robots.txt`, `css/ js/ images/`, all exist) into `/app/public`; `COPY booking-api/` brings API only, and `.dockerignore` excludes `.git .planning .claude .gsd *.md .env* *.pem google-sa*.json *.test.js testkit.js *.db*`; `STATIC_DIR=/app/public`; `express.static(..., {dotfiles:'deny'})` in server.js:173. `container.test.js` asserts these Dockerfile/.dockerignore properties and that dot-paths never return 200. Orchestrator reports emm-local returns 404 for `/.git/config`, `/.planning/ROADMAP.md`, `/.claude/launch.json`. No image was built (no Docker), so actual runtime user and image contents are unconfirmed. |

**Score:** 2/4 verified; 2 routed to human verification (no FAILED truths).

### Required Artifacts

| Artifact | Status | Details |
|----------|--------|---------|
| `booking-api/config.js` | VERIFIED | Substantive pure `checkEnv`, names only, never values; file-readable check requires regular file |
| `booking-api/server.js` | VERIFIED | Entry block calls `checkEnv` before DB/listen; `createApp` does not call it |
| `booking-api/config.test.js`, `container.test.js` | VERIFIED | Present; `config.test.js` + `container.test.js` 18 pass; full suite 168 pass / 0 fail at first verification; 221 pass / 0 fail at re-check |
| `Dockerfile`, `.dockerignore`, `docker-compose.casaos.yml` | VERIFIED (static) | Non-root, allowlist, DB_PATH on /data volume, NODE_ENV pinned |
| `03-SECRET-EXPOSURE.md`, `docs/CLIENT-ACTIONS.md` | VERIFIED | Present, no secret value recorded |

### Key Links

| From | To | Status |
|------|----|--------|
| server.js entry block | config.js `checkEnv` | WIRED (import line 14, call line 186) |
| Dockerfile `NODE_ENV=production` | startup enforcement | WIRED (and compose pins it) |
| `STATIC_DIR=/app/public` | `express.static` dotfiles deny | WIRED |

### Requirements Coverage

| Requirement | Source Plan | Status | Evidence |
|-------------|-------------|--------|----------|
| SEC-01 | 03-02 | NEEDS HUMAN | Exposure documented; rotation pending with client. REQUIREMENTS.md previously marked `[x]` Complete, which was premature. Corrected by this verification: checkbox now `[ ]` annotated "pending: client rotation", traceability row now "Pending (rotation by client)". |
| SEC-02 | 03-01 | SATISFIED | Truth 2 |
| SEC-03 | 03-01 | SATISFIED | Truth 3 |
| SEC-04 | 03-02 | SATISFIED statically, image build NEEDS HUMAN | Truth 4 |

All four IDs appear in plan frontmatter (03-01: SEC-02, SEC-03; 03-02: SEC-01, SEC-04). No orphaned Phase 3 requirements.

### Anti-Patterns

No TBD/FIXME/XXX blockers found in the phase-modified code. Code review: WR-01..WR-04 fixed (03-REVIEW-FIX.md); WR-05 dispositioned as false positive (notify already guarded by `payhereReady`). Info: production start with a complete valid config was not run here (needs real SMTP/key file).

### Human Verification Required

1. **Rotate the PayHere sandbox secret (SEC-01).** Client rotates in the dashboard, updates server `.env`, restarts. Expected: old-secret signature rejected, new accepted. Why human: external account.
2. **Build and inspect the image (SEC-04).** `docker compose -f docker-compose.casaos.yml up -d --build`; `docker exec emm-website id` shows uid 1000; list `/app` and `/app/public`; curl the dot-paths. Why human: Docker unavailable here.
3. **Host prep and real production start.** One-time volume chown and key-file readability for uid 1000, then confirm clean start. Why human: host-specific.

### Gaps Summary

No code gaps. Phase is not `passed` because SC1 (rotation) is outside the codebase and SC4's runtime claim (non-root, image contents) was only verified statically. Do not mark SEC-01 complete until the client confirms rotation.

### Re-check note (digest refresh)

Covered files changed after the first report: Dockerfile (3960625, no recursive chown of /app), booking-api/server.js (f72b2ac static allowlist; phase 5 GET /api/config; phase 1 review fixes 30e8bca, 267d520). Re-checked, nothing regressed; status and score unchanged (human_needed, 2/4).

- SC2 holds: `NODE_ENV=production node booking-api/server.js` with an empty env (PORT=38123) names SITE_ORIGIN, API_BASE_URL, SMTP_URL, MAIL_FROM, CONTACT_TO, GOOGLE_SERVICE_ACCOUNT_JSON and exits 1.
- SC3 holds: `DEV_FAKE_CALENDAR=1` in production prints "DEV_FAKE_CALENDAR must not be set in production" and exits 1.
- SC4 static evidence holds: `USER node` before CMD; explicit COPY allowlist; `.dockerignore` excludes .git/.planning/.claude/.gsd/*.md/.env*/keys/tests; `dotfiles: 'deny'` retained; new `staticAllowlist` middleware (server.js:30-36, 205) 404s anything except root *.html, css/js/images, favicon.svg, robots.txt, sitemap.xml, covered by container.test.js.
- New Dockerfile ownership: `npm ci` runs as root so node_modules stays root-owned and world-readable (no recursive chown; asserted by container.test.js); `/data` is `chown node:node` before VOLUME; app runs as node. The server only writes to /data.
- `cd booking-api && npm test`: 221 pass, 0 fail.
- SC1 (rotation) and the image build/run check remain human_needed; nothing was built (no Docker).

---

_Verified: 2026-10-20 (re-checked 2026-10-20)_
_Verifier: Claude (gsd-verifier)_

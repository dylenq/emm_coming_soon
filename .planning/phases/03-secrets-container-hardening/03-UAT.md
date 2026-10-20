---
status: testing
phase: 03-secrets-container-hardening
source: [03-VERIFICATION.md]
started: 2026-10-20T08:00:00Z
updated: 2026-10-20T08:00:00Z
---

## Current Test

number: 1
name: Client rotates the PayHere sandbox secret
expected: |
  After the client rotates the secret in the PayHere dashboard and booking-api/.env is updated, a notify signed with the old secret is rejected (400) and one signed with the new secret is accepted.
awaiting: user response

## Tests

### 1. Client rotates the PayHere sandbox secret (SEC-01)
expected: After rotation and the .env update, a notify signed with the old secret is rejected and one signed with the new secret is accepted. Tracked in docs/CLIENT-ACTIONS.md.
result: [pending]

### 2. Build and inspect the container image (SEC-04)
expected: On a machine with Docker, `docker compose -f docker-compose.casaos.yml up --build` works. `docker exec emm-website id` shows uid 1000. /app/public holds only site files. /.git/config, /.planning/ROADMAP.md and /.claude/launch.json return non-200.
result: [pending]

### 3. Production start on the host after the one-time prep (SEC-02, SEC-04)
expected: After the booking-data volume chown and making google-sa.json readable by uid 1000 (see the docker-compose.casaos.yml header), the container starts cleanly with the real .env and logs no `config error:` lines.
result: [pending]

## Summary

total: 3
passed: 0
issues: 0
pending: 3
skipped: 0
blocked: 0

## Gaps

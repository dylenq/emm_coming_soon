# Client actions

Open items that need a person, not code. The Phase 5 launch checklist absorbs this list.

## Client

- [ ] **Rotate the PayHere sandbox merchant secret.** Owner: the client (owns the PayHere account). Status: open.
  The old value leaked in git history; see `.planning/phases/03-secrets-container-hardening/03-SECRET-EXPOSURE.md`.
  Generate a new secret in the PayHere dashboard, set `PAYHERE_MERCHANT_SECRET` in `booking-api/.env` on the server, restart the container.

## Operator / developer actions

- [ ] **One-time chown of the existing booking-data volume** before the first start of the non-root image (the volume was created root-owned). Confirm the name with `docker volume ls`:
  `docker run --rm -v emm-website_booking-data:/data alpine chown -R 1000:1000 /data`
  New volumes need nothing.
- [ ] **Make the key file readable by uid 1000 on the host.** `booking-api/google-sa.json` is bind-mounted read-only. If it is chmod 600 and owned by another uid, the production readability check exits 1. On the host only: `chown 1000 booking-api/google-sa.json` or `chmod 644 booking-api/google-sa.json`.

# Phase 3: Secret Exposure Record (SEC-01)

## What was exposed
A PayHere SANDBOX merchant secret, written as the value of `PAYHERE_MERCHANT_SECRET` in `booking-api/.env.example`.

## Where
- Introduced in commit `9a91c72` (2026-10-04), file `booking-api/.env.example`.
- Blanked in commit `3de7667` (2026-10-04, the next commit touching that file). It was present only in `9a91c72`.
- It is still present in git history, and in any clone or fork made on or after 2026-10-04 that includes `9a91c72`.

## Impact
Sandbox only; no live funds are involved. Someone holding the value could forge sandbox notify signatures for that merchant.

## Decision
No git history rewrite is done. Rotating the secret makes the old value useless, so a rewrite adds risk without benefit.

## What to rotate
The PayHere sandbox merchant secret, in the PayHere merchant dashboard (the client owns the account). Then update `PAYHERE_MERCHANT_SECRET` in `booking-api/.env` on the server and restart the container. Tracked on the client list in `docs/CLIENT-ACTIONS.md`.

## Verification status
Rotation cannot be verified by code. The criterion "the old value no longer works" is `human_needed`.

The value is not recorded anywhere in this repo, including this file.

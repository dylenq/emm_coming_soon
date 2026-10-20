---
phase: 04-content-cleanup-seo
plan: 02
subsystem: site-cleanup
tags: [cleanup, placeholders, legacy-wizard, minify]
requires: [04-01]
provides:
  - legacy booking wizard and fake-success handler removed from js/script.js and script.min.js
  - gallery and About placeholders removed with their CSS
affects: [phase-05-launch]
tech-stack:
  added: []
  patterns: [pinned ad hoc npx minify (terser@5, csso-cli@4), no root package.json]
key-files:
  created: [booking-api/cleanup.test.js]
  modified: [js/script.js, js/script.min.js, gallery.html, about.html, css/styles.css, css/styles.min.css]
decisions:
  - "Kept handleModalClick and its window-click binding: booking.js relies on it for backdrop close"
  - "Kept .story-content:not(:has(.story-image img)) rule: it gives the About story a single centered column (max-width 800px) now the image slot is gone"
status: complete
actuals:
  tokens: 40000
  tasks: 2
  commits: 3
plan_head_before: 8067c003b9645000c7886bda4880ca259f79ccbe
plan_head_after: 53b8a737a4d5c0497d182c0e3e6f68b91a3fd543
completed: 2026-10-20
---

# Phase 4 Plan 02: Content cleanup Summary

Dead booking wizard (and its fake "Booking request submitted successfully" path) removed from the site script, gallery and About placeholders deleted, both min files regenerated with pinned throwaway npx minifiers.

## Tasks
1. Wizard removal: RED c6a595f (cleanup.test.js), GREEN 8af0ac3 (script.js 890 -> ~656 lines; script.min.js 18281 -> 14303 bytes via terser@5)
2. Placeholders: 53b8a73 (gallery Coming Soon block, About empty story-image + TODO, `.content-placeholder` rules, `.story-image:not(:has(img))` selector; styles.min.css via csso-cli@4)

## Results
- Removed: globals, openBookingModal (script.js version), nextStep/prevStep/showStep/validateCurrentStep/resetBookingForm/updateBookingSummary/updateProgressIndicator/handleBookingFormSubmit, clearAllFieldErrors (only caller was resetBookingForm), modalTitle global, #preferred-date wiring.
- Kept: closeModal (minimal), handleModalClick, handleKeyboardEvents, showSuccessMessage, handleContactFormSubmit, validateEmail/Phone/showFieldError/clearFieldError (used by setupFormValidation). js/booking.js untouched.
- Placeholder sweep over root *.html (coming soon|todo|lorem|tbd|xxx|your .* here|placeholder, excluding placeholder= attributes): clean. The only hits were the legitimate footer line "Your journey to balance starts here." (left as real copy).
- About story text is now a single centered column (max-width 800px).
- sync.py idempotent (27 no-op on repeat). Full suite: 182/182 passing.
- Browser check of the live modal (open/Back/x/Escape/backdrop) and gallery/About rendering is left to the orchestrator's preview, per plan verification; not run here.

## Deviations from Plan
None - plan executed as written. The RED commit holds all seven cleanup tests at once (Tasks 1 and 2 share the file).

## Known Stubs
None.

## Threat Flags
None.

## Self-Check: PASSED

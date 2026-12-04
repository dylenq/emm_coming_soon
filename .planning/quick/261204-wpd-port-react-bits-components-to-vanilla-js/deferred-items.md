# Deferred items

- booking-api/booking-ui.test.js 'styles: booking.css styles the checked and focus-visible states of the choice cards and the Back link' fails: it expects #2f6f5e in css/booking.css, which uses var(--ink) since the earlier calm refresh. Pre-existing (fails on base commit fd41033 too), file untouched by quick-261204-wpd, out of scope.

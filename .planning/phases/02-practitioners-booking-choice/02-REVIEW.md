---
phase: 02-practitioners-booking-choice
reviewed: 2026-10-19T00:00:00Z
depth: standard
files_reviewed: 13
files_reviewed_list:
  - booking-api/booking-ui.test.js
  - booking-api/catalog.json
  - booking-api/catalog.test.js
  - booking-api/check-catalog.js
  - booking-api/check-catalog.test.js
  - booking-api/practitioners.js
  - booking-api/practitioners.test.js
  - booking-api/server.js
  - booking-api/server.test.js
  - booking-api/testkit.js
  - css/booking.css
  - js/booking.js
  - professionals.html
findings:
  critical: 0
  warning: 3
  info: 3
  total: 6
status: issues_found
---

# Phase 02: Code Review Report

**Reviewed:** 2026-10-19
**Depth:** standard
**Files Reviewed:** 13
**Status:** issues_found

## Summary

The server-side gate (`openSlots` -> `isOnlineBookable`) is sound. It sits before any calendar or PayHere call, it covers both GET /api/slots and POST /api/bookings, and it uses `Object.hasOwn` to block prototype names. `publicEntry` is an explicit whitelist that withholds sessions and prices when online booking is off. `inPersonUrl` enforces https, no credentials, no port and a doc.lk host, and it normalizes the href. The check-catalog report and the boot warnings print practitioner ids and field names only. All 139 tests in `booking-api` pass. I found no security vulnerabilities or data-loss paths. The findings below are client-side robustness and accessibility problems plus small quality items. The catalog data was reviewed by field name only. Four practitioners are flagged placeholder, so their Book buttons are hidden, which is the intended launch state.

## Warnings

### WR-01: Book button click is silent when the practitioner has no option

**File:** `js/booking.js:132-134` (`openBookingModal`), `js/booking.js:152-160` (`gateBookButtons`)
**Issue:** Until `gateBookButtons` resolves, or permanently if the first catalog fetch failed, a Book button for a practitioner with neither option is visible. Clicking it hits `if (!found || (!found.online && !found.inPerson)) return`, so the user gets no modal, no message and no focus change. If the catalog fetch fails, `openBookingModal` shows an alert. In this case the click does nothing. A user on a slow connection can click a button that then vanishes.
**Fix:** Give feedback instead of returning silently, for example:
```js
if (!found || (!found.online && !found.inPerson)) {
  alert("Sessions with this practitioner are not open for booking yet. Please contact us.")
  return
}
```
Alternatively, ship the buttons hidden by default in the HTML and reveal them in `gateBookButtons`.

### WR-02: The choice cards use `role="radio"` but behave as action buttons, with no radio keyboard model

**File:** `professionals.html:451-466`, `js/booking.js:114-123` (`chooseInPerson`)
**Issue:** The radiogroup cards are plain buttons. Each one is a tab stop, there is no arrow-key navigation, and no roving tabindex. Choosing a card immediately navigates, either to a different form step or to a new tab with the modal closed. Screen-reader users hear "radio, not checked" for an element that acts like a link or button. The `aria-checked="true"` set on the In person card in `chooseInPerson` is never observable, because the modal closes in the same tick. CLAUDE.md asks for ARIA to be kept correct on new UI.
**Fix:** Drop `role="radio"`, `aria-checked` and the radiogroup wrapper. Use ordinary buttons inside a `role="group"` with `aria-labelledby`. Alternatively, implement the full radio pattern: arrow keys, roving tabindex and a separate Continue button.

### WR-03: The legacy close paths (x, backdrop, Escape) leave booking.js state stale and drop focus

**File:** `js/booking.js:78-83` (`closeBookingModal`), `js/script.js:306` (`closeModal`)
**Issue:** `closeBookingModal` restores focus to `opener`, but the x button, backdrop and Escape still run script.js's `closeModal`. That function does neither focus restoration nor `slotRequest` invalidation. Keyboard users therefore lose their place on the page whenever they close the modal the usual way. A slot response that arrives after the modal is closed still writes into the hidden form, and `slot` stays set. The code comment says the legacy handlers "stay in place", so this is a known split. It does leave two inconsistent close behaviours.
**Fix:** Make booking.js own the close. For example, reassign `window.closeModal` in booking.js to call `closeBookingModal`, and have it also run `slotRequest += 1; slot = null`. Alternatively, add a `MutationObserver` or a hook on the modal's display change.

## Info

### IN-01: Practitioner name is not escaped in the generated markdown table

**File:** `booking-api/check-catalog.js:105`, `booking-api/check-catalog.js:114`
**Issue:** `r.name` and `r.id` go into the headings and the table row unescaped. A name containing `|` or a newline would break the table in the committed checklist. The input is trusted catalog data, so the risk is low.
**Fix:** Escape pipes and collapse whitespace when building cells, for example `String(n).replace(/\|/g, '\\|').replace(/\s+/g, ' ')`.

### IN-02: Hard-coded colours in the new booking CSS

**File:** `css/booking.css:426-432`
**Issue:** `#2f6f5e` is repeated six times. CLAUDE.md says to use the `:root` design tokens instead of literal values. The same applies to the existing `#b3261e` in the neighbouring rule.
**Fix:** Use the matching token from `css/styles.css`, or define one `--bk-accent` custom property in `booking.css` and reference it. The selected card has white text on that background, so re-check its contrast ratio against WCAG AA.

### IN-03: `usableCalendar` accepts any `x@y` string that does not start with "replace"

**File:** `booking-api/practitioners.js:138-152`
**Issue:** A typo such as a missing domain suffix, or a not-yet-shared calendar ID without a `placeholder` flag, becomes "bookable" and is published. The first failure is then a 502 "Calendar unavailable" at slot time, not at boot. This is by design because sharing is verified in the launch checklist, but nothing at boot or in the report detects it.
**Fix:** Optional hardening: tighten `CALENDAR_RE` to require a dot in the domain part (`/^[^@\s]+@[^@\s]+\.[^@\s]+$/`). Also consider a one-off authenticated `freeBusy` probe in check-catalog behind a flag.

---

_Reviewed: 2026-10-19_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_

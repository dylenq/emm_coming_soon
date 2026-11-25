---
quick_id: 261125-mot
status: complete
---

# Summary

All ten motion rules are applied in one CSS block, and the reduced-motion fallbacks switch them off. Dark mode is lifted to a #1b1b1c charcoal. Verified locally:
- desktop dark: the dropdown opens in 250ms from 0.95 with rows 30ms apart, and closes in 150ms
- the booking modal pops in and its rows stagger
- the mobile menu rows stagger
- no overflow and no console errors

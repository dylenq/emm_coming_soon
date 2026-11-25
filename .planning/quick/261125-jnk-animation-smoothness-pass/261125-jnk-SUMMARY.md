---
quick_id: 261125-jnk
status: complete
---

# Summary

All fixes applied. Verified locally:
- no running transition animates layout, box-shadow or filter
- html gets js-motion and fonts-ready, and the hero animation runs after the fonts load
- card hover animates only transform and border-color
- nav blur is 12px
- no console errors

Not measured: frame times. The browser pane was hidden, which throttles rendering.

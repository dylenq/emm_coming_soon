---
quick_id: 261125-pzt
status: complete
---

# Summary

Implemented as planned.
Verified:
- the minified CSS keeps the transition rules
- clicking a hero button on the home page sets --vt-x/--vt-y on the next page (57%/78% for "Book Consultation")
- no console errors

Not verified: the animation itself. The browser pane was hidden, and browsers skip view transitions in hidden documents. Supported in Chrome/Edge 126+ and Safari 18.2+; Firefox navigates without the effect.

---
quick_id: 261125-mot
mode: quick
---

# Quick 261125-mot: 10 motion rules + lighter dark mode

User brief: apply ten UI motion tips (stagger list rows; dropdowns in 250ms; shorter exits; popovers start at 0.95; squash & stretch; anticipation; follow-through; move in arcs; ease-in-out for moves; no bounce on everyday UI). Dark mode is too dark.

## Task 1: Motion layer
- files: css/styles.css, css/styles.min.css
- action: append a "Motion rules" block with enter/exit/move easings and durations (250/150/280ms). Dropdown, mobile menu and booking modal pop from 0.95. Rows stagger in the dropdown, mobile menu and booking lists. Hero and rows move on a curved path. Button press dips and squashes. Icons trail their card or button. No easing curve overshoots 1.

## Task 2: Lighter dark mode
- action: dark paper #0b0b0b -> #1b1b1c, raised #242426, lines and text adjusted; dark theme-color #1b1b1c; cache-bust v=20261125b.

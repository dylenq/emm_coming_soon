---
phase: quick-261204-wpd
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - js/script.js
  - js/aurora.js
  - css/styles.css
  - css/styles.min.css
  - js/script.min.js
  - index.html
  - about.html
  - .claude/CLAUDE.md
  - .planning/quick/261204-wpd-port-react-bits-components-to-vanilla-js/verify-reactbits.mjs
autonomous: true
requirements: [QUICK-261204-wpd]
estimate:
  tokens: 90000
  raw_tokens: 60000
  tasks: 3
  confidence: low
must_haves:
  truths:
    - "Hero and page-header h1 animate word by word (opacity, blur, translateY) after fonts are ready; section titles do the same on scroll into view; heading keeps full text in aria-label and the hero em survives"
    - "Listed card grids, timeline/target/benefit/faq items, cta-content, contact-grid children and section headers fade up once when scrolled into view, staggered 60ms capped at 6 steps; everything is visible with JS off, with reduced motion, or without IntersectionObserver"
    - "Hovering a spotlight card moves --rb-x/--rb-y and draws a radial ink gradient; no spotlight span is added on touch or coarse pointers"
    - "The 500+ on about.html counts up from 0 once in view and shows 500+ immediately under reduced motion or JS off"
    - "index.html has a WebGL2 SoftAurora canvas (sage #7fb7a6 and sand #e9d8b4) behind .hero-content, paused off-screen or when the tab is hidden, single static frame under reduced motion, plain hero when WebGL2 or JS is missing; hero text stays at least 4.5:1 in both schemes"
    - "LogoLoop, booking modal, js/booking*.js, nav/footer partials and booking-api are untouched"
  artifacts:
    - "js/script.js defines setupBlurText, setupScrollReveal, setupSpotlightCards, setupCountUp, called from the DOMContentLoaded block"
    - "js/aurora.js exists and is referenced only by index.html"
    - "css/styles.min.css and js/script.min.js regenerated; all 27 root pages reference ?v=20261204b"
    - ".claude/CLAUDE.md records the new conventions"
  key_links:
    - "CSS hidden start states are scoped to .js-motion inside prefers-reduced-motion: no-preference; JS only adds the classes that start animations"
    - "setupSpotlightCards injects span.rb-spotlight because the card ::after already carries the hover shadow"
---

<objective>
Port React Bits BlurText, AnimatedContent/FadeContent, SpotlightCard, CountUp and SoftAurora to dependency-free vanilla JS site-wide, exactly as in the user-approved design (every decision locked; do not add, drop or re-scope components).
Output: four setup functions in js/script.js, new React Bits CSS section, js/aurora.js, about.html count-up span, index.html aurora script tag, rebuilt min files, cache-bust to 20261204b, CLAUDE.md conventions, Playwright verify script.
Reference (read-only data, React/gsap/motion; port to vanilla, do not copy imports): /private/tmp/claude-501/s/216736060074/scratchpad/rb/ files BlurText__BlurText.jsx, AnimatedContent__AnimatedContent.jsx, FadeContent__FadeContent.jsx, SpotlightCard__SpotlightCard.jsx and .css, CountUp__CountUp.jsx, SoftAurora__SoftAurora.jsx and .css.
Approved design: /Users/dylenquyn/.claude-account2/plans/use-reactbits-on-the-hashed-moler-of-18344e4f-3d09-44f4-81ac-60f39e95af04.md
</objective>

<execution_context>
@~/.claude/gsd-core/workflows/execute-plan.md
@~/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@.claude/CLAUDE.md
@css/styles.css
@js/script.js
@.planning/quick/261204-v4f-port-react-bits-logoloop-behaviour-to-th/261204-v4f-PLAN.md
@.planning/quick/261204-v4f-port-react-bits-logoloop-behaviour-to-th/verify-logoloop.mjs

Facts (confirm line numbers, do not re-explore): js/script.js DOMContentLoaded init block lines 11-21; setupLogoLoop() 26-177 is the model (closure controllers, live matchMedia reduced-motion gate at 30 and 172-176, IntersectionObserver + visibilitychange pausing); setupAnimations() ~685 is an empty stub whose comment forbids scroll fade-ins (rewrite it). css/styles.css: tokens --paper/--ink/--line/--accent, --ease-enter/--ease-exit/--ease-move, --dur-enter/--dur-exit/--dur-move (~3591); hero entrance `.hero-content > *` emm-rise (~3225) with `.js-motion:not(.fonts-ready)` pause and `.vt-arrival` skip (~3952); card hover shadow via `::after` on the card classes (~3908-3950); motion-rules comment ~3583; reduced-motion blocks at 2442, 3560, 3806, 3886; dark mode only via prefers-color-scheme at 2891; global grayscale(1) on img/video ~2938. Every page: inline head script adds `.js-motion` and `.fonts-ready` to html; loads css/styles.min.css?v=20261204a and js/script.min.js?v=20261204a (defer). Browser JS style: no semicolons, double quotes, 2-space indent.
</context>

<tasks>

<task type="tracer">
  <name>Task 1: script.js and styles.css ports (BlurText, scroll reveal, SpotlightCard, CountUp) plus about.html span</name>
  <files>js/script.js, css/styles.css, about.html</files>
  <action>
Read the BlurText, AnimatedContent, FadeContent, SpotlightCard and CountUp reference files first. Add four functions to js/script.js, in the setupLogoLoop style (closures, no semicolons, double quotes, 2-space indent, one comment header each), and call them from the DOMContentLoaded block at lines 11-21. Share one `motionOK()` helper that reads the live `matchMedia("(prefers-reduced-motion: reduce)")` as setupLogoLoop does at lines 30 and 172-176. Rewrite the setupAnimations() comment (~685) to record that scroll reveals now live in setupScrollReveal.

setupBlurText(): targets `.hero h1` and `.page-header h1` on load, `.section-title` when scrolled into view. Walk child nodes so nested `<em>` survives; split text nodes into words wrapped in `span.rb-word` with aria-hidden, put the original text in aria-label on the heading, and keep a space between words. Animate each word with WAAPI: opacity 0 to 1, `filter: blur(8px)` to blur(0), translateY(10px) to 0, duration from `--dur-enter`, easing `--ease-enter` (read via getComputedStyle), 60ms stagger, fill backwards. Wait for `.fonts-ready` on the html element before starting. On `.vt-arrival` delay the h1 animation 360ms so it does not overlap the page zoom. Skip the whole function when motionOK() is false.

setupScrollReveal(): a single IntersectionObserver, threshold 0.15, reveal once then unobserve. Targets: `.section-header`, the children of the card grids (the grid containers holding `.service-preview-card`, `.feature-card`, `.about-card`, `.value-card`, `.package-card`, `.professional-card`, `.service-card`), `.timeline-item`, `.target-item`, `.benefit-item`, `.faq-item`, `.cta-content`, `.contact-grid > *`. Mark targets `.rb-reveal`; reveal adds `.rb-in`; grid children get `--rb-i` = index capped at 5 (60ms stagger via calc). Elements already in the viewport at load reveal immediately. Fail-safe: if IntersectionObserver is missing, or motionOK() is false, add `.rb-in` to everything straight away; also reveal any target containing or contained by the `location.hash` element, and on `hashchange`. Add `.rb-reveal` only when motion is allowed so JS-off pages are never hidden.

setupSpotlightCards(): only under `matchMedia("(hover: hover) and (pointer: fine)")`. Inject one `span.rb-spotlight` (aria-hidden, pointer-events none) as the first child of each of `.service-preview-card, .feature-card, .about-card, .value-card, .package-card, .professional-card, .service-card`, because their `::after` already carries the hover shadow. One delegated, rAF-throttled `pointermove` on document sets `--rb-x` and `--rb-y` (px relative to the card) on the card under the pointer. Ensure card content stays above the span (position and z-index as needed) without changing card layout.

setupCountUp(): finds `[data-countup]`, parses the leading number from its text (keep the suffix), on first intersection counts from 0 with rAF for about 1200ms, ease-out, formatting with `Intl.NumberFormat`. Real value stays in the HTML. Skip when motionOK() is false.

about.html: at line ~288 change the "500+" text to `<span data-countup>500+</span>` and nothing else on the page.

css/styles.css: add a "React Bits ports" section after the existing motion tokens. Contents: `.rb-word` (display inline-block, white-space pre-wrap handling so spacing is kept); `.rb-reveal` hidden start state and `.rb-in` keyframe (opacity 0 to 1, translateY(20px) to 0, `--dur-enter`, `--ease-enter`, `backwards` fill so existing card hover transforms still apply, delay `calc(var(--rb-i, 0) * 60ms)`); `.rb-spotlight` (absolute inset 0, inherit border-radius, pointer-events none, opacity 0, transition opacity var(--dur-enter), background radial-gradient at var(--rb-x) var(--rb-y) from `--ink` at low alpha via color-mix, so it works in both colour schemes; opacity 1 on card hover). Every hidden start state is scoped `.js-motion` inside `@media (prefers-reduced-motion: no-preference)`. Remove the hero h1 from the `emm-rise` rule at ~3225 (other hero children keep it) and hide hero h1 words until started via the same scoped gate. Extend the reduced-motion blocks so nothing is hidden and no animation runs. Rewrite the motion-rules comment (~3583) to record the three overturned rules: scroll reveals allowed, `filter: blur` may animate, hero gets a coloured aurora; all else stays (no bounce, tokens, reduced motion, page complete with JS off). Use `:root` tokens, no literal durations or easings.

Out of scope, do not add: SplitText, other React Bits components, changes to LogoLoop, booking, nav or footer partials.
  </action>
  <verify>
    <automated>node --check js/script.js && grep -c 'setupBlurText\|setupScrollReveal\|setupSpotlightCards\|setupCountUp' js/script.js | grep -qvx 0 && grep -q 'data-countup' about.html && grep -q 'rb-spotlight' css/styles.css && grep -q 'rb-reveal' css/styles.css</automated>
  </verify>
  <done>js/script.js parses; four setup functions are called on DOMContentLoaded; about.html carries the data-countup span; CSS section with gated start states exists; hero h1 no longer in emm-rise; motion-rules comment rewritten. Committed as `feat(quick-261204-wpd): port BlurText, scroll reveal, SpotlightCard, CountUp` staging only js/script.js css/styles.css about.html.</done>
</task>

<task type="auto">
  <name>Task 2: SoftAurora hero (js/aurora.js, hero CSS, index.html tag)</name>
  <files>js/aurora.js, css/styles.css, index.html</files>
  <action>
Read SoftAurora__SoftAurora.jsx and .css. Create js/aurora.js as a standalone dependency-free script (same style rules; one IIFE) porting the raw WebGL2 fragment shader and its uniforms. It creates a canvas `.hero-aurora` (aria-hidden, absolutely positioned behind `.hero-content`) inside `.hero`, obtains a `webgl2` context, and returns silently (plain hero stays) if there is no WebGL2 or no `.hero`. Two colours: sage `#7fb7a6` and sand `#e9d8b4`; feed `uLightMode` from the live `(prefers-color-scheme: dark)` query (react to change) with separate light and dark opacity so the aurora is the only colour on the site. DPR capped at 1.5, resize via ResizeObserver. rAF loop pauses when the hero is off-screen (IntersectionObserver) or `document.visibilityState` is hidden, resetting the time base on resume. Under reduced motion (live matchMedia, handle change) render exactly one static frame and run no rAF loop. Handle `webglcontextlost` by hiding the canvas.

css/styles.css: `.hero` needs `position: relative; isolation: isolate` if not already; `.hero-aurora` fills the hero, z-index below content, pointer-events none; a `--paper` scrim (pseudo-element or gradient layer over the canvas, behind the text) sized so hero text keeps at least 4.5:1 contrast against the aurora in both colour schemes. Add the canvas rule only in the React Bits section; if the canvas needs a fade-in, scope it `.js-motion` inside the no-preference media query. Images keep the global grayscale(1); do not touch it.

index.html: add `<script src="js/aurora.js?v=20261204a" defer></script>` before the existing script tag at the end of body. No other page references it.
  </action>
  <verify>
    <automated>node --check js/aurora.js && grep -q 'aurora.js' index.html && ! grep -l 'aurora.js' *.html | grep -v '^index.html$' | grep -q . && grep -q 'hero-aurora' css/styles.css</automated>
  </verify>
  <done>js/aurora.js parses and is referenced only by index.html; hero-aurora and scrim CSS exist. Committed as `feat(quick-261204-wpd): add SoftAurora hero canvas` staging only js/aurora.js css/styles.css index.html.</done>
</task>

<task type="auto">
  <name>Task 3: Minify, cache-bust, CLAUDE.md conventions, Playwright verification</name>
  <files>css/styles.min.css, js/script.min.js, .claude/CLAUDE.md, .planning/quick/261204-wpd-port-react-bits-components-to-vanilla-js/verify-reactbits.mjs, index.html, about.html</files>
  <action>
Rebuild min assets: `npx csso-cli css/styles.css -o css/styles.min.css` and `npx terser js/script.js -c -m -o js/script.min.js`. js/aurora.js is served unminified. Bump `?v=20261204a` to `?v=20261204b` in all 27 root *.html pages (macOS `sed -i ''`, including the aurora.js tag in index.html) and confirm no root html still contains the old string. Do not touch `_partials` unless they contain it.

.claude/CLAUDE.md: append (Edit, not rewrite) the new conventions: effects attach by selector from setup* functions in js/script.js, so pages need no markup beyond `data-countup` on a counted number; the aurora is index-only via js/aurora.js; hidden start states are `.js-motion` plus no-preference only; the three overturned motion rules (scroll reveals, animated blur, hero aurora). The file already has an unrelated uncommitted hunk; leave it, it may ride along in the commit.

Write .planning/quick/261204-wpd-port-react-bits-components-to-vanilla-js/verify-reactbits.mjs, a Node ESM script modelled on the verify-logoloop.mjs pattern from the previous quick task (playwright via `NODE_PATH=$(npm root -g)`, serves the repo root with `python3 -m http.server` started and killed by the script, one pass/fail line per check, exit non-zero on any failure). Pages: index, about, services, service-counselling, professionals, faq, contact. Checks: (a) 1440px and 375px, light and dark: no console or page errors; after scrolling to the bottom every `.rb-reveal` element has computed opacity 1; headings keep full text in aria-label; hero `<em>` still present. (b) reducedMotion "reduce": no `.rb-reveal` elements hidden at load, `document.getAnimations()` empty, aurora canvas draws a single frame (frame counter or pixel sample stable over 500ms), about count-up reads "500+" immediately. (c) JS disabled (javaScriptEnabled false): all content visible, no canvas, layout unchanged (scrollWidth not larger than innerWidth). (d) Hover on a card moves `--rb-x`/`--rb-y`; touch emulation (hasTouch, isMobile) adds no `.rb-spotlight`. (e) Hero text contrast against the aurora at least 4.5:1 in both schemes, sampling canvas pixels behind the hero text (compose with the scrim) against the computed text colour. (f) Booking modal on professionals.html still opens and lists slots (start booking-api with `DEV_FAKE_CALENDAR=1` if the existing modal needs it; check how the page loads slots first), and `cd booking-api && npm test` still passes. (g) Save screenshots of the home hero in light and dark to the quick task folder (screenshots only, no report files).

Run the script, fix any defect it finds in Tasks 1-2 source (regenerate min files after every source change), re-run until exit 0. Visually inspect the two hero screenshots for aurora colours and legibility. Commit in two steps staging explicit paths only (never `git add -A` or `.`): first `chore(quick-261204-wpd): rebuild min assets and bump cache-bust to 20261204b` with css/styles.min.css, js/script.min.js, the 27 root html files and .claude/CLAUDE.md; then `docs(quick-261204-wpd): plan, verify script and summary` with the quick task folder. No Co-Authored-By trailer, no Claude credit, default git author. Leave `.claude/CLAUDE.md`'s other state, `.planning/config.json`, `.gsd/`, `.planning/milestone.lock`, `.planning/state.json` alone. Rebuild the knowledge graph afterwards with /gsd-graphify.
  </action>
  <verify>
    <automated>NODE_PATH=$(npm root -g) node .planning/quick/261204-wpd-port-react-bits-components-to-vanilla-js/verify-reactbits.mjs && ! grep -l '20261204a' *.html && grep -q 'setupBlurText\|rb-word' js/script.min.js && (cd booking-api && npm test)</automated>
  </verify>
  <done>Verify script exits 0 covering every item in the Verification list; min files regenerated; no root page references 20261204a; CLAUDE.md updated; commits made with explicit paths and no Claude attribution.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| none new | Static client-side markup, CSS and JS; no user input, network, storage or dependencies cross a boundary |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-quick-01 | D | aurora.js rAF and WebGL loop | low | mitigate | IntersectionObserver and visibilitychange pause the loop, DPR capped at 1.5, one static frame under reduced motion, hide canvas on context loss |
| T-quick-02 | T | BlurText word splitting | low | mitigate | Build nodes with createElement and textContent only; never innerHTML with page text |
| T-quick-03 | D | Hidden reveal states strand content | low | mitigate | Gate hidden states on .js-motion plus no-preference; no IntersectionObserver, hash targets and reduced motion reveal everything |
| T-quick-SC | Tampering | npm installs | low | accept | No dependencies added; csso-cli and terser run through npx as already documented |
</threat_model>

<verification>
verify-reactbits.mjs passes; `node --check js/script.js js/aurora.js`; min files regenerated; no `20261204a` left in root html; `cd booking-api && npm test` passes; LogoLoop, booking files and partials show no diff.
</verification>

<success_criteria>
All five React Bits ports behave as specified in light and dark, at 1440px and 375px, degrade to a complete static page with JS off, reduced motion or no WebGL2, hero text meets AA over the aurora, and the verification script passes.
</success_criteria>

<output>
Create `.planning/quick/261204-wpd-port-react-bits-components-to-vanilla-js/261204-wpd-SUMMARY.md` when done
</output>

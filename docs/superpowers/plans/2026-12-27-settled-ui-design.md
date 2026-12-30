# Settled UI/UX Design Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Apply the approved UI/UX settlement — fix the fan-arc geometry and accessibility defects, then turn Business challenges into a calm tap-to-select diagnostic — without changing existing copy, IDs, or CTA destinations.

**Architecture:** Static HTML/CSS/JS with progressive enhancement. Pure arc geometry moves to `js/services-arc.js` (`window.ServicesArc`: `computeArcLayout`, `solveArcGeometry`, `getArcCardBounds`, `buildGuidePath`) so bounds, glide, and guide math are testable in Node and verified against real DOM rects in headless Chromium. Each interactive surface gets one small `DOMContentLoaded` controller; JS writes only CSS custom properties, ARIA state, and measured stage height.

**Tech Stack:** Vanilla HTML5, CSS custom properties, ES2020+ JavaScript, Node `node:test` / `node:assert/strict` / `node:vm`, headless Chromium over CDP (built-in `fetch` + `WebSocket`, no packages) for geometry/behavior tests, auto-skipped when no browser binary exists.

**Spec:** `docs/superpowers/specs/2026-12-27-settled-ui-design.md`

## Global Constraints

- Static site: no build step, no npm dependencies, no new libraries.
- Keep all service copy, `#service-*` IDs, footer anchors, and all existing CTA destinations unchanged (including the 12 `href="#contact"` links, 4 of which are in Business challenges).
- Arc at `>= 900px`; `< 900px` keeps 1/2-column grid fallback with project-style hover polish.
- `prefers-reduced-motion: reduce` disables transitions and glide; toggling the media query mid-session updates behavior. Light and dark themes both work.
- No horizontal scroll-snap on the arc, no wheel hijacking, no wrapping/teleporting cards, no rotating ring.
- All content readable and all anchors functional with JavaScript disabled (arc markup falls back to grid without `.js`).

## Review Focus (folded whole-branch review findings)

| Input / condition | Expected behavior | Owning test |
| --- | --- | --- |
| 900–1920px viewports, every focus index | Rotated + scale/lift card bounding rects stay inside stage and viewport; adjacent overlap stays slight (≤ ~35%); no NaN | `test('computed layout keeps moved cards inside bounds at all widths')`, browser `geometry sweep` (Task 1) |
| Footer `#service-*` anchor click | Scrolls to final (post-glide) card position below navbar and moves DOM focus to the card | `test('anchor navigation focuses matching service card')`, browser `anchor focus` (Task 1) |
| Hover/focus on an earlier card while a later card is active | Hovered/focused card paints above active card (z 30 > 20) and active lift yields so only one card lifts | static CSS tests + browser `hover stacking` (Task 1) |
| Touch tablet `>= 900px` | Tapping a card does not leave a stuck `:hover` lift (`@media (hover: hover)` gate) | `test('arc hover is gated behind hover capability')` (Task 1) |
| Keyboard tab order in Services | Region (tabindex 0), ‹ › buttons, CTA links, footer anchors are tab stops; cards are `tabindex="-1"`; live status announces focus | `test('arc has semantic tab stops and a live focus status')` (Task 1) |
| JavaScript disabled | Services stays a readable grid; Business challenge cards show no inert buttons; all `#contact` links work | `test('diagnostic buttons are semantic and progressive enhancement')` + browser no-JS check (Tasks 1–2) |
| Selecting a, then b, then b again | Single selection; live recommendation matches selection; deselect restores neutral prompt | browser `diagnostic flow` + static tests (Task 2) |
| Repeated focus/resize | Reads batched before writes; stage height covers rotated/scaled card extents | `test('arc render batches layout reads before style writes')` (Task 1) |

---

### Task 1: Fan-arc geometry fix and UX polish

**Files:**
- Create: `js/services-arc.js`
- Modify: `index.html`, `css/style.css`, `js/main.js`
- Test: `tests/services-arc.test.mjs`, `tests/browser-services.test.mjs` (new)

**Interfaces:**
- Consumes: existing `.services-arc`, `.services-arc-stage`, `.service-card`, `.services-arc-guide`, `[data-arc-step]`, anchor handler.
- Produces:
  - `js/services-arc.js` exposing `window.ServicesArc = { computeArcLayout, solveArcGeometry, getArcCardBounds, buildGuidePath }`.
    - `computeArcLayout(count, { radius=1000, stepDeg=10, glideFactor=0.18, rotationFactor=0.5, focusIndex=(count-1)/2 })` → `[{ x, y, rotation }]` (unchanged shape).
    - `solveArcGeometry({ count, stageWidth, cardWidth, cardHeight, padding=8, radiusFactor=0.9, minRadius=760, minOverlap=20, maxOverlap=60, rotationFactor=0.5, glideFactor=0.18, scale=1.025, lift=10.5, originY=0.85 })` → `{ radius, stepDeg, rotationFactor, glideFactor, offsetY, bounds: { minX, maxX, minY, maxY } }`, where `bounds` covers all `focusIndex` values and both card states (rotated unscaled; straightened scaled+lifted), and `stepDeg` is the largest angle that keeps bounds within `stageWidth/2 - padding` while spacing adjacent centers `>= cardWidth - maxOverlap`, capped so spacing `<= cardWidth - minOverlap`.
    - `getArcCardBounds(slot, { cardWidth, cardHeight, rotation, state, originY=0.85, scale=1.025, lift=10.5 })` → `{ left, right, top, bottom }` in stage coords (x from stage center, y from stage top).
    - `buildGuidePath({ stageWidth, cardHeight, radius, stepDeg, glideFactor, focusIndex, count, gap=12, offsetY=0 })` → SVG path `d` string tracing sampled arc below card bottoms (`y = offsetY + cardHeight + gap + radius*(1-cos θ)`), clipped to `[0, stageWidth]`.
  - `index.html`: `<script src="/js/services-arc.js"></script>` before main.js; cards `tabindex="-1"`; guide SVG without `<circle>` and without hardcoded `viewBox`/path; `<p class="services-arc-status sr-only" aria-live="polite"></p>` in `.services-arc`; indentation corrected.
  - `js/main.js`: `.js` on `<html>` set unconditionally at start of `DOMContentLoaded`; `renderServicesArc()` batches reads → writes, uses `solveArcGeometry` + `buildGuidePath`, sets stage height from all-focus bounds, updates live status; anchor handler scrolls to final active-card bounds and calls `target.focus({ preventScroll: true })` for service cards; reduced-motion listener toggles `.is-instant` and updates `prefersReducedMotion`.
  - `css/style.css`: `.sr-only` utility; arc geometry gated behind `.js`; card width `clamp(12rem, 20vw, 17.5rem)`; `touch-action: manipulation`; hover rules inside `@media (hover: hover)` with `z-index: 30`; `.is-active` `z-index: 20`; active lift suppressed via `.services-arc:hover .service-card.is-active:not(:hover)` and `:focus-within` analog; guide fills stage (`inset: 0`, `width/height: 100%`), no circle rules; reduced-motion override covers `.services-arc .service-card` and `.services-arc.is-instant .service-card`.

- [x] **Step 1: Write failing static/unit tests**

Update `tests/services-arc.test.mjs`:
- Point `loadComputeArcLayout` at `js/services-arc.js` (vm-load the whole file, read `ServicesArc.computeArcLayout`).
- Add `solveArcGeometry` tests: at `stageWidth=846, cardWidth=192, cardHeight=520`, `count=4`: for every `focusIndex` and every card, transformed bounds fit `|x| <= stageWidth/2 - padding`; adjacent spacing within `[cardWidth - maxOverlap, cardWidth - minOverlap]` for default focus and `>= cardWidth - maxOverlap` at extremes; no NaN; `bounds.maxY` finite and `>= cardHeight`.
- Add guide test: `buildGuidePath` returns a `M ...` string with all coordinates finite and within `[0, stageWidth]`.
- Update markup tests: cards have `tabindex="-1"` and not `tabindex="0"`; `.services-arc-status[aria-live="polite"]` exists; guide SVG has no `<circle`; `<script src="/js/services-arc.js">` precedes main.js; relocated `data-reveal` expectations unchanged.
- Update CSS tests: `.js .services-arc .service-card` absolute positioning; `.js` gating for guide/stage; `@media (hover: hover)` contains `.services-arc .service-card:hover` with `z-index: 30`; `.services-arc:hover .service-card.is-active:not(:hover)` exists; `touch-action: manipulation` in arc card rule; `.sr-only` exists; guide has no fixed 150px height.
- Add JS tests: `.js` class added unconditionally (`documentElement.classList.add('js')`); anchor handler calls `target.focus({ preventScroll: true })` for service cards and computes scroll from final card bounds; reduced-motion change listener toggles `is-instant`; `renderServicesArc` reads before writes; live status `textContent` updated.
- Keep the existing geometry symmetry/glide tests passing with `glideFactor` default 0.18.

- [x] **Step 2: Run tests to verify RED**

Run: `node --test tests/services-arc.test.mjs`
Expected: new tests fail (missing `js/services-arc.js`, old markup/CSS/JS); existing 4 pass/fail only due to loader moving.

- [x] **Step 3: Implement geometry module, markup, styles, controller**

Create `js/services-arc.js` with the four pure functions. Implement solver as binary search over `stepDeg` in `[0, maxStep=20]` (60 iterations or 0.05° steps) checking `getArcCardBounds` for every focus index and both states and spacing bounds; derive `radius = Math.max(minRadius, stageWidth * radiusFactor)`. Update `index.html`, `css/style.css`, `js/main.js` per Interfaces. In `renderServicesArc`:
1. gather `stageWidth`, card widths/heights, titles (reads only);
2. `solveArcGeometry`, `computeArcLayout` for current focus;
3. write custom properties (`--arc-z` = `10 - Math.abs(i - focus)`), classes, `aria-current`;
4. write stage `height = Math.ceil(bounds.maxY + 20)`, guide `viewBox`/`d`, live status text (`Focused: <h3 text>`);
5. below 900px or non-`.js` unsupported path: clear props/classes/status/guide/stage height.

Anchor handler: when target is a `.service-card`, call `setServicesArcFocus(index)` first, compute `targetTop` from `stage.getBoundingClientRect().top + window.scrollY + arcLastGeometryForCard.top - (navOffset + 12)` (fallback to rect when below 900px/no arc), then `target.focus({ preventScroll: true })`.

- [x] **Step 4: Run static tests + syntax check**

Run: `node --check js/services-arc.js && node --check js/main.js && node --test tests/services-arc.test.mjs`
Expected: all pass.

- [x] **Step 5: Write browser-backed tests and verify geometry/focus/hover**

Create `tests/browser-services.test.mjs` (node:test; skip if `CHROME_PATH` / cached `chrome-headless-shell` not found and `firefox` unavailable):
- Serve repo root via `node:http` on ephemeral port.
- Launch headless Chromium with `--headless --no-sandbox --disable-gpu --remote-debugging-port=<ephemeral>`; connect CDP via `fetch` + `WebSocket`; set viewport via `Emulation.setDeviceMetricsOverride`; navigate; wait for load + 2 rAFs.
- For widths 900, 1024, 1440, 1920 and focus indices 0–3 (drive via `services-arc` keydown ArrowRight / clicking cards): assert every card's `getBoundingClientRect()` lies inside its stage rect (±1px) and viewport, adjacent overlap ≤ 35% of card width, no NaN in computed `translate`/`rotate`, stage height covers all card bottoms.
- Anchor: click footer `a[href="#service-consulting"]`; wait 750ms; assert `document.activeElement.id === 'service-consulting'`, card rect top `>=` navbar bottom and `<=` navbar bottom + 40.
- Hover stacking: focus card 3, dispatch `Input.dispatchMouseEvent` mouseMoved to card 0 center; assert computed `z-index` card 0 > card 3 and card 3 has no active lift (`transform` none / scale 1) — one lifted card.
- Reduced motion: `Emulation.setEmulatedMedia` features `prefers-reduced-motion: reduce`, reload; assert `.services-arc.is-instant` and computed transition duration on a card is `0s` (or ≤ 0.001s).
- No-JS: reload with `Emulation.setScriptExecutionDisabled` true; assert `.services-arc-stage` computed `display: grid` at 1440px and guide/controls hidden.

- [x] **Step 6: Run tests, commit**

Run: `node --test tests/services-arc.test.mjs tests/browser-services.test.mjs`
Expected: all pass.

```bash
git add js/services-arc.js index.html css/style.css js/main.js tests/services-arc.test.mjs tests/browser-services.test.mjs
git commit -m "Fix services arc geometry, bounds, focus and accessibility"
```

---

### Task 2: Business challenges diagnostic

**Files:**
- Modify: `index.html`, `css/style.css`, `js/main.js`
- Test: `tests/challenges.test.mjs` (new), extend `tests/browser-challenges.test.mjs` or reuse CDP helper in `tests/helpers/cdp.mjs`

**Interfaces:**
- Consumes: `.js` class on `<html>`, existing anchor handler, `#service-websites`, `#service-software`, `#service-support`, `#service-consulting`.
- Produces: `.business-problem-select` buttons inside each `.business-problem h3` with `aria-pressed` and `aria-controls="challenge-recommendation"`; `#challenge-recommendation` live panel with `#challenge-recommendation-name` and `#challenge-recommendation-link`; `CHALLENGE_SERVICES` 4-entry mapping in card order; `setChallengeSelection(index)` (`0..3` or `null`).

- [x] **Step 1: Write failing tests in `tests/challenges.test.mjs`**

Assertions:
- 4 `.business-problem` articles, 12 `href="#contact"` unchanged, `#challenge-recommendation[aria-live="polite"]`.
- 4 `.business-problem-select` `<button type="button" ... aria-pressed="false" aria-controls="challenge-recommendation">` inside `<h3>`, with number `01`–`04`.
- Buttons/panel hidden by default and revealed under `.js` (progressive enhancement).
- `CHALLENGE_SERVICES` maps card order to `#service-websites`, `#service-software`, `#service-support`, `#service-consulting` with exact service names from `index.html`.
- `setChallengeSelection` toggles `aria-pressed`, `.is-selected`, prompt/result `hidden`, updates name + link.
- Selected style uses `var(--primary)` / `var(--primary-soft)`; reduced-motion transitions covered.

- [x] **Step 2: Run tests to verify RED**

Run: `node --test tests/challenges.test.mjs` → FAIL.

- [x] **Step 3: Implement diagnostic markup, styles, controller**

Markup: wrap existing `h3` text in the select button with `<span class="problem-index" aria-hidden="true">01</span>` + existing text + `<span class="problem-check" aria-hidden="true"></span>`; add recommendation panel after `.business-problems`: prompt paragraph + result paragraph (`hidden` default) with `Starting point: <strong id="challenge-recommendation-name"></strong>` and `<a href="#service-websites" id="challenge-recommendation-link">See the service <i class="fas fa-arrow-right" aria-hidden="true"></i></a>`.

CSS: hide interactive bits until `.js`; calm selected state; recommendation callout using theme tokens; transitions respect reduced motion.

JS: `CHALLENGE_SERVICES`, `setChallengeSelection(index)` with single-select toggle, click wiring on `.business-problem-select`; anchor link reuses existing smooth anchor handler and focuses the matching arc card.

- [x] **Step 4: Add browser diagnostic flow test**

In headless Chromium at 1440px: click `.business-problem-select` #1 → card 0 `.is-selected`, `aria-pressed="true"`, result visible, name matches service 1, link href `#service-websites`, `#challenge-recommendation` text updated; click #2 → #1 deselected, #2 selected, link `#service-software`; click #2 again → none selected, prompt visible; click recommendation link → page scrolls to service and `document.activeElement.id === 'service-websites'`; with scripts disabled, `.business-problem-select` computed `display: none` and `#contact` links remain visible.

- [x] **Step 5: Run tests, verify, commit**

Run: `node --check js/main.js && node --test tests/services-arc.test.mjs tests/challenges.test.mjs tests/browser-services.test.mjs tests/browser-challenges.test.mjs`
Expected: all pass.

```bash
git add index.html css/style.css js/main.js tests/challenges.test.mjs tests/browser-challenges.test.mjs tests/helpers/cdp.mjs
git commit -m "Add business challenges diagnostic"
```

---

### Task 3: Verification, whole-branch review and push

**Files:** none (verification only; fixes if review finds issues)

- [x] **Step 1: Full verification sweep**

Run: `npm`-free checks — `node --check js/main.js js/services-arc.js`, `node --test tests/*.test.mjs`, HTTP 200 for `/`, `/css/style.css`, `/js/main.js`, `/js/services-arc.js` via local server; verify `git diff 6c9cbd3c..HEAD -- index.html` shows no service copy / ID / CTA changes and 12 `href="#contact"` links intact; browser sweep at 900–1920px with reduced motion and keyboard navigation.

- [x] **Step 2: Fresh whole-branch review**

Dispatch a fresh reviewer for `6c9cbd3c..HEAD` with the review focus table; apply critical/important findings test-first in a follow-up commit; record rulings in `.superpowers/sdd/2026-12-27-services-fan-arc/progress.md`.

- [x] **Step 3: Push and report**

Run: `git push origin services-fan-arc`; report outcome, commits, and verification evidence.

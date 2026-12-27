# Services Fan Arc Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the four service cards into a visible circular fan arc with the project deck's hover polish and smooth click/arrow focus transitions.

**Architecture:** CSS positions each `.service-card` inside an absolutely positioned arc stage using custom properties (`--arc-x`, `--arc-y`, `--arc-rot`) computed in `js/main.js` from polar coordinates on a circle centered below the stage; an SVG path draws the visible guide; one-shot scroll reveal moves from the cards to the stage container to avoid transform conflicts. Below 900px the existing grid layout is retained.

**Tech Stack:** Vanilla HTML5, CSS3, JavaScript (no build step, no dependencies); `node:test` for static/geometry smoke tests.

**Spec:** `docs/superpowers/specs/2026-12-27-services-fan-arc-design.md`

## Global Constraints

- No build step, npm dependencies, or changes to service copy, `#service-*` IDs, or CTA destinations.
- Arc active at `>= 900px`; `< 900px` keeps the existing 1/2-column grid with project-style card polish.
- Both light and dark themes via existing CSS variables; `prefers-reduced-motion: reduce` disables arc glide animation.
- Hover/focus parity with `.projects-grid > .project-card:hover`: `rotate: 0deg`, lift `-0.65rem`, `scale(1.025)`, `var(--shadow-lg)`, top gradient accent via `::before`.
- No horizontal scroll-snap, no wheel hijacking, no wrapping/teleporting cards during focus changes.

## Review Focus

| Input / condition | Expected behavior | Owning test |
| --- | --- | --- |
| Narrow viewport (`< 900px`) | Grid fallback, no arc transforms or guide/controls, all service text readable | `test('responsive fallback rules keep grid below 900px')` |
| `prefers-reduced-motion: reduce` | Focus changes instantly, no glide transitions | `test('reduced motion disables arc transitions')` |
| Footer `#service-*` anchor click | Scrolls to and focuses the matching card on the arc | `test('anchor navigation focuses matching service card')` |
| Click on a service CTA link | Link navigates normally; card focus handler does not intercept it | `test('card click handler ignores CTA links')` |
| Extreme resize / small stage width | Computed arc stays inside stage bounds; no NaN or overlapping off-screen cards | `test('computeArcLayout keeps outer cards inside stage bounds')` |

---

### Task 1: Arc markup, guide, and CSS

**Files:**
- Modify: `index.html`
- Modify: `css/style.css`
- Create: `tests/services-arc.test.mjs`

**Interfaces:**
- Produces: `.services-arc` region (`role="region"`, `aria-label="Services"`, `tabindex="0"`), `.services-arc-guide` (SVG, `aria-hidden="true"`), `.services-arc-stage` (carries `data-reveal`), four `.service-card` articles with existing `#service-*` IDs, `.services-arc-controls` with `[data-arc-step="prev"]` / `[data-arc-step="next"]` buttons.
- Produces CSS custom properties consumed by Task 2: `--arc-x`, `--arc-y`, `--arc-rot`, `--arc-z` on each `.service-card`.

- [ ] **Step 1: Write failing contract tests in `tests/services-arc.test.mjs`**

Using `node:test` and `node:assert/strict`, read `index.html` and `css/style.css` as text and assert:
- `index.html` contains `.services-arc` with `aria-label="Services"`, the SVG `.services-arc-guide`, `.services-arc-stage` with `data-reveal`, both `[data-arc-step]` buttons, and all four `#service-*` IDs; no `.service-card` element carries `data-reveal`.
- `css/style.css` defines `.services-arc`, `.services-arc-stage`, `.service-card` rules using `var(--arc-x)`, `var(--arc-y)`, `var(--arc-rot)` in the independent `translate` / `rotate` properties, a `@media (min-width: 900px)` arc block, a `prefers-reduced-motion` arc rule, and `.services-arc .service-card.is-active` / `:hover` / `:focus-within` styles matching the project hover values.

Run `node --test tests/services-arc.test.mjs` and confirm it fails on the missing structures/styles.

- [ ] **Step 2: Update `index.html` services section**

Replace `.services-grid` with a `.services-arc` region containing the SVG guide (a shallow upward-bowed curved `<path>` plus small dot markers, styled via CSS variables) and `.services-arc-stage` wrapping the four existing `.service-card` articles unchanged. Remove each card's `data-reveal` / `data-reveal-delay` and put `data-reveal` on `.services-arc-stage`. Add `.services-arc-controls` with accessible ‹ › buttons labeled "Previous service" and "Next service".

- [ ] **Step 3: Update `css/style.css`**

- Inside `@media (min-width: 900px)`: `.services-arc-stage` gets `position: relative` and a height sized to the tallest card plus arc drop; `.services-arc .service-card` gets `position: absolute; left: 50%; top: 0; width: clamp(15rem, 21vw, 18rem); transform-origin: 50% 85%; translate: calc(-50% + var(--arc-x, 0px)) var(--arc-y, 0px); rotate: var(--arc-rot, 0deg); z-index: var(--arc-z, 1); transition: translate 0.55s var(--ease-out), rotate 0.55s var(--ease-out), scale 0.3s var(--ease-out), transform 0.3s var(--ease-out), border-color 0.25s var(--ease), box-shadow 0.3s var(--ease);`. Style `.services-arc-guide` with `stroke: var(--border-strong)` (dashed) and dots in `var(--primary-soft)`.
- Add hover/focus/`.is-active` parity with `.projects-grid > .project-card:hover` via independent transform properties so the arc position is preserved: `rotate: 0deg`, `scale: 1.025`, `transform: translateY(-0.65rem)`, `z-index: 20`, `var(--shadow-lg)`, top accent `::before` reveal.
- Below 900px keep `.services-grid`-equivalent layout on `.services-arc-stage` (1 column, 2 columns at `>= 640px`), hide `.services-arc-guide` and `.services-arc-controls`, and apply the project-style hover polish to `.service-card`.
- Add reduced-motion rule setting `transition-duration: 0.01ms` on arc elements (covered by the existing global reduced-motion override; add an explicit `.services-arc .service-card` line for clarity).

- [ ] **Step 4: Run tests and commit**

Run `node --test tests/services-arc.test.mjs` → PASS.
Commit `index.html`, `css/style.css`, `tests/services-arc.test.mjs`.

---

### Task 2: Arc geometry and smooth navigation

**Files:**
- Modify: `js/main.js`
- Modify: `tests/services-arc.test.mjs`

**Interfaces:**
- Consumes: `.services-arc`, `.services-arc-stage`, `.service-card`, `.services-arc-guide`, `[data-arc-step]` from Task 1.
- Produces: `computeArcLayout(count, options)` where `options = { radius, stepDeg, glideFactor, rotationFactor, focusIndex }` returns an array of `{ x, y, rotation }` in px/deg; `setServicesArcFocus(index)` updates active card state and arc custom properties.

- [ ] **Step 1: Add failing geometry and interaction contract tests**

Extend `tests/services-arc.test.mjs` with:
- `test('computeArcLayout places cards symmetrically on a circle')`: for `count = 4` with `glideFactor = 0` (no glide), assert `x[0] === -x[3]`, `x[1] === -x[2]`, `y[0] === y[3]`, `y[1] === y[2]`, `y[0] > y[1]`, and `rotation[0] === -rotation[3]` with rotations monotonic across cards.
- `test('computeArcLayout glides arc toward focused card without wrapping')`: for `focusIndex = 0` vs `3`, assert every card's `x` shifts in the same direction, no card jumps more than one step, and no `NaN` values.
- `test('computeArcLayout keeps outer cards inside stage bounds')`: for a small stage width (`900px`, card width `240px`, padding `16px`), assert `Math.abs(layout[0].x) + cardWidth / 2 <= stageWidth / 2 - 16`.
- Static JS assertions: `js/main.js` defines `computeArcLayout`, `setServicesArcFocus`, a `ResizeObserver`/`resize` listener calling the layout, prev/next button handlers, card click handler ignoring `a` clicks, keyboard Left/Right on `.services-arc`, and anchor-link `#service-*` focus integration.

Extract `computeArcLayout` source text from `js/main.js` and evaluate it with `node:vm` in the geometry tests (no DOM needed).

Run `node --test tests/services-arc.test.mjs` and confirm the new tests fail.

- [ ] **Step 2: Implement arc geometry in `js/main.js`**

Define `computeArcLayout(count, options)`:
- Slot angle `thetaDeg = (i - (count - 1) / 2) * stepDeg + ((count - 1) / 2 - focusIndex) * stepDeg * glideFactor` (with `glideFactor = 0.5`, `rotationFactor = 0.7`).
- `x = radius * Math.sin(rad)`, `y = radius * (1 - Math.cos(rad))`, `rotation = thetaDeg * rotationFactor`.
- Custom `options` override any default; pure function with no DOM access.

- [ ] **Step 3: Wire layout, focus, and controls**

Inside the existing `DOMContentLoaded` handler:
- Derive geometry from stage width: `cardWidth = firstCard.offsetWidth`, `radius = Math.max(620, stage.clientWidth * 0.72)`, and `stepDeg` capped at `13` and reduced so the outermost angle at maximum glide stays inside `stage.clientWidth / 2 - cardWidth / 2 - 16` via `asin`.
- Apply `{ '--arc-x', '--arc-y', '--arc-rot', '--arc-z' }` to each `.service-card`; set `.is-active` on the focused card, `aria-current="true"` on it (remove from others), and update `aria-disabled` / disabled state on prev/next if not looping (chosen: loop for effortless stepping).
- `setServicesArcFocus(index)` re-applies layout with current focus and updates active state; used by prev/next buttons, clicking a non-active card (ignore `closest('a, button')`), Left/Right keys on the region when focus is not inside a link/button, and the existing `a[href^="#"]` anchor handler when `target.id` starts with `service-`.
- Recompute layout on `resize` (rAF-throttled) and `window.matchMedia('(min-width: 900px)')` changes; clear inline custom properties below 900px so CSS grid fallback takes over.
- Respect `prefersReducedMotion` by toggling a `.is-instant` class on `.services-arc` that disables transitions.

- [ ] **Step 4: Run tests and commit**

Run `node --test tests/services-arc.test.mjs` → PASS.
Commit `js/main.js`, `tests/services-arc.test.mjs`.

---

### Task 3: Final verification

**Files:** none (verification and any small fixes)

- [ ] **Step 1: Verify site loads cleanly**

Run a local static server (`python3 -m http.server 8765`) and check `curl -sI http://localhost:8765/` plus the assets `/css/style.css`, `/js/main.js` return `200`. Run `node --check js/main.js` and `node --test tests/services-arc.test.mjs`.

- [ ] **Step 2: Review diff against spec**

Run `git diff 0291e967..HEAD --stat` and skim the CSS/JS diff for: hover parity with `.project-card`, all four `#service-*` IDs preserved, footer anchor targets intact, no horizontal scroll on services, reduced-motion and responsive fallback rules present. Fix any gap and re-run tests.

- [ ] **Step 3: Commit any fixes**

Commit only if fixes were needed; otherwise confirm the branch is clean.

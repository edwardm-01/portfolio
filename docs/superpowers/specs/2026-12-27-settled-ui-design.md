# Settled UI/UX & Architecture Design

Date: 2026-12-27
Status: Approved

## Intent

Give the portfolio one memorable signature interaction while keeping the
conversion path calm and legible. Visitors should remember *what Edward can fix*,
not a page where every section spins.

## Experience rhythm

The three adjacent showcase sections each get one distinct job and one distinct
visual register:

| Section | Register | Job |
| --- | --- | --- |
| Business challenges | Still, editorial, tap-to-select diagnostic | Recognition ("that's us") |
| Services | Fan arc — the single signature motion | Exploration with tactile polish |
| Selected Work | Existing horizontal card deck | Evidence |

No rotating ring, no second arc, no repeated carousel vocabulary between adjacent
sections.

## Goals

- One signature motion on the page (Services fan arc), preserved from the
  approved `2026-12-27-services-fan-arc-design.md`.
- Business challenges becomes a "spot the friction" diagnostic: four numbered
  symptom cards with a tap-to-select check and a live "starting point" bridge to
  the matching `#service-*` anchor.
- Fix the fan-arc UX defects surfaced by the Web Interface Guidelines audit and
  whole-branch review: fake button semantics, missing focus announcement, sticky
  hover on touch devices, two simultaneously lifted cards, drifting guide dots,
  and layout thrash.
- Keep the static, dependency-free, progressive-enhancement architecture.

## Non-goals / anti-goals

- No rotating ring or full carousel for Business challenges.
- No wheel hijacking, scroll-snap on the arc, or duplicate interaction language.
- No new frameworks, build steps, or external dependencies.
- No changes to existing service copy, `#service-*` IDs, footer anchors, or
  any existing CTA destinations (including the four `#contact` links in
  Business challenges).

## Constraints

- Static HTML/CSS/JS; Node `node --test` is the only test runner.
- All content remains readable and all anchors work with JavaScript disabled.
- `prefers-reduced-motion: reduce` disables transitions and glide.
- Light and dark themes via existing CSS variables.
- Arc at `>= 900px`; `< 900px` retains the 1/2-column grid fallback.

## Approaches considered

1. **Another kinetic layout for Business challenges (ring / arc / carousel)** —
   rejected: makes visitors spin through their own problems and blurs the three
   adjacent sections into one gimmick.
2. **Static business-challenge cards, polish Services only** — rejected: misses
   the recognition moment that bridges visitors into Services and Contact.
3. **Calm diagnostic + fan-arc polish (chosen)** — contrast between a still
   diagnostic and the single tactile arc gives each section one clear job and
   keeps the JS surface small.

## Decisions

### Business challenges diagnostic

- Keep the four `<article class="business-problem">` cards, copy, and existing
  `#contact` links unchanged.
- Add a numbered index (`01`–`04`) and a semantic `<button type="button"
  class="problem-select" aria-pressed="false" aria-controls="challenge-recommendation">`
  inside each card's `<h3>` (button is phrasing content, so this is valid HTML).
- Single-select: selecting one card clears any other; selecting the active one
  clears it. `.is-selected` styling uses existing theme tokens and a short
  transition only.
- A persistent recommendation panel (`id="challenge-recommendation"`,
  `aria-live="polite"`) shows a neutral prompt initially, then the matching
  service name and a "See the service" link to the corresponding `#service-*`
  anchor when a symptom is selected. Its smooth anchor click reuses the existing
  anchor handler and therefore focuses the matching arc card.
- Symptom → service mapping is 1:1 in card order: websites, software, support,
  consulting.
- Progressive enhancement: the select buttons and recommendation panel are
  hidden by default and revealed only when `document.documentElement` has `.js`,
  added unconditionally on `DOMContentLoaded` (independent of reveal/reduced
  motion). Without JS the cards remain plain articles with working `#contact`
  links.

### Fan-arc UX polish

- Remove `tabindex="0"` from the four `.service-card` articles; keep
  `tabindex="0"` + `role="region"` + `aria-label="Services"` on `.services-arc`,
  arrow keys, ‹ › buttons, CTA links, and footer anchors.
- Add a visually hidden `aria-live="polite"` status that announces the focused
  service when the arc focus changes.
- Move arc `:hover` rules inside `@media (hover: hover)` so touch taps do not
  leave a card stuck lifted; keep `.is-active` / `:focus-within` outside.
- Suppress the `.is-active` lift while another card is hovered/focused so only
  one card is ever lifted at a time.
- Remove the four static guide dots from the SVG; keep the dashed curve rail.
- Add `touch-action: manipulation` to arc cards.
- Batch DOM reads before style writes in `renderServicesArc()` to avoid
  repeated forced layout on every focus change.

### Architecture rules

- One pure geometry function (`computeArcLayout`) remains the single source of
  arc math; JS writes CSS custom properties only, not computed layout pixels
  (stage height is the one measured value, batched with other reads).
- One small controller per interactive surface, initialized on
  `DOMContentLoaded`; no shared global mutable state beyond the section's own
  controller.
- Static contract + pure-geometry tests in `tests/services-arc.test.mjs` and
  `tests/challenges.test.mjs` with `node --test`; no browser binary required.

## What's left to the builder

- Write the implementation plan, then execute test-first in small commits.
- Fold in any additional findings from the whole-branch code review before
  closing the branch.

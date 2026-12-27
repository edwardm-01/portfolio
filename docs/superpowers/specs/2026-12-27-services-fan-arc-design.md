# Services Fan Arc — Short Design

Date: 2026-12-27

## Intent

Give the Services section the same tactile, overlapping feel as the newly added horizontal project deck (`084e3d7d`), but arranged on a **visible circular fan arc** instead of a horizontal scroll strip. All four services stay visible at a glance; navigating between them glides smoothly along the curve.

## Goals

- Four service cards sit along a shallow upward-bowed circular arc, tilted tangent to the curve and slightly overlapping, like the project deck.
- A subtle curved guide behind the cards makes the "Arc" visibly circular.
- Hover/focus gives the same lift, straighten, scale, shadow, and top gradient accent as `.project-card`.
- Clicking a card, using ‹ › controls, or pressing Left/Right glides the arc smoothly to focus that service.
- Smooth, eased, GPU-friendly transitions; reduced-motion respected.

## Non-goals / anti-goals

- No full 360° rotating carousel, no cards disappearing or turning upside down, no horizontal scroll-snap for services.
- No changes to service copy, IDs, or CTA destinations.
- No wheel hijacking of page scroll.

## Constraints & findings

- `.service-card` currently carries `data-reveal`; `.js-ready [data-reveal]` in `css/style.css` animates `transform: translateY(18px)`, which conflicts with arc transforms. Move the reveal to the arc stage container (one-shot reveal) and remove per-card `data-reveal` attributes.
- Footer links point to `#service-websites`, `#service-software`, `#service-support`, `#service-consulting`; these IDs stay on the `<article>` elements and must still scroll/focus correctly through `js/main.js`'s anchor handler.
- Site is vanilla HTML/CSS/JS, mobile-first, light and dark themes, no build step or dependencies.

## Approaches considered

| Approach | Tradeoff |
| --- | --- |
| **A. Fan arc (chosen)** | All four services readable at once; visible curve; smooth focus glide; modest JS for geometry/controls. |
| B. Full rotating ring | Strongest circular spin, but only one dense service card legible at a time and needs depth/perspective fades. |
| C. Rotating arc | Circular motion with all cards upright, but wraps a card between arc ends on each step. |

Chosen: **A**, approved by the user.

## Design

### Layout & geometry (desktop ≥ 900px)

- Replace `.services-grid` with `.services-arc` (`role="region"`, `aria-label="Services"`, `tabindex="0"`), containing an SVG curved arc guide (`aria-hidden="true"`) and a positioned stage for the four existing `.service-card` articles.
- Each card is absolutely positioned from a shared bottom-center pivot; JS sets CSS custom properties `--arc-x`, `--arc-y`, `--arc-rot`, `--arc-scale`, and `--focus-lift` per card from polar coordinates on a circle centered below the stage. Approximate slot offsets: x ±30% / ±10% of card width, y drop following `R(1 - cos θ)`, rotations ≈ -11°, -4°, +4°, +11°.
- Slight horizontal overlap (~2–3rem) mirrors the project deck's negative margin. Z-index follows the curve so center/focused cards sit above outer ones.
- A thin curved SVG path with small dot markers behind the cards makes the arc explicit; uses `var(--border-strong)` / `var(--primary-soft)` so it works in both themes.

### Interaction

- Card hover and focus: `rotate: 0deg`, lift `-0.65rem`, `scale(1.025)`, `--shadow-lg`, top gradient accent via `::before` — matching `.projects-grid > .project-card:hover`.
- Focus state (`.is-active`): card is brought to front, straightened/lifted slightly, border/accent highlighted. Clicking a card or pressing ‹ › / Left / Right changes focus; the whole arc eases by a small shift/tilt toward the focused card so the motion reads as gliding along the curve without teleporting or wrapping.
- Controls: ‹ › buttons with accessible labels, placed near the section header or below the arc; disabled/looping choice is a builder call (prefer looping for effortless stepping).
- Keep CTA links clickable without triggering an unintended focus side effect (card click handler ignores clicks on links).

### Responsive & accessibility

- ≥ 900px: full fan arc with guide and controls.
- < 900px: existing single/2-column grid layout with the same project-style card polish; hide arc guide and controls. Keeps dense service text readable on phones.
- `prefers-reduced-motion: reduce`: instant focus changes, no arc glide animation.
- Preserve keyboard tab order and focus outlines; region arrow-key handling only when focus is inside the region (not inside a link/button).

### Files touched

- `index.html`: wrap the four service cards in the arc stage/controls, move `data-reveal` to the stage, add SVG guide.
- `css/style.css`: arc stage/card geometry, hover/focus parity with projects, guide styling, responsive fallback, reduced-motion rules.
- `js/main.js`: arc position calculation on load/resize, focus stepping/click/keyboard/controls, anchor-link focus integration.

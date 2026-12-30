# Hero Atmosphere, Portrait Lightbox & Motion Polish Design

Date: 2026-12-30
Status: Approved

## Intent

Make the site feel like serious, high-craft technical work without weakening the
business-first clarity of the hero. A prospective client should notice the
quality of the presentation, see Edward clearly in the About section, and stay
focused on the work and the next step.

## Goals

- Let visitors click or tap the About portrait to see it enlarged and close it
  back to its original state.
- Give the hero a distinctive, professional ambient background: layered light,
  architectural grid, animated signal paths, and a subtle desktop cursor
  spotlight.
- Add cohesive site-wide motion polish: refined reveals, hover/focus accents,
  primary button sheen, and a slim scroll-progress indicator.
- Preserve static HTML/CSS/JS, no build step, no external dependencies,
  no-JS readability, light/dark themes, and reduced-motion behavior.
- Keep the services fan arc as the single signature interaction; the new motion
  supports the content rather than competing with it.

## Non-goals / anti-goals

- No canvas/WebGL particle system, parallax library, 3D tilt cards, or autoplay
  carousel.
- No second carousel/ring/arc vocabulary beside the Services fan arc.
- No changes to existing copy, IDs, footer anchors, `#service-*` anchors, or CTA
  destinations.
- No large layout redesign of sections outside the hero/About portrait target.
- No motion that ignores `prefers-reduced-motion: reduce` or blocks reading when
  JavaScript is unavailable.

## Approaches considered

1. **Quiet premium (chosen)** — layered CSS/SVG hero atmosphere with restrained
   motion, an accessible native dialog portrait lightbox, and cohesive
   micro-interactions across the page. Impressive but credible, fast, and easy
   to keep accessible.
2. **Cinematic** — animated canvas constellation, stronger parallax, 3D card
   tilt, and a bolder entrance sequence. Higher visual impact, but heavier,
   more distracting, and misaligned with the calm conversion path.
3. **Minimal** — lightbox plus a modest hero background refresh and light
   transition polish. Lowest risk, but less memorable.

Option 1 is chosen because most visitors are business owners evaluating
competence and trust; the page should feel expensive and deliberate without
asking them to fight the interface.

## Constraints

- Static HTML/CSS/JS; Node `node --test` remains the only test runner.
- All content stays readable and links work with JavaScript disabled.
- `prefers-reduced-motion: reduce` disables ambient drift, glow pulses, reveal
  transforms, dialog zoom/fade, and pointer-following motion.
- Hover-dependent effects live inside hover-capability media queries.
- Animations use compositor-friendly properties (`transform`, `opacity`) and
  leave the fixed navbar and contact CTAs unobstructed.
- Hero atmosphere must remain legible in light and dark themes with no
  horizontal overflow at 320px and up.
- One small controller per interactive surface; pointer/scroll work is
  `requestAnimationFrame`-throttled and batched.

## Decisions

### About portrait lightbox

- Wrap the existing portrait in a trigger link
  `<a href="/img/head-shot.webp" class="about-portrait-trigger"
  data-portrait-open aria-haspopup="dialog" aria-controls="portrait-lightbox">`.
  Without JavaScript the link opens the image itself; with JavaScript it opens
  the dialog instead.
- Add a native `<dialog id="portrait-lightbox" class="portrait-lightbox">` with
  a large version of the portrait, a close button (`data-portrait-close`,
  `aria-label="Close portrait"`), and a short caption identifying Edward.
- Add a small expand affordance over the thumbnail so the portrait reads as
  clickable. Keep the existing 76px layout footprint and subtle hover/focus
  lift.
- Opening uses `showModal()`, locks page scroll with a class, and moves focus
  to the close button. Close paths: close button, click on the backdrop, and
  native Escape handling. Closing returns focus to the trigger and restores
  scroll.
- Lightbox open/close uses a short opacity/scale transition on the inner frame;
  reduced motion makes it instant. Test open, close button, backdrop click,
  Escape, focus return, scroll lock, no-JS link fallback, and accessible
  labeling.

### Hero atmosphere

- Keep the existing grid, gradient layer, and signal-map SVG, and enrich them
  inside `.hero-backdrop`:
  - Add two/three large, softly blurred aurora fields using radial gradients
    that drift slowly on `transform`/`opacity`.
  - Add a subtle horizon glow and finer secondary grid/dot layer for depth.
  - Extend the signal map with a few additional pulse nodes/flow accents that
    animate along existing paths, keeping the right-side map behind the copy.
  - Add a `.hero-spotlight` layer driven by CSS custom properties
    (`--hero-pointer-x`, `--hero-pointer-y`) set from a pointer-move handler,
    with a centred default when no pointer has moved. Enable only for
    `(hover: hover) and (pointer: fine)` and disable under reduced motion.
- Keep all layers `aria-hidden="true"`, `pointer-events: none`, clipped inside
  the hero, and visually below `.hero .container`.
- Add a soft bottom vignette/fade so the transition into the challenges section
  stays clean in both themes.
- Reduced motion stops aurora drift, signal flow, pulse waves, and pointer
  spotlight movement; the static composition remains attractive.

### Site-wide motion polish

- Add a fixed `.scroll-progress` bar (2px gradient line at the very top,
  `aria-hidden="true"`) hidden without JavaScript and updated from the existing
  scroll `requestAnimationFrame` handler using a CSS `scaleX` custom property.
- Refine scroll reveals: keep `opacity` + `translateY` but add a subtle scale
  settle (`0.985 → 1`) and slightly longer custom ease; keep per-item delays.
- Add a restrained sheen sweep to `.btn-primary` and secondary button icon
  nudge on hover, gated to hover-capable devices.
- Add subtle pointer-reactive radial highlights to service/project/challenge
  cards on fine-pointer devices via shared CSS variables, or CSS-only hover
  glow if pointer work would add unnecessary complexity.
- Add a gentle active/hover lift and icon transition to contact cards and
  section tags where missing.
- Ensure no element remains hidden if JS fails and all transitions become
  effectively instant under reduced motion.

### Architecture

- Keep all behavior in `js/main.js` alongside existing page controllers; add
  one portrait-lightbox section, one hero-spotlight section, and extend the
  existing scroll RAF handler for progress. No new modules or dependencies.
- Add tests for hero atmosphere constraints and scroll progress in
  `tests/hero.test.mjs` / `tests/browser-hero.test.mjs`, and a dedicated
  `tests/portrait-lightbox.test.mjs` (static + browser) covering behavior,
  keyboard/escape handling, focus return, no-JS fallback, and reduced motion.

## What's left to the builder

- Implement test-first on a feature branch.
- Run the full test suite and HTML/static checks, then visually verify desktop
  and mobile in light and dark themes, including the open lightbox state.

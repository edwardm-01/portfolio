# Hero Atmosphere, Portrait Lightbox & Motion Polish Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an accessible expandable About portrait, a layered premium hero atmosphere, and cohesive site-wide motion polish while keeping the static site fast, readable without JavaScript, and respectful of reduced motion.

**Architecture:** Extend the existing single-page HTML/CSS/JS setup. Use a native `<dialog>` for the portrait lightbox, CSS/SVG layers plus one throttled pointer handler for the hero atmosphere, and extend the existing scroll/motion system with a progress bar and refined reveal/hover styles. No new libraries or build step.

**Tech Stack:** Static HTML, CSS, vanilla JavaScript, Node `node:test`, existing CDP browser helper.

**Spec:** `docs/superpowers/specs/2026-12-30-hero-motion-portrait-lightbox-design.md`

## Global Constraints

- Static HTML/CSS/JS; Node `node --test` is the only test runner.
- All content stays readable and links work with JavaScript disabled.
- `prefers-reduced-motion: reduce` disables ambient drift, glow pulses, reveal transforms, dialog zoom/fade, and pointer-following motion.
- Hover-dependent effects live inside hover-capability media queries.
- Animations use compositor-friendly properties (`transform`, `opacity`) and leave the fixed navbar and contact CTAs unobstructed.
- Hero atmosphere must remain legible in light and dark themes with no horizontal overflow at 320px and up.
- Keep existing copy, IDs, footer anchors, `#service-*` anchors, `#contact` link count, and CTA destinations unchanged.
- Keep the services fan arc as the single signature interaction.
- One small controller per interactive surface; pointer/scroll work is `requestAnimationFrame`-throttled and batched.

## Review Focus

- Portrait opened from the keyboard and then closed from every path returns focus to the trigger and unlocks body scroll, including repeated open/close cycles.
- With JavaScript disabled, the portrait link opens the image directly and the progress bar is invisible.
- Reduced-motion preference active at load or changed live leaves no hero drift, spotlight, reveal motion, or dialog zoom running.
- At 320px wide and short mobile viewports, the lightbox fits on screen, the close button stays reachable, and no new layer creates horizontal overflow.
- Pointer/mouse events on the hero leave cleanly, never leave a stuck spotlight, never intercept clicks, and touch/small screens stay static.

---

### Task 1: Accessible About Portrait Lightbox

**Files:**
- Modify: `index.html` (About intro and end of `<main>`)
- Modify: `css/style.css` (About portrait trigger, dialog/backdrop, reduced-motion rules)
- Modify: `js/main.js` (portrait dialog controller)
- Test: `tests/portrait-lightbox.test.mjs` (create)
- Test: `tests/browser-portrait.test.mjs` (create)

**Interfaces:**
- Consumes: existing About portrait `img.about-portrait` and `prefersReducedMotion` in `js/main.js`.
- Produces: trigger `[data-portrait-open]`, dialog `#portrait-lightbox`, close control `[data-portrait-close]`, body state class `portrait-lightbox-open` on `<html>`.

- [ ] **Step 1: Write failing static contract tests**

Create `tests/portrait-lightbox.test.mjs` with tests asserting:
- The About portrait is wrapped in `<a href="/img/head-shot.webp" class="about-portrait-trigger" data-portrait-open aria-haspopup="dialog" aria-controls="portrait-lightbox">`, keeps the existing `<img class="about-portrait" ...>` with alt text, width/height and `loading="lazy"`.
- A `<dialog id="portrait-lightbox" class="portrait-lightbox">` exists with `aria-labelledby="portrait-lightbox-caption"`, a `[data-portrait-close]` button with `aria-label="Close portrait"`, the full portrait `<img src="/img/head-shot.webp" ...>`, and `<figcaption id="portrait-lightbox-caption">`.
- CSS contains `.about-portrait-trigger`, `.about-portrait-expand`, `.portrait-lightbox`, `.portrait-lightbox::backdrop`, `.portrait-lightbox-panel`, open animation keyframes, `html.portrait-lightbox-open` overflow lock, and reduced-motion rules disabling the dialog animation.
- `js/main.js` calls `showModal()`, handles `[data-portrait-open]`, `[data-portrait-close]`, backdrop click (`event.target === portraitLightbox`), the dialog `close` event, focus return, and toggling `portrait-lightbox-open`.

- [ ] **Step 2: Write failing browser behavior tests**

Create `tests/browser-portrait.test.mjs` using the existing `findChromium`/`launchBrowser`/`startStaticServer` pattern:
- Open test at 1440×900: navigate, scroll to `#about`, click `[data-portrait-open]`; assert `dialog.open === true`, `html` has `portrait-lightbox-open`, `document.activeElement` is the close button, dialog is visible and not overflowing horizontally.
- Close test: open, click `[data-portrait-close]`; assert closed, class removed, focus is back on the trigger. Repeat open/close once to prove repeatability.
- Backdrop/Escape test: open, click on the dialog element itself at coordinates outside the panel; assert closed. Reopen, send CDP Escape keydown/keyup; assert closed, class removed, focus back on trigger.
- Mobile fit test at 320×568: open; assert panel/dialog bounding rect stays within viewport width/height and close button is at least 40×40 and within viewport.
- No-JS test: disable script execution, navigate, assert the trigger is visible, has `href="/img/head-shot.webp"`, and no dialog is open.

- [ ] **Step 3: Run new tests and confirm they fail for missing implementation**

Run: `node --test tests/portrait-lightbox.test.mjs tests/browser-portrait.test.mjs`  
Expected: FAIL — trigger/dialog markup and lightbox behavior do not exist yet.

- [ ] **Step 4: Implement the portrait lightbox markup and styles**

In `index.html`, wrap the About portrait with the trigger link and add a small `about-portrait-expand` overlay icon (`fa-expand`, `aria-hidden="true"`). Add the `<dialog>` markup after `</main>` with close button, image (`width="440" height="398"`), and figcaption:

```html
<dialog class="portrait-lightbox" id="portrait-lightbox" aria-labelledby="portrait-lightbox-caption">
    <div class="portrait-lightbox-panel">
        <button type="button" class="portrait-lightbox-close" data-portrait-close aria-label="Close portrait">
            <i class="fas fa-xmark" aria-hidden="true"></i>
        </button>
        <figure class="portrait-lightbox-figure">
            <img src="/img/head-shot.webp" alt="Portrait of Edward Mutethia Murithi (Edward M.)" width="440" height="398" decoding="async">
            <figcaption id="portrait-lightbox-caption">Edward Mutethia Murithi &middot; Technology solutions for businesses</figcaption>
        </figure>
    </div>
</dialog>
```

In `css/style.css`:
- Make `.about-portrait-trigger` a 76px square positioned wrapper with `cursor: zoom-in`; move sizing/radius to it or keep image sizing inside so existing About layout stays 76px.
- Keep `.about-portrait` fill, `object-fit: cover`, transitions; add `.about-portrait-expand` as a small circular badge at bottom-right.
- Hover lift/scale only inside `@media (hover: hover)`; focus-visible outline on the trigger.
- Style the dialog: max widths/heights using `min(92vw, 620px)` and `92dvh`, transparent dialog shell, panel with theme background/border/radius/shadow, `::backdrop` dark translucent with blur, fixed 44px circular close button, image `width: 100%`, `max-height: min(74dvh, 640px)`, `object-fit: contain`, caption centered.
- `dialog[open] .portrait-lightbox-panel` and `dialog[open]::backdrop` use short opacity/scale/fade keyframes.
- `html.portrait-lightbox-open, html.portrait-lightbox-open body { overflow: hidden; }`.
- Add the new dialog keyframes/selectors to the reduced-motion disable block.

- [ ] **Step 5: Implement the dialog controller in `js/main.js`**

Add a section after the existing case-study animation block:

```js
const portraitLightbox = document.getElementById('portrait-lightbox');
const portraitTrigger = document.querySelector('[data-portrait-open]');
if (portraitLightbox && portraitTrigger && typeof portraitLightbox.showModal === 'function') {
    // open: prevent default, showModal(), add html class, focus close button
    // close: close button click, dialog click where event.target === dialog
    // close event: remove html class, focus trigger with preventScroll
}
```

Do not attach the click handler if `showModal` is unavailable, so the link still navigates to the image. Do not focus-trap manually; rely on native modal dialog semantics.

- [ ] **Step 6: Run focal tests and confirm they pass**

Run: `node --test tests/portrait-lightbox.test.mjs tests/browser-portrait.test.mjs`  
Expected: PASS.

- [ ] **Step 7: Commit Task 1**

```bash
git add index.html css/style.css js/main.js tests/portrait-lightbox.test.mjs tests/browser-portrait.test.mjs
git commit -m "Add accessible portrait lightbox"
```

---

### Task 2: Layered Hero Atmosphere & Pointer Spotlight

**Files:**
- Modify: `index.html` (`.hero-backdrop` layers and extended signal SVG)
- Modify: `css/style.css` (hero aurora/dot/horizon/spotlight/vignette layers, keyframes, reduced motion)
- Modify: `js/main.js` (hero pointer spotlight controller)
- Test: `tests/hero-atmosphere.test.mjs` (create)
- Test: `tests/browser-hero-atmosphere.test.mjs` (create)

**Interfaces:**
- Consumes: existing `.hero-backdrop`, `.hero-grid-pattern`, `.hero-gradient-layer`, `.hero-signal-map`, `prefersReducedMotion`.
- Produces: `.hero-aurora--one|two|three`, `.hero-dot-pattern`, `.hero-horizon-glow`, `.hero-spotlight`, `.hero-vignette`; hero state class `has-pointer`; CSS vars `--hero-pointer-x` / `--hero-pointer-y`.

- [ ] **Step 1: Write failing static atmosphere tests**

Create `tests/hero-atmosphere.test.mjs` asserting:
- The hero backdrop contains three `.hero-aurora` layers, `.hero-grid-pattern`, `.hero-dot-pattern`, `.hero-horizon-glow`, `.hero-spotlight`, `.hero-signal-map`, and `.hero-vignette`, all inside `aria-hidden="true"`.
- The signal SVG adds extra flow/pulse accents beyond the existing tracks/nodes (new `signal-track--soft`, `signal-node--pulse`, and a delayed wave class).
- CSS defines `.hero-aurora` positioning plus drift keyframes using `transform`/`opacity`, styles the dot/horizon/vignette/spotlight layers, gates `.hero-spotlight` visibility behind `(hover: hover) and (pointer: fine)` with `opacity` on `.hero.has-pointer`, and keeps layers `pointer-events: none`.
- JS has a hero pointer controller using `pointermove`, `requestAnimationFrame`, `hero.getBoundingClientRect()`, clamping coordinates to percentages, setting `--hero-pointer-x`/`--hero-pointer-y`, adding/removing `has-pointer`, and checking `prefersReducedMotion` plus a fine-pointer matchMedia.
- The reduced-motion block disables animations for `.hero-aurora`, `.hero-spotlight`, `.signal-track`, `.signal-wave`, and the new pulse class.

- [ ] **Step 2: Write failing browser atmosphere tests**

Create `tests/browser-hero-atmosphere.test.mjs`:
- Desktop 1440×900: navigate; assert backdrop layers exist and all are `pointer-events: none`; assert no horizontal overflow. Move mouse to hero center-left using `browser.mouseMove`; wait a frame; assert `hero.has-pointer === true`, CSS vars are set within 0–100%, and computed spotlight opacity > 0. Move mouse to `(10, 10)` outside hero; wait; assert `has-pointer` removed. Confirm the primary CTA still receives the click target (element at CTA center is not a backdrop layer).
- Mobile 390×844: navigate; assert ambient layers render, hero text/CTA still visible, no overflow, no spotlight class after synthetic pointer move (pointer fine check or default absent).
- Reduced motion: enable `prefers-reduced-motion: reduce` before navigation; move mouse over hero; assert `has-pointer` remains false / vars remain unset and computed animation-name on an aurora layer is `none`; hero readable and no overflow.

- [ ] **Step 3: Run new tests and confirm they fail**

Run: `node --test tests/hero-atmosphere.test.mjs tests/browser-hero-atmosphere.test.mjs`  
Expected: FAIL — atmosphere layers and controller are missing.

- [ ] **Step 4: Implement hero backdrop layers and SVG accents**

In `index.html` inside `.hero-backdrop`, order layers back-to-front: three `.hero-aurora` divs, `.hero-gradient-layer`, `.hero-grid-pattern`, `.hero-dot-pattern`, `.hero-horizon-glow`, `.hero-signal-map`, `.hero-spotlight`, `.hero-vignette`.

Extend the SVG with:
- One or two additional `<path class="signal-track signal-track--soft" ...>` routes.
- Two additional `<circle class="signal-node signal-node--pulse" ...>` nodes.
- One additional `<circle class="signal-wave signal-wave--slow" ...>` ring.

- [ ] **Step 5: Implement hero atmosphere CSS**

In `css/style.css`:
- `.hero-backdrop` stays absolute/clipped; add `isolation: isolate` if needed.
- `.hero-aurora`: absolute large circles with soft radial gradients (primary/accent, transparent mid/edge), `opacity` and `transform` drift animations with different durations/delays/directions; no blur filter required. Add dark-theme stronger opacities.
- `.hero-dot-pattern`: subtle radial-gradient dot grid with radial mask, lower opacity than the main grid.
- `.hero-horizon-glow`: wide bottom-centered radial glow behind the signal map.
- `.hero-spotlight`: absolute inset 0, radial gradient centered at `var(--hero-pointer-x, 50%) var(--hero-pointer-y, 38%)`, opacity 0; `@media (hover: hover) and (pointer: fine) { .hero.has-pointer .hero-spotlight { opacity: 1; } }`; transition opacity 0.35s; pointer-events none.
- `.hero-vignette`: bottom fade into hero border using transparent to `var(--bg-secondary)` or theme-aware gradient; ensure text contrast.
- `.signal-track--soft`, `.signal-node--pulse`, `.signal-wave--slow`: slower flow/pulse timings and subdued opacity.
- Add keyframes. Ensure reduced-motion block sets `animation: none !important` on new animated selectors and hides `.hero-spotlight` motion (`display: none` or opacity 0).

- [ ] **Step 6: Implement hero pointer controller in `js/main.js`**

After DOM setup/reduced-motion query, query `.hero` and `.hero-spotlight`; create `heroPointerFine = window.matchMedia('(hover: hover) and (pointer: fine)')`. Track latest client coordinates; on `pointermove` only when `heroPointerFine.matches && !prefersReducedMotion`, store coords, add `has-pointer`, and schedule a rAF that reads `hero.getBoundingClientRect()` once, clamps x/y percentages to 0–100, and writes CSS vars. On `pointerleave`, cancel/clear scheduled frame, remove `has-pointer` and CSS vars. In `handleReducedMotionChange`, remove `has-pointer`/vars when new preference is reduced. Do not read layout inside the pointermove handler itself.

- [ ] **Step 7: Run focal tests and confirm they pass**

Run: `node --test tests/hero-atmosphere.test.mjs tests/browser-hero-atmosphere.test.mjs tests/hero.test.mjs tests/browser-hero.test.mjs`  
Expected: PASS.

- [ ] **Step 8: Commit Task 2**

```bash
git add index.html css/style.css js/main.js tests/hero-atmosphere.test.mjs tests/browser-hero-atmosphere.test.mjs
git commit -m "Add layered hero atmosphere and pointer spotlight"
```

---

### Task 3: Site-Wide Motion Polish & Scroll Progress

**Files:**
- Modify: `index.html` (scroll progress element near top of `<body>`)
- Modify: `css/style.css` (progress bar, reveal settle, button sheen, contact hover polish)
- Modify: `js/main.js` (progress update in `updateOnScroll`)
- Test: `tests/motion.test.mjs` (create)
- Test: `tests/browser-motion.test.mjs` (create)

**Interfaces:**
- Consumes: existing `updateOnScroll()`, `scheduleScrollUpdate`, `data-reveal` system, `.btn-primary`, `.contact-card`.
- Produces: `.scroll-progress` element and `--scroll-progress` CSS custom property (0–1).

- [ ] **Step 1: Write failing static motion tests**

Create `tests/motion.test.mjs` asserting:
- A `<div class="scroll-progress" aria-hidden="true"></div>` is present near the top of `<body>` (before the header/nav).
- CSS `.scroll-progress` is fixed at top, full-width, 2px, gradient using theme tokens, `transform: scaleX(var(--scroll-progress, 0))`, `transform-origin: left`, `pointer-events: none`, hidden by default and visible under `.js`.
- `updateOnScroll()` in `js/main.js` computes max scroll from `document.documentElement.scrollHeight - window.innerHeight`, clamps progress 0–1, and sets `--scroll-progress` on the progress element.
- `.js-ready [data-reveal]` uses `translateY` plus a slight `scale(0.985)` and `.is-revealed` settles to `translateY(0) scale(1)`.
- `.btn-primary::after` sheen exists with transform transition; the hover transform rule is inside `@media (hover: hover)`.
- `.contact-card`/`.contact-icon` hover lift/scale rules exist inside `@media (hover: hover)`.
- Reduced-motion block disables `.scroll-progress` transitions and keeps reveal transforms at `none`.

- [ ] **Step 2: Write failing browser motion tests**

Create `tests/browser-motion.test.mjs`:
- Desktop 1440×900: navigate; read computed transform/scale of `.scroll-progress` at top (≈0); scroll to roughly 50% and wait a rAF; assert progress is between 0.25 and 0.85 and equals computed scale; scroll to bottom; assert progress ≥ 0.98 and ≤ 1. Also assert no horizontal overflow.
- Scroll reveal check: navigate, use a below-fold `[data-reveal]` element (e.g. work section header), ensure class is not yet revealed before scroll, scroll into view, wait for completion, assert `is-revealed` and computed opacity 1, transform matrix is ~identity.
- No-JS check: disable script execution, navigate; assert `.scroll-progress` computed opacity is 0; hero content visible; no overflow.
- Reduced motion check: enable reduced motion before navigation; assert `.scroll-progress` transition duration near zero and `[data-reveal]` elements are visible (opacity 1, transform none) without scroll choreography; progress still updates on scroll.

- [ ] **Step 3: Run new tests and confirm they fail**

Run: `node --test tests/motion.test.mjs tests/browser-motion.test.mjs`  
Expected: FAIL — progress element/styles and refined motion rules are missing.

- [ ] **Step 4: Implement progress markup, CSS and scroll update**

In `index.html` add `<div class="scroll-progress" aria-hidden="true"></div>` immediately after `<body>`.

In `css/style.css`:
- Style `.scroll-progress` as described; `.js .scroll-progress { opacity: 1; }`.
- In `updateOnScroll()` (before the `if (!navSections.length)` return), compute progress and write `scrollProgress.style.setProperty('--scroll-progress', progress.toFixed(4))`.
- Refine `.js-ready [data-reveal]` to `opacity: 0; transform: translateY(22px) scale(0.985);` and revealed state to `opacity: 1; transform: translateY(0) scale(1);` with ~0.65s/0.7s easing.
- Add `.btn-primary` relative overflow hidden and `::after` sheen sweep; hover trigger inside `@media (hover: hover)`.
- Add contact card polish inside hover media: card translateY(-2px)/border/shadow and icon scale/rotate slightly, with transitions.
- Add `.scroll-progress` and new transition selectors to reduced-motion handling so transforms are instant/none as appropriate.

- [ ] **Step 5: Run focal tests and confirm they pass**

Run: `node --test tests/motion.test.mjs tests/browser-motion.test.mjs`  
Expected: PASS.

- [ ] **Step 6: Commit Task 3**

```bash
git add index.html css/style.css js/main.js tests/motion.test.mjs tests/browser-motion.test.mjs
git commit -m "Polish site motion and add scroll progress"
```

---

### Task 4: Final Full-Suite & Visual Verification

**Files:** none (verification only).

- [ ] **Step 1: Run syntax checks and full test suite**

Run: `node --check js/main.js js/services-arc.js && node --test tests/*.test.mjs`  
Expected: exit 0; all tests pass; no skipped browser tests because Chromium is available.

- [ ] **Step 2: Check static HTTP responses**

Start the existing static test server and fetch `/`, `/css/style.css`, `/js/main.js`, `/js/services-arc.js`; expect HTTP 200 for all.

- [ ] **Step 3: Visual/manual browser verification**

Capture and inspect screenshots at 1440×900 and 390×844 in light and dark themes:
- Hero top with aurora/signal/grid/spotlight and readable copy/CTAs.
- About section with thumbnail and open lightbox (panel fits, close button reachable, caption visible).
- Scrolled state showing progress bar and settled reveals.
- Reduced-motion state: static background, no reveal/spotlight motion, readable content.
- Check widths 320, 360, 390, 768, 1024, 1440 for no horizontal overflow.

- [ ] **Step 4: Clean working tree check**

Run: `git diff --check && git status --short --branch`  
Expected: no whitespace errors; working tree clean on feature branch.

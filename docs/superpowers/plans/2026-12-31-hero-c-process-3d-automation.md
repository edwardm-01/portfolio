# Hero C, 3D Process, Work Label & Automation Implementation Plan

Date: 2026-12-31

## Task 1 — Tests first (expect failures)

1. Update `tests/services-arc.test.mjs`:
   - expect 5 service cards and `service-automation` id.
   - add a 5-card geometry bounds/spacing test.
2. Update `tests/browser-services.test.mjs`:
   - derive card count/focus loops and spacing pairs from rendered cards.
   - use `#service-automation` as the final-card footer anchor.
   - update keyboard expectations for the centered initial card.
3. Rewrite `tests/hero.test.mjs` and `tests/hero-atmosphere.test.mjs`:
   - hero C markup: `.hero-layout`, `.hero-visual` (`aria-hidden`), system card,
     3 rows, 3 floating panels; no old aurora/signal markup.
   - subline includes Automation; h1 accent span.
   - new backdrop layers: grid, 3 blooms, spotlight, vignette; bloom drift and
     gated spotlight rules; reduced-motion covers new selectors.
4. Rewrite `tests/browser-hero-atmosphere.test.mjs` for the new layer selectors.
5. Update `tests/hero.test.mjs` / `tests/challenges.test.mjs` contact count from
   12 to 13.
6. Add `tests/automation-work.test.mjs`:
   - automation card content/landmarks/CTA; footer/meta/JSON-LD mentions.
   - “Our Work” absent from all HTML pages; “Work” nav/footer labels present.
7. Add `tests/process-3d.test.mjs`:
   - existing 4-step structure/copy retained.
   - `.process-step-copy` border/shadow; roadmap perspective + downward tilt;
     hover-gated lift; reduced-motion overrides.
   - browser check: borders visible, 3D transform active, no overflow at
     320/390/1440, reduced-motion disables tilt.
8. Run tests to confirm new/updated tests fail for the expected reasons.

## Task 2 — Implement markup & CSS

1. `index.html`:
   - update meta/OG/Twitter descriptions and JSON-LD.
   - rename nav/footer “Our Work” → “Work”; add Automation footer link/blurb.
   - rebuild hero markup with approved C visual while preserving copy/CTAs/facts.
   - append `#service-automation` card.
2. `404.html`, `blog/index.html`: rename Work labels, add Automation footer link,
   update footer blurb.
3. `css/style.css`:
   - replace hero styles/backdrop/runtime rules with Bright Architectural Glass
     layout, variables, backdrop layers, system card, floating panels, dark
     theme overrides, responsive rules and reduced-motion coverage.
   - add process card border/shadow/perspective/tilt and hover/reduced-motion
     rules.
   - keep hero pointer spotlight and focus/CTA usability.
4. `js/main.js`: set centered initial arc focus derived from card count.

## Task 3 — Verify

1. `node --test tests/*.test.mjs` → all pass.
2. `node --check js/main.js js/services-arc.js`.
3. Capture light/dark screenshots at 1440/900/390/320 and check no horizontal
   overflow, readable contrast, 5-card arc geometry, hero compact mobile,
   process 3D/borders.
4. Commit on `feat/hero-c-process-3d`.

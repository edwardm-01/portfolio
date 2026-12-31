# Mobile Work Section Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the overlapping horizontal project strip on phones with premium, fully visible stacked case-file cards.

**Architecture:** Mobile-only CSS overrides appended after existing project and hover rules inside a `@media (max-width: 767px)` block. No HTML or JS changes. A new browser/static test file pins layout, visibility, overflow and desktop preservation.

**Tech Stack:** Static HTML/CSS, Node test runner, existing CDP Chromium helper.

**Spec:** `docs/superpowers/specs/2026-12-31-mobile-projects-redesign.md`

## Global Constraints

- Preserve all project copy, anchors, statuses, tags, details and links.
- Preserve desktop/tablet layout at `min-width: 768px`.
- No horizontal overflow at 320px and wider.
- No new dependencies, JavaScript or build step.
- Keep hover behavior gated by `@media (hover: hover)`.
- Respect `prefers-reduced-motion`.

## Review Focus

- Hybrid/desktop browsers narrower than 768px that still match `(hover: hover)` must not restore the absolute-overlay project body.
- Long status text ("Independent product in development") must wrap rather than overflow at 320px.
- Blueprint node chips must stay inside the card and stack vertically at 320px and 390px.
- Non-first cards must lose their negative start margin and rotation.
- Desktop at 1440px must keep the horizontal fanned-deck project region.

---

### Task 1: Mobile case-file layout and browser coverage

**Files:**
- Modify: `css/style.css`
- Test: `tests/mobile-projects.test.mjs`

**Interfaces:**
- Consumes: existing `.projects-grid`, `.project-card`, `.project-media`, `.project-body`, `.project-header`, `.project-status`, `.project-tags`, `.case-study-details`, `.project-links`, `.projects-footnote` markup.
- Produces: mobile-only CSS rules inside a final `@media (max-width: 767px)` project block.

- [ ] **Step 1: Write the failing test**

Create `tests/mobile-projects.test.mjs` with static assertions that a `@media (max-width: 767px)` block sets `.projects-grid` to a single-column grid with no horizontal scroll, removes card overlap/rotation, shows the gradient top edge, restores the interactive media/body to normal document flow, stacks blueprint nodes vertically, and makes project CTAs full-width.

Add browser tests using `tests/helpers/cdp.mjs` that at 390px and 320px assert:
- every card is in normal flow with `top >= previous bottom`
- no card extends past the container or viewport horizontally
- all three titles, overviews, tags, details summaries and CTAs have visible layout boxes
- card `rotate` is `none`, start margins are `0`, and grid has no horizontal overflow
- interactive media and body are not absolutely positioned
- blueprint node wrappers stack vertically inside the blueprint panel
- CTA buttons are at least 44px tall
- at 1440px, `.projects-grid` still uses flex layout, horizontal overflow and non-full-width cards

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/mobile-projects.test.mjs`
Expected: FAIL because the mobile project overrides do not exist yet.

- [ ] **Step 3: Implement the mobile CSS**

Append one `@media (max-width: 767px)` block after the existing project polish rules (near the final mobile overrides) with:
- `.projects-grid` one-column CSS grid, `gap: 1.25rem`, `padding: 1.5rem 0 0.5rem`, `overflow: visible`, no scroll snap.
- `.projects-grid .project-card` and `:nth-child(n)` rules: `width: 100%`, no flex basis, `margin-inline-start: 0`, `rotate: none`, larger radius, layered soft shadow, hover/focus lift disabled.
- `.project-card::after`: static `scaleX(1)` gradient top edge.
- Interactive card overrides including `:hover`/`:focus-within` so media and body stay in normal flow, content remains visible and body uses normal background.
- Mobile media framing: 16:10 visual media; blueprint media auto height with vertical `.blueprint-nodes`, downward rotated connector icons and full-width node chips.
- Body hierarchy: column-reverse header (status above title), status dot and wrapping, title scale/letter-spacing, overview/tag sizing, full-width summary row and full-width 48px CTA.
- Footnote alignment and readable sizing.

- [ ] **Step 4: Run focused tests and verify pass**

Run: `node --test tests/mobile-projects.test.mjs`
Expected: all tests PASS.

- [ ] **Step 5: Run full suite**

Run: `node --test tests/*.test.mjs`
Expected: all tests PASS.

- [ ] **Step 6: Capture and inspect 390px/320px light and dark screenshots**

Use the existing CDP helper to capture the Work section at 390x844 and 320x720 in light and dark themes. Confirm cards are stacked, content is visible, blueprint nodes fit, bottom navigation does not cover card content, and the visual result feels premium.

- [ ] **Step 7: Commit**

```bash
git add css/style.css tests/mobile-projects.test.mjs docs/superpowers/specs/2026-12-31-mobile-projects-redesign.md docs/superpowers/plans/2026-12-31-mobile-projects-redesign.md
git commit -m "feat: redesign projects for small screens"
```

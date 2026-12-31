# Hero C, 3D Process, Work Label & Automation Service Design

Date: 2026-12-31
Status: Approved

## Intent

Move the portfolio to the approved **C — Bright Architectural Glass** hero, make
the existing “How I Work” roadmap feel slightly three-dimensional with borders
that pop, rename the “Our Work” nav label to “Work”, and add a dedicated
Business Process Automation service.

## Approved decisions

### Hero — Bright Architectural Glass

- Light canvas `#f7f6f2` with subtle architectural grid, soft blue/violet/amber
  blooms, navy ink typography and cobalt accent `#2563eb`.
- Two-column layout on wide screens: left copy, right 3D glass system visual.
  The visual contains a rounded dark “Business systems” card with three rows
  (Websites, Software, IT support) and three floating frosted glass panels
  (Websites, Software, Infrastructure).
- Keep the existing hero copy, eyebrow, heading, description, CTAs, next-step
  line, trust facts, IDs/anchors and CTA destinations. Wrap “Keep IT running.”
  in an accent span so it can use the cobalt accent. Add Automation to the
  service subline: `Business websites · Custom software · Automation · IT support & networks`.
- Keep the pointer spotlight layer (reduced-motion aware) inside the new
  backdrop; replace the old aurora, dot pattern, horizon glow, gradient layer
  and signal-map SVG with grid + three blooms + spotlight + bottom vignette.
- Adapt the same visual language for the dark theme: deep navy canvas, softer
  glows, dark frosted panels, brighter borders. All hero content remains readable
  in both themes.
- Hide the decorative visual below 768px so the mobile hero stays compact and
  the primary CTA remains above the fold.

### Process — existing roadmap with pop borders and low-angle 3D

- Keep the existing `<ol class="process-roadmap">` with four
  `<li class="process-step">` items (Understand · Plan · Build · Improve),
  numbers, copy, alternating desktop layout and reveal behaviour unchanged.
- Add a bordered card treatment to `.process-step-copy` with a visible gradient/
  accent border and layered depth shadow that reads clearly in light and dark
  themes.
- Apply a subtle upward perspective (`rotateX` positive with shared
  perspective) so the roadmap feels viewed from below, without changing layout
  order or making text hard to read.
- Hover lift stays inside a hover-capability media query. Reduced motion removes
  the tilt/hover transforms and transitions.

### Navigation label

- Rename “Our Work” to “Work” in the primary nav and footer on `index.html`,
  `404.html`, and `blog/index.html`. Keep all hrefs unchanged.

### Business Process Automation service

- Append a fifth service card `<article class="service-card" id="service-automation" tabindex="-1">`
  after Consulting so existing card order and challenge mappings stay intact.
- Content: workflow mapping/automation opportunities, connected forms/records/
  notifications/approvals, practical integrations with existing tools; business
  value focused on reducing repetitive admin and errors.
- Add automation to footer service links/blurbs, meta/OG/Twitter descriptions,
  JSON-LD `knowsAbout` and `serviceType`, and the hero service subline.
- Existing arc JS reads the card count dynamically; the centered initial focus
  becomes the middle card (`Math.floor((cards.length - 1) / 2)`).

## Constraints

- Static HTML/CSS/JS, no build step or frameworks; no horizontal overflow at
  320px+; no-JS readability; light/dark themes; reduced-motion support.
- Keep the services fan arc as the single signature interaction.
- Update tests first to cover 5 cards, Work rename, hero C structure/atmosphere,
  process borders/3D, and automation metadata.

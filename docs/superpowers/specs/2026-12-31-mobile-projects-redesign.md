# Mobile Work Section Redesign

## Intent

Make the Selected Work section feel intentional, premium and easy to scan on phones, where the current desktop-style fanned card strip causes overlap and hides project content.

## Goals

- Show each project as a complete, readable card without horizontal scrolling, overlap or rotation on screens below 768px.
- Keep all project copy, links, statuses, technology tags and expandable case studies unchanged.
- Match the existing Bright Architectural Glass visual language and the app-like mobile bottom navigation.

## Non-goals

- No changes to tablet or desktop project layout.
- No new JavaScript, dependencies or build step.
- No changes to project data or copy.

## Approaches considered

1. **Stacked case-file cards (chosen)** — full-width cards in a vertical stack. Every project is visible immediately; strongest readability and accessibility.
2. **Swipeable project deck** — horizontal snap cards with a peek of the next project. Compact, but hides two of three projects until swiped and makes expanded case studies less comfortable.

## Design

- Below 767px, the project region becomes a single-column grid with a 1.25rem gap and no horizontal overflow.
- Cards lose their overlap, rotation, fixed width and hover lift. Each card is full-width with a larger rounded radius, a crisp border, a soft shadow and a slim cobalt-to-violet top accent that is always visible.
- Project media keeps a 16:10 frame. Blueprint panels switch from a wrapped horizontal row to a centered vertical pipeline with downward connectors.
- The card body uses a clear hierarchy: status pill with a colored status dot, bold project title, readable overview, wrapped technology chips, a full-width expandable breakdown row and a full-width 48px action button.
- Project cards and footnote align with the section's container edges. Existing light/dark theme tokens are used throughout.

## Constraints

- Preserve static HTML/CSS/JS with no build step.
- Preserve all existing copy, anchors, test identifiers and accessibility attributes.
- No horizontal overflow at 320px and above.
- Hover effects remain gated by hover media queries.
- Respect `prefers-reduced-motion`.
- Keep desktop and tablet behavior at 768px and above unchanged.

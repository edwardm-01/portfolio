# Tablet Work Layout: Stacked Case-File Cards

## Intent

The Selected Work section fell back to the desktop fanned card strip at 768px. On a 768×1024 tablet the three cards overlapped, clipped their copy, and pushed the third card off-screen. Make tablet project cards fully readable without changing the desktop deck.

## Goals

- Use the readable case-file card layout from phones on tablet widths from 768px through 1023px.
- Keep every project title, overview, tag, expandable breakdown and CTA visible without horizontal scrolling or card overlap.
- Center cards with a comfortable reading width so the section still feels intentional on portrait and landscape tablets.

## Non-goals

- No changes to the horizontal fanned deck at 1024px and above.
- No changes to project copy, markup, JavaScript, dependencies or build setup.
- No changes to phone layouts.

## Approaches considered

1. **Stacked cards (chosen)** — extend the existing phone case-file layout to 1023px and cap cards at 42rem. Cards stay fully readable and centered; the section is taller.
2. **Two-column tablet grid** — more compact vertically, but 340px cards feel tight and a third card leaves an unbalanced grid.
3. **One-card tablet carousel** — compact, but hides projects behind swiping and makes case-study details less comfortable.

## Design

- Change the project media query from `max-width: 767px` to `max-width: 1023px`.
- Keep the single-column grid and center its items, with cards capped at `42rem`.
- Preserve all existing phone card rules, hover gating, reduced-motion behavior and desktop rules at 1024px and above.
- Extend browser tests to cover stacked centered cards at 768×1024 and 1023×900, and the fanned deck at 1024px and 1440px.

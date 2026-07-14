# Future Log — inline swap with motion (revision)

## Context

The first version of the embedded Future Log (see `2026-07-13-future-log-design.md`) replaced the *entire* Monthly+Daily split with a full-width carousel, with an instant, unanimated swap. This revision changes both of those decisions:

1. **Only the Monthly pane's slot changes.** The Daily pane stays mounted and visible at all times, exactly as it always is — Future Log never removes or replaces it.
2. **The swap animates.** Toggling between the Monthly pane and Future Log now slides horizontally (with a fade), instead of snapping instantly.

## What changes

- `app/page.tsx`: the Monthly pane's slot becomes an `AnimatePresence`-wrapped stack of two `motion.div`s — one holding the normal `MonthlyCarousel` (`key="monthly-pane"`), one holding the Future Log `MonthlyCarousel` (`key="future-log"`) — sliding in from the right / out to the left when opening, and the reverse when closing. `DailyCarousel` moves outside this stack, rendered unconditionally as a fixed sibling, so it never disappears or remounts.
- The floating chevron button keeps its same role (toggle) and effectively the same visual position — since Daily pane is now always present, the button naturally continues to sit right at the boundary between the Monthly slot and the Daily pane, just anchored to the Monthly slot's own right edge instead of the whole row's center.
- `MonthlyCarousel`'s `hideBorder` prop is removed — it existed only to suppress the divider when Future Log took over the full width, which no longer happens (Daily pane is always adjacent now, so the divider should always show).
- Selecting a day inside Future Log still returns to the Monthly pane (closing Future Log) and sets `currentDay`, now also triggering the "closing" slide direction.

## Motion details

Reuses the app's existing carousel animation pattern exactly (same `AnimatePresence`/`custom`/`variants` technique already used for month-to-month and day-to-day navigation), just on the x-axis instead of y: `enter`/`exit` offset ±24px with a fade, `duration: 0.2`. A `direction` value (1 = opening Future Log, -1 = closing it, including via day-selection) picked at the moment of toggling drives which side the incoming/outgoing pane slides from/to. The Monthly slot's wrapping container clips overflow, so the sliding pane is contained within its own boundary rather than visually spilling into the Daily pane during the transition.

## Out of scope (unchanged from the original spec)

- The sidebar's "Future Log" nav item.
- A condensed multi-month view — Future Log is still just another instance of the same single-month-at-a-time carousel.

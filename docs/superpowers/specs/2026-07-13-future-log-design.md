# Future Log (embedded) — design

## Context

The sidebar has had a dead "Future Log" placeholder since the app's scaffold. This adds a real Future Log, embedded directly into the Monthly/Daily Log page (not a separate route): a way to browse ahead into future months independently of wherever the Monthly pane currently sits, and jump to a day from there.

## What it is

Future Log reuses the exact same carousel component already used for the Monthly pane (`MonthlyCarousel`) — same day-row rendering, same ±1 scroll/peek navigation, same scroll-to-far-edge continuity. The only difference is state: it gets its own `currentMonth` position, completely independent of the Monthly pane's, defaulting to **next month** when opened. Browsing ahead in Future Log never moves the Monthly pane's own position.

## Navigation

- A floating circular button with a right-chevron (`›`), vertically centered, positioned on the border between the Monthly and Daily panes. Clicking it swaps the entire Monthly+Daily split for the Future Log carousel at full width (no slide/fade transition between the two layouts — a plain instant swap, consistent with how the month-jump calendar snaps rather than animates for a non-sequential jump).
- While Future Log is showing, a floating left-chevron (`‹`) button sits in the same spot, returning to the normal Monthly+Daily split.
- Selecting a day row inside Future Log returns to the split view AND sets that day as the current day (jumping the Daily pane there, same as clicking a day row in the Monthly pane today) — the Monthly pane's own displayed month is untouched by this.

## Implementation approach

- `MonthlyCarousel` gains one small addition: an optional `hideBorder?: boolean` prop (default `false`) that omits its `border-r` divider — needed because in Future Log mode it's the only pane, and the divider line has no sibling to divide from.
- `app/page.tsx` gains: `futureLogMonth`/`setFutureLogMonth` state (defaulting to next month), a `showFutureLog` boolean, and the two floating chevron buttons. When `showFutureLog` is true, render one `MonthlyCarousel` (full width, `hideBorder`) wired to `futureLogMonth`/`setFutureLogMonth` and an `onSelectDay` that sets `currentDay` and flips `showFutureLog` back to `false`; otherwise render the existing split view exactly as today.
- No new component file, no new data model — this is pure reuse of the existing carousel plus a small amount of page-level state and layout branching.

## Out of scope

- The sidebar's "Future Log" nav item stays as-is (unrelated dead placeholder) — this pass only adds the floating-button entry point described above, not a routing change.
- Any slide/fade transition when swapping between the split view and the full-width Future Log view.
- A condensed multi-month-at-once view (this reuses the existing single-month-at-a-time carousel exactly as-is).

## Testing

No new pure logic — this is state + layout branching + prop reuse. Verified manually via `yarn dev` + Playwright: the forward/back buttons toggle the layout correctly, Future Log opens on next month independent of the Monthly pane's position, selecting a day there returns to the split view on that day, and the Monthly pane's own position is unaffected by Future Log navigation.

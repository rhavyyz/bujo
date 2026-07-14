# Collections in the horizontal carousel — design

## Context

The Monthly/Daily Log page currently cycles between two views in the left slot — "Monthly" and "Future Log" — via two fixed-direction floating arrows, while the Daily pane always stays put. This adds a third view, "Collections": in this app's context, a single freeform notes area per month (not the general undated-page bullet-journal concept), embedded in the same cycling carousel.

## Locked decisions (from user input)

- **Cycle order:** Monthly → Future → Collections → Monthly → ... (forward); the reverse for the left arrow.
- **Shared month position:** Monthly, Future, and Collections all read/write the *same* `currentMonth` — there is no longer an independent `futureLogMonth`. Switching views changes which lens you're looking through, not which month you're looking at. Scrolling ±1 month in any of the three views moves that one shared position for all three.
- **Notes UI:** one large freeform `<textarea>` per month, auto-saving on every change (no explicit save action) — distinct from the day-scoped task/event/note entries.

## Architecture

### Shared carousel shell (refactor)

`MonthlyCarousel` and the new Collections view need identical mechanics — peek labels, wheel/scroll ±1-month navigation, the render-time slide-direction derivation, and scroll-to-far-edge continuity — around completely different content (a day-list vs. a notes textarea). Rather than duplicate this non-trivial logic a second time, it's extracted into a new component:

**`components/monthly-daily/month-carousel-shell.tsx`** — takes `currentMonth`, `onChangeMonth`, and `children: (month: Date) => ReactNode`. Owns everything currently in `MonthlyCarousel` except the day-list rendering itself (peek labels, `goTo`, `handleWheel`, the direction-derivation logic, the scroll-edge `useLayoutEffect`, the `AnimatePresence`/`motion.div` wrapper). Calls `children(currentMonth)` inside the animated wrapper.

`MonthlyCarousel` becomes a thin wrapper: same external props as today (`selectedDay`, `onSelectDay`, `getEntriesForDate`, `currentMonth`, `onChangeMonth`), rendering `<MonthCarouselShell>` with a render function that produces the existing month-label + `MonthDayRow` list. No consumer of `MonthlyCarousel` needs to change.

**`components/monthly-daily/collections-carousel.tsx`** (new) — same shell, different content: a month label + a full-height `<textarea>` bound to that month's notes.

### Data model

- `lib/date.ts` gains `toMonthKey(date: Date): string` → `"YYYY-MM"`, mirroring the existing `toISODate`. Pure, unit-tested like the rest of that file.
- `lib/collections-storage.ts` (new) — `loadCollectionNotes()`/`saveCollectionNotes(data)`, a `Record<string, string>` (month-key → notes text) persisted to a new localStorage key (`bujo:collections`), SSR-guarded, with the same malformed-shape guard added to `lib/storage.ts` after the earlier final review (reject non-plain-objects after `JSON.parse`).
- `hooks/use-collection-notes.ts` (new) — mirrors `hooks/use-entries.ts`: owns the `Record<string, string>` in state, loads/saves via the storage module, exposes `getNotesForMonth(month)` / `setNotesForMonth(month, text)`.

### Page wiring

`app/page.tsx`:
- Removes `futureLogMonth`; `currentMonth`/`setCurrentMonth` is now shared by all three views.
- Replaces the `showFutureLog: boolean` toggle with `view: "monthly" | "future" | "collections"` plus a `viewDirection` (same role as the current `futureLogDirection` — drives both the pane-slide and the title-word-slide animations).
- `cycleView(direction: 1 | -1)` rotates `view` through `["monthly", "future", "collections"]` modulo 3, setting `viewDirection` to the fixed value matching which arrow was pressed (same "arrows never change direction" behavior already shipped for two views, generalized to three).
- Selecting a day inside the Future view still returns to Monthly (`view = "monthly"`, direction −1) and sets `currentDay`, unchanged from today. Collections has no day-list, so no day-selection path exists there.
- The header title swaps between "Monthly"/"Future"/"Collections" using the same word-slide technique already shipped, keyed on `view` instead of a boolean.
- Three mutually-exclusive `AnimatePresence` branches (keyed `"monthly"` / `"future"` / `"collections"`) replace the current two-way ternary; `MonthlyCarousel` is used for both "monthly" and "future" (identical props except `onSelectDay`), `CollectionsCarousel` for "collections".

## Interaction summary

- Right arrow: Monthly → Future → Collections → Monthly → ... (forward slide).
- Left arrow: Monthly → Collections → Future → Monthly → ... (reverse slide).
- Within any of the three views, scrolling/peeking ±1 month moves the one shared `currentMonth` — visible immediately if you switch to another view.
- Collections' textarea has no save button; every keystroke updates state and persists.
- Daily pane is completely unaffected by any of this, as already established.

## Out of scope

- The sidebar's "Collections" and "Future Log" nav items (stay as dead placeholders — this pass only affects the embedded carousel).
- Multiple named collections / undated pages (the general bullet-journal "collections" concept) — this is specifically one freeform note per month.
- Rich text formatting in the notes textarea (plain text only).

## Testing

`toMonthKey` gets a unit test in `lib/date.test.ts` (pure function, same style as the rest of the file). Everything else (shell extraction, new carousel, page wiring, persistence) is manually verified via `yarn dev` + Playwright, consistent with how the rest of this page's interactive behavior has been verified all session: cycling through all three views in both directions, confirming the shared month position, confirming notes persist across reload, confirming the Daily pane and Monthly-pane read-only behavior are unaffected.

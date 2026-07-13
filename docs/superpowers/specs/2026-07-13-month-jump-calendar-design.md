# Month-jump calendar — design

## Context

The `MonthlyCarousel` (left pane of the Monthly/Daily Log view) currently only moves one month at a time, via scroll or the ±1 peek labels. This adds a way to jump directly to an arbitrary month: a calendar icon next to the "Monthly/Daily Log" title opens a month picker, and selecting a month snaps the Monthly pane straight there. The Daily pane (right) is untouched by this — the two panes remain independently navigable, consistent with the app's existing design.

## Scope

- Affects the Monthly pane only. The Daily pane's current day is unaffected by picking a month here.
- The picker selects a month (not a specific day) — a dedicated year + 12-month grid, not the existing day-by-day `MiniCalendar`.
- Jumping snaps instantly, no slide animation (arbitrary month jumps have no natural up/down direction, unlike the existing ±1 peek navigation).

## State: lifting `currentMonth`

`MonthlyCarousel` currently owns its displayed month as local, uncontrolled state:

```ts
const [currentMonth, setCurrentMonth] = useState(() => startOfMonth(new Date()));
```

This becomes a controlled prop, following the exact pattern already used for `currentDay`/`onChangeDay` on `DailyCarousel`:

- `app/page.tsx` gains `const [currentMonth, setCurrentMonth] = useState(() => startOfMonth(new Date()))` and passes `currentMonth`/`onChangeMonth={setCurrentMonth}` to `MonthlyCarousel`.
- `MonthlyCarousel`'s props gain `currentMonth: Date` and `onChangeMonth: (date: Date) => void`; its internal `useState` for the month is removed, and every place it currently calls `setCurrentMonth(...)` (inside `goTo`) calls `onChangeMonth(...)` instead.
- The header's month picker also calls `onChangeMonth` directly (via `setCurrentMonth` in `page.tsx`), with `direction` reset to `0` so no slide animation plays for an arbitrary jump (as opposed to the existing `goTo(-1|1)` path used by scroll/peek navigation, which keeps its slide + scroll-to-edge behavior unchanged).

## New component: `MonthPicker`

`components/monthly-daily/month-picker.tsx` — a compact year + month-grid picker, visually consistent with the existing `MiniCalendar` (same button sizing/hover treatment):

- A year label (e.g. "2026") with prev/next-year icon buttons (`‹`/`›`), navigating a local `displayYear` state initialized from the `currentMonth` prop's year.
- A 3×4 grid of month abbreviations (Jan–Dec). Clicking one calls `onSelectMonth(new Date(displayYear, monthIndex, 1))`.
- The month matching `currentMonth` (same year and month) is bold — the same "current selection" convention `MiniCalendar` uses for today's date, monochrome (font-weight only, no color).

Props: `{ currentMonth: Date; onSelectMonth: (date: Date) => void }`.

## Trigger: `ContentHeader`'s action slot

`ContentHeader` currently renders an empty `<div />` as a right-aligned placeholder. It gains an optional prop:

```ts
{ title: string; subtitle?: string; actions?: React.ReactNode }
```

`actions`, when provided, renders in that slot instead of the empty div. This keeps `ContentHeader` generic (it doesn't know about calendars or months) while letting `app/page.tsx` supply the page-specific control.

`app/page.tsx` passes a small inline trigger as `actions`: a calendar icon button (lucide-react `Calendar`, ghost variant, icon-sm — matching the existing icon-as-structural-chrome convention) wrapped in the existing `Popover`/`PopoverTrigger`/`PopoverContent` primitives, with `MonthPicker` as the popover's content. Selecting a month calls `onSelectMonth` (which updates `currentMonth` in `page.tsx`) and closes the popover.

## Files

**New:** `components/monthly-daily/month-picker.tsx`

**Modified:**
- `components/content-header.tsx` — add optional `actions` prop.
- `app/page.tsx` — lift `currentMonth` state, render the calendar trigger + popover as `ContentHeader`'s `actions`.
- `components/monthly-daily/monthly-carousel.tsx` — convert `currentMonth` from local state to controlled props (`currentMonth`, `onChangeMonth`); the header-jump path sets `direction = 0` (no slide) while the existing `goTo(-1|1)` path (scroll/peek) keeps its current slide + scroll-to-edge behavior unchanged.

## Testing

No new pure logic to unit-test — `MonthPicker` is presentational (reuses `addMonths`-equivalent year math via plain `Date` arithmetic, no new `lib/date.ts` function needed since navigating by year is just `new Date(year ± 1, month, 1)`). Verified manually via `yarn dev` + Playwright: opening the picker, navigating years, selecting a month snaps the Monthly pane there instantly (no slide), the Daily pane is unaffected, and the currently-displayed month is bolded in the grid.

## Out of scope

- Jumping the Daily pane along with the Monthly pane.
- A day-level picker in the header (that's what the Monthly pane's own scroll/peek navigation is for).
- Any change to the existing ±1 peek/scroll slide-animation behavior.

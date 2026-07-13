# Monthly/Daily Log view — design

## Context

The bujo scaffold (dark monochrome theme, Space Mono, literal bullet-journal glyphs, collapsible sidebar) was built as a prior pass with a static "Today" placeholder page. This is the first real feature view: the sidebar's "Monthly Log" item becomes "Monthly/Daily Log" — a split-pane view where the left pane cycles through months (classic bujo-style list of days) and the right pane cycles through days (the existing entry-glyph list), each pane behaving as an independent vertical carousel driven by scroll. "Today" is removed from the sidebar; this view becomes the app's new default `/` page.

Design was worked out interactively via the brainstorming skill's visual companion (mockups shown in-browser; the user picked between rendered options at each step).

## Locked design decisions

**Carousel mechanics (applies identically to both panes)**
- Each pane is a fixed-height flex column: `[prev peek label] [current content, flex:1] [next peek label]`.
- The "current" unit (one day for the daily pane, one month for the monthly pane) fills the main content area. If its content is taller than the available space it scrolls internally.
- Peek labels show only the immediately adjacent unit (current − 1 and current + 1) — never more than that — as a compact, clickable text label (date or month name, arrow-hinted, e.g. "↑ Thu, Jul 11" / "↓ Sat, Jul 13", "↑ June 2026" / "↓ August 2026"). No content preview in the peek, just the label.
- Advancing to the next/previous unit happens two ways: (1) scrolling the current content to its top/bottom edge and continuing to scroll past it, or (2) clicking a peek label directly.
- Transition is animated via `motion` (the framer-motion successor package, React 19 compatible): outgoing current content slides out in the direction of travel while the incoming content slides in from the opposite edge, using `AnimatePresence`. Peek labels update to reflect the new current ± 1 immediately.

**Cross-pane link**
- Clicking a specific day row inside the Monthly pane's current-month list sets the Daily pane's current day to that date.
- This is the only link between the panes. Scrolling one pane does not move the other. Changing the Daily pane's day does not change the Monthly pane's current month.

**Initial state**
- On load, current day = today; current month = the month containing today.
- Within the Monthly pane's day list, the row matching the Daily pane's current day is highlighted (bold + left border), if that day falls within the month currently shown.

**Monthly pane content (list style, not calendar grid)**
- One row per day in the current month: day-of-month + weekday abbreviation, plus either a one-line summary (first entry's glyph + text, with "+N more" if there are additional entries for that day) or a dimmed "no entries" placeholder.

**Data (static, no persistence — matches original scaffold scope)**
- Placeholder entries are reshaped from the current flat `todayEntries` array into `Record<isoDate, Entry[]>`, keyed by ISO date string, in `lib/entries.ts`.
- Coverage expands to a small deterministic range around today (today ± ~10 days) so both carousels have real variety to scroll through; days outside that range have no entries.
- The existing `Entry` type (task/event/note, status open/done/migrated) and the glyph rendering (`entry-glyph.tsx`, `entry-list.tsx`) are reused as-is for the Daily pane's current-day content.
- New small hand-rolled date helpers in `lib/date.ts` (no date library dependency): `addDays`, `addMonths`, `getMonthDays`, `formatDayLabel`, `formatMonthLabel`, `isSameDay`, `toISODate`.

**Sidebar changes**
- Remove the "Today" nav item entirely.
- Rename "Monthly Log" → "Monthly/Daily Log"; it becomes the sidebar's default-active item (since it now renders at `/`).
- "Index", "Future Log", "Collections" are unchanged (still inert placeholders).

**Routing**
- The Monthly/Daily Log view replaces the current `app/page.tsx` (the old static "Today" placeholder content is removed/superseded). No new route is added.

## Components

- `components/monthly-daily/daily-carousel.tsx` — client component, owns `currentDay` state (or receives it if lifted — see below), renders peek-prev/current/peek-next for days, wires the scroll-boundary + click handlers and the `motion` transition.
- `components/monthly-daily/monthly-carousel.tsx` — client component, owns `currentMonth` state, same peek/scroll/click/animation mechanics; current content renders the month's day-list via `month-day-row.tsx`; clicking a row calls an `onSelectDay(date)` callback passed down from the page.
- `components/monthly-daily/month-day-row.tsx` — one row in the monthly list: date, weekday, entry summary or "no entries", clickable, highlighted when it matches the Daily pane's current day.
- `components/monthly-daily/peek-label.tsx` — shared compact clickable label used by both carousels.
- `app/page.tsx` — becomes the Monthly/Daily Log page: renders `ContentHeader` plus a two-column flex split containing `<MonthlyCarousel onSelectDay={setCurrentDay} currentDay={currentDay} />` and `<DailyCarousel day={currentDay} />`. `currentDay` state is lifted to this page component since it's the cross-link source of truth; `currentMonth` state stays local to `MonthlyCarousel` since nothing else needs it.

## Dependency

- Add `motion` (npm package `motion`) for the `AnimatePresence`/slide-transition mechanics. No other new dependencies.

## Out of scope for this pass

Real persistence/CRUD for entries (still static placeholder data), calendar-grid alternative view, Index/Future Log/Collections pages, keyboard navigation, touch/swipe gestures beyond native wheel/trackpad scroll, deep-linkable URLs per day/month.

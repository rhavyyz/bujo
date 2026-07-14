# Jump counter — design

## Context

Tasks that get migrated forward repeatedly should surface how many times that's happened, so a task that keeps getting pushed back stands out. This adds a per-entry jump count derived from the existing migrate action (the ↗ icon in the Daily pane's hover actions), rendered as a badge with an escalating visual treatment once a task has been migrated 4+ times, plus a way to trace a migrated-away (dead) entry to the copy it produced.

## Scope

- Applies only to `task` entries — the only type that can be migrated. Events/notes are unaffected.
- Rendered in `EntryList`/`EntryRow` (the Daily pane) only. `MonthDayRow`'s compact per-day summary in the Monthly/Future panes is unaffected — no badge there.
- Covers: counting jumps, badge rendering + thresholds, hover layout, and the migrated-entry "go to where it went" link.

## Data model

`lib/entries.ts`'s `Entry` gains three optional fields:

```ts
export interface Entry {
  ...
  jumpCount?: number;      // times this entry's lineage has been migrated
  migratedToId?: string;   // set only on a migrated (dead) entry: id of the copy it produced
  migratedToDate?: string; // ISO date of that copy
}
```

`migrateEntry` changes:
- The dead original additionally gets `migratedToId: copy.id` and `migratedToDate: toKey`, alongside its existing `status: "migrated"`.
- The new copy gets `jumpCount: (original.jumpCount ?? 0) + 1`, alongside its existing `status: "open"`.

The count only ever increments on migration. Completing, editing, or deleting a task never touches it.

## Badge rendering & thresholds

In `EntryRow` (`components/entry-list.tsx`), at the row's right end:

- `jumpCount` undefined or `0` → nothing rendered, no layout change from today.
- `jumpCount` 1–3 → a small circular badge (~17px, `border-radius: 999px`, background `#b91c1c`, white text) showing the number. Row otherwise unchanged.
- `jumpCount` 4+ → the badge background switches to purple (`#a855f7`), and the entire row background becomes that same dark red (`#b91c1c`), with light text/glyph colors for contrast.

These are deliberate one-off literal colors, not existing design-system tokens — the app's palette is otherwise strictly monochrome; this is the sole intentional exception (an alert state).

## Hover layout

Today, `EntryRowActions` reserves its width permanently in the row's flex layout and only toggles opacity on `group-hover` (the icons are invisible-but-present at rest). To let the badge sit flush at the row's true right edge at rest and get out of the way on hover, per the approved mockup:

- `EntryRowActions`'s wrapper switches from a normal reserved-width flex child to `absolute right-1`, still opacity-toggled on `group-hover` as today.
- The badge remains a normal-flow flex child at the end of the row. On `group-hover` it gets a `-translate-x-[42px]` transform so it slides left, out from under where the action icons fade in.
- 42px is the two hover icon buttons' combined width as built in the approved mockup; adjust at implementation time if the real rendered icon spacing differs — the intent is "just enough to clear the icons," not the literal number.

## Migrated-entry link

The dead entry's existing `(migrated)` annotation in `components/entry-list.tsx` becomes clickable whenever `migratedToId`/`migratedToDate` are set:

- Renders as `(migrated → {formatDayLabel(date)})` — reusing the existing `formatDayLabel` from `lib/date.ts` (no new date-formatting helper needed), same muted tertiary color, underlined, `cursor-pointer`.
- `EntryList` gains an `onJumpToEntry: (date: Date) => void` prop, threaded through from `app/page.tsx` via `DailyCarousel`.
- Clicking it calls a new function in `app/page.tsx` mirroring the existing `jumpToCurrentDay`:

  ```ts
  function jumpToDate(date: Date) {
    setCurrentDay(date);
    setCurrentMonth(startOfMonth(date));
    setScrollToDayToken((token) => token + 1);
  }
  ```

  This reuses the exact mechanism already built for clicking the "Today" label: the Daily pane shows the target date directly, and the Monthly/Future pane snaps to that month and scrolls to the day via the existing `scrollRequest` plumbing in `MonthCarouselShell`.

## Files

**Modified:**
- `lib/entries.ts` — add `jumpCount`, `migratedToId`, `migratedToDate` to `Entry`; update `migrateEntry`.
- `components/entry-list.tsx` — render the badge, the 4+ alert row styling, and the clickable migrated link.
- `components/monthly-daily/entry-row-actions.tsx` — switch to absolute positioning for the hover-reveal layout.
- `app/page.tsx` — add `jumpToDate`, thread `onJumpToEntry` down through `DailyCarousel` → `EntryList`.
- `components/monthly-daily/daily-carousel.tsx` — pass `onJumpToEntry` through to `EntryList`.

No new files.

## Testing

Extend `migrateEntry`'s existing unit tests to assert `jumpCount` increments and carries forward correctly across repeated migrations, and that `migratedToId`/`migratedToDate` are set on the dead entry. Verified manually via `yarn dev` + Playwright: badge appears/hides at the right counts, the hover slide doesn't clip or overlap the action icons, the 4+ alert styling renders correctly, and clicking a migrated link jumps the Daily pane and scrolls the Monthly/Future pane to the right day.

## Out of scope

- Any change to `MonthDayRow`'s compact per-day list (Monthly/Future panes).
- Decrementing or resetting the count — there's no "undo migrate" feature that would make this relevant.
- A configurable threshold — the "4" cutoff is hardcoded per the approved design.
- Any change to non-task entry types.

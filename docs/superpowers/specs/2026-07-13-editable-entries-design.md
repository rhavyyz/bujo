# Editable entries — design

## Context

The Monthly/Daily Log view currently renders entries (tasks, events, notes) from a
hardcoded placeholder dataset in `lib/entries.ts` (`buildPlaceholderEntries` /
module-level `entriesByDate` singleton), built for the carousel feature where
static data was an explicit, deliberate scope decision. This pass replaces that
placeholder data with real, user-editable entries: create, edit, toggle
done/open, migrate, and delete — persisted so they survive a page reload.

## Persistence

Entries persist to the browser's `localStorage` for now. The user's stated
future direction is to swap this for a JSON file stored on Google Drive, so the
persistence mechanism is isolated behind a single module (`lib/storage.ts`)
rather than called ad hoc — the goal is a one-file swap later, not a
speculative abstraction layer beyond that.

## Data model

`Entry` (in `lib/entries.ts`) gains one field:

```ts
export type EntryType = "task" | "event" | "note";
export type EntryStatus = "open" | "done" | "migrated";

export interface Entry {
  id: string;
  type: EntryType;
  status?: EntryStatus;
  text: string;
  time?: string; // optional, 24h "HH:MM", any entry type
}
```

- `time` is optional and available on any entry type (not restricted to
  events). Entries without a time simply render without one.
- `text` may contain multiple lines (notes especially may be longer than a
  single line).

Storage shape: a single localStorage key (`bujo:entries`) holding the JSON of
`Record<string /* ISO date */, Entry[]>` — the same shape the in-memory state
already uses today, just persisted.

`buildPlaceholderEntries` and the module-level `entriesByDate` singleton are
removed entirely. A fresh install (or cleared localStorage) starts with no
entries.

## Architecture & state management

State is lifted into `app/page.tsx`, mirroring the existing pattern already
used for `currentDay` (lifted to the common parent, passed to both carousels as
props/callbacks) — no new architectural concept is introduced.

- **`hooks/use-entries.ts`** (new) — a client-only hook that owns
  `Record<string, Entry[]>` in React state. On mount, loads from
  `lib/storage.ts`; on every change, persists back to it. Exposes:
  - `getEntriesForDate(date: Date): Entry[]`
  - `addEntry(date: Date, input: { type: EntryType; text: string; time?: string }): void`
  - `updateEntryText(date: Date, id: string, text: string): void`
  - `updateEntryTime(date: Date, id: string, time: string | undefined): void`
  - `toggleDone(date: Date, id: string): void` (tasks only)
  - `migrateEntry(date: Date, id: string, toDate: Date): void`
  - `deleteEntry(date: Date, id: string): void`

  Each mutation calls a corresponding pure function in `lib/entries.ts` to
  compute the next `Record<string, Entry[]>`, then `setState`s it.

- **`lib/entries.ts`** — keeps the types above; becomes a set of pure
  functions operating on a `Record<string, Entry[]>` passed in and returned
  out (no module-level state, no I/O). Exactly the same testable shape as
  today's file, just without the singleton:
  - `getEntriesForDate(data, date)`
  - `addEntry(data, date, input)` — generates a new id (`crypto.randomUUID()`),
    default `status: "open"` for tasks, no status for events/notes.
  - `updateEntryText(data, date, id, text)`
  - `updateEntryTime(data, date, id, time)`
  - `toggleDone(data, date, id)` — flips `"open"` ↔ `"done"`; no-op on
    non-task entries.
  - `migrateEntry(data, fromDate, id, toDate)` — sets the original entry's
    `status` to `"migrated"` in place (it stays on `fromDate`, frozen/inert)
    and inserts a new entry (`status: "open"`, fresh id, same `type`/`text`/
    `time`) on `toDate`.
  - `deleteEntry(data, date, id)`

- **`lib/storage.ts`** (new) — `loadEntries(): Record<string, Entry[]>` and
  `saveEntries(data): void`, backed by `localStorage`, guarded for SSR
  (`typeof window === "undefined"` returns `{}` / no-ops).

- `MonthlyCarousel` and `DailyCarousel` receive entries data and the mutation
  callbacks as props from `page.tsx` instead of importing a singleton getter.
  `MonthDayRow` (Monthly pane) stays exactly as it is today — read-only,
  click-to-navigate — just fed from props instead of the old import.

## Daily pane interactions

All editing lives in the Daily pane only; the Monthly pane stays read-only and
navigational, unchanged from today.

- **Edit text** — clicking an entry's text turns it into an auto-growing
  multi-line textarea in place. Saves on blur or Ctrl+Enter; Esc cancels and
  reverts.
- **Toggle done** — clicking the glyph on a task flips `open` ↔ `done`
  (strikethrough + dimmed, as today). No-op on events/notes (their glyph isn't
  clickable).
- **Hover actions** — hovering a row reveals small icon buttons at the row's
  right edge: migrate (↗, tasks only) and delete (×, all types).
- **Migrate** — clicking ↗ opens a popover containing a compact month-grid
  mini-calendar (built from existing `lib/date.ts` helpers — `getMonthDays`,
  `addMonths`, `formatMonthLabel`, `isSameDay`, `toISODate` — no new
  date-picker dependency). Clicking a day in the grid calls `migrateEntry` with
  that date as the target and closes the popover.
- **Delete** — clicking × opens a small confirm popover ("Delete this entry?"
  with Delete/Cancel buttons) before calling `deleteEntry`.
- **Add entry** — a quiet "+ add entry" row at the bottom of the day's list.
  Clicking it reveals:
  - a 3-button type toggle (•/○/—) — selection shown via bold text + background
    (matching the existing no-color active-state convention), defaulting to
    task (•)
  - a text input (multi-line capable; Enter submits, Shift+Enter inserts a
    newline)
  - an optional native `<input type="time">`, blank by default
  Submitting with empty (whitespace-only) text is a no-op. On submit, calls
  `addEntry` and resets the row back to its collapsed "+ add entry" state.

Migrated entries are frozen: no text-edit, no glyph-toggle, no migrate action —
only delete remains available, in case the user wants to remove the historical
record entirely.

## New shadcn primitive

`components/ui/popover.tsx`, added via `npx shadcn@latest add popover` — used
for both the delete-confirm popover and the migrate mini-calendar popover.
Radix-based, no new dependency beyond the already-installed `radix-ui` package.

## Files

**New:**
- `lib/storage.ts`
- `hooks/use-entries.ts`
- `components/monthly-daily/add-entry-row.tsx`
- `components/monthly-daily/mini-calendar.tsx`
- `components/monthly-daily/entry-row-actions.tsx` (migrate/delete popovers, hover-revealed)
- `components/ui/popover.tsx` (shadcn-generated)

**Modified:**
- `lib/entries.ts` — placeholder data removed; pure mutation functions and `time` field added
- `components/entry-list.tsx` — interactive rows (inline edit, toggle, hover actions)
- `components/entry-glyph.tsx` — clickable for tasks
- `components/monthly-daily/daily-carousel.tsx` — consumes entries/mutations via props instead of the old singleton import; renders `AddEntryRow`
- `components/monthly-daily/monthly-carousel.tsx` — consumes entries via props instead of the old singleton import
- `app/page.tsx` — owns `useEntries()`, passes data + callbacks down
- `lib/entries.test.ts` — rewritten against the new pure functions

## Testing

`lib/entries.test.ts` is rewritten to unit-test the pure mutation functions
(`addEntry`, `updateEntryText`, `updateEntryTime`, `toggleDone`, `migrateEntry`,
`deleteEntry`, `getEntriesForDate`) against plain `Record<string, Entry[]>`
fixtures — same node-environment, no-DOM style as the current test file.

`lib/storage.ts` and `hooks/use-entries.ts` are thin browser-glue code (this
project deliberately has no jsdom/component-testing setup) and are verified
manually via `yarn dev` + Playwright instead, consistent with how the carousel
feature was verified.

## Out of scope for this pass

- Monthly pane editing (stays read-only/navigational)
- Structured recurring entries, reminders, notifications
- Any Google Drive / remote persistence (explicitly deferred — `lib/storage.ts`
  exists specifically to make that swap easy later, but this pass only
  implements the localStorage backend)
- Undo/redo, edit history
- Multi-select / bulk actions

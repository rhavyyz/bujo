# Editable Entries Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the hardcoded placeholder entries in the Monthly/Daily Log with real entries the user can create, edit, toggle done, migrate, and delete, persisted across reloads.

**Architecture:** `lib/entries.ts` becomes a set of pure functions operating on a `Record<string, Entry[]>` passed in and returned out (no module-level singleton). A new `hooks/use-entries.ts` owns that record in React state, loading it from and saving it to `lib/storage.ts` (a thin `localStorage` wrapper). `app/page.tsx` calls the hook once and passes the data + mutation callbacks down as props to `MonthlyCarousel` (read-only) and `DailyCarousel` (fully interactive), mirroring the existing pattern already used for lifting `currentDay`.

**Tech Stack:** Next.js 16 / React 19 / TypeScript, Tailwind v4, `radix-ui` (Popover primitive, hand-written wrapper — no new dependency), `motion` (existing carousel animations, untouched), Vitest (node environment, no DOM).

## Global Constraints

- Persist entries via `localStorage` only (key `bujo:entries`) — no remote/Google Drive backend this pass; `lib/storage.ts` exists specifically to make that swap a one-file change later.
- All editing is confined to the Daily pane. The Monthly pane stays read-only/click-to-navigate, unchanged.
- No new npm dependencies. The Popover primitive is hand-written against the already-installed `radix-ui` package, following the exact pattern of the existing `components/ui/tooltip.tsx`.
- Monochrome design system: selection/active state is shown via font-weight + background only, never color/hue.
- Base text sizing/density matches the existing Daily/Monthly panes (12–13px, Space Mono, `text-text-tertiary` for de-emphasized text).
- `yarn lint` and `yarn tsc --noEmit` must stay clean after every task.

---

### Task 1: Entry model & pure mutation functions

**Files:**
- Modify: `lib/entries.ts` (full replacement)
- Modify: `lib/entries.test.ts` (full replacement)

**Interfaces:**
- Produces: `Entry` (`{ id, type, status?, text, time? }`), `EntryType`, `EntryStatus`, `EntriesByDate` (`Record<string, Entry[]>`), `NewEntryInput` (`{ type, text, time? }`), and pure functions `getEntriesForDate(data, date)`, `addEntry(data, date, input)`, `updateEntryText(data, date, id, text)`, `updateEntryTime(data, date, id, time)`, `toggleDone(data, date, id)`, `migrateEntry(data, fromDate, id, toDate)`, `deleteEntry(data, date, id)` — all consumed by Task 2's hook.

- [ ] **Step 1: Write the new test file**

Replace the full contents of `lib/entries.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import {
  addEntry,
  deleteEntry,
  getEntriesForDate,
  migrateEntry,
  toggleDone,
  updateEntryText,
  updateEntryTime,
  type EntriesByDate,
} from "./entries";

const day = new Date(2026, 6, 12);
const otherDay = new Date(2026, 6, 13);

describe("getEntriesForDate", () => {
  it("returns an empty array when there is no data for the date", () => {
    expect(getEntriesForDate({}, day)).toEqual([]);
  });

  it("returns the entries stored under the date's ISO key", () => {
    const data: EntriesByDate = { "2026-07-12": [{ id: "1", type: "note", text: "hi" }] };
    expect(getEntriesForDate(data, day)).toEqual([{ id: "1", type: "note", text: "hi" }]);
  });
});

describe("addEntry", () => {
  it("appends a new task with status 'open' and a generated id", () => {
    const result = addEntry({}, day, { type: "task", text: "Buy milk" });
    const entries = getEntriesForDate(result, day);
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ type: "task", status: "open", text: "Buy milk" });
    expect(entries[0].id).toBeTruthy();
  });

  it("does not set a status on events or notes", () => {
    const result = addEntry({}, day, { type: "note", text: "Idea" });
    expect(getEntriesForDate(result, day)[0].status).toBeUndefined();
  });

  it("includes an optional time when provided", () => {
    const result = addEntry({}, day, { type: "event", text: "Dentist", time: "15:00" });
    expect(getEntriesForDate(result, day)[0].time).toBe("15:00");
  });

  it("appends to existing entries on the same date without touching other dates", () => {
    const withFirst = addEntry({}, day, { type: "note", text: "First" });
    const withSecond = addEntry(withFirst, day, { type: "note", text: "Second" });
    expect(getEntriesForDate(withSecond, day)).toHaveLength(2);
  });
});

describe("updateEntryText", () => {
  it("replaces the text of the matching entry", () => {
    const data = addEntry({}, day, { type: "note", text: "Old" });
    const id = getEntriesForDate(data, day)[0].id;
    const updated = updateEntryText(data, day, id, "New");
    expect(getEntriesForDate(updated, day)[0].text).toBe("New");
  });
});

describe("updateEntryTime", () => {
  it("sets the time on the matching entry", () => {
    const data = addEntry({}, day, { type: "event", text: "Call" });
    const id = getEntriesForDate(data, day)[0].id;
    const updated = updateEntryTime(data, day, id, "09:30");
    expect(getEntriesForDate(updated, day)[0].time).toBe("09:30");
  });

  it("clears the time when given undefined", () => {
    const data = addEntry({}, day, { type: "event", text: "Call", time: "09:30" });
    const id = getEntriesForDate(data, day)[0].id;
    const updated = updateEntryTime(data, day, id, undefined);
    expect(getEntriesForDate(updated, day)[0].time).toBeUndefined();
  });
});

describe("toggleDone", () => {
  it("flips an open task to done", () => {
    const data = addEntry({}, day, { type: "task", text: "Task" });
    const id = getEntriesForDate(data, day)[0].id;
    const toggled = toggleDone(data, day, id);
    expect(getEntriesForDate(toggled, day)[0].status).toBe("done");
  });

  it("flips a done task back to open", () => {
    const data = addEntry({}, day, { type: "task", text: "Task" });
    const id = getEntriesForDate(data, day)[0].id;
    const done = toggleDone(data, day, id);
    const reopened = toggleDone(done, day, id);
    expect(getEntriesForDate(reopened, day)[0].status).toBe("open");
  });

  it("is a no-op on non-task entries", () => {
    const data = addEntry({}, day, { type: "note", text: "Note" });
    const id = getEntriesForDate(data, day)[0].id;
    const result = toggleDone(data, day, id);
    expect(getEntriesForDate(result, day)[0].status).toBeUndefined();
  });

  it("is a no-op on already-migrated tasks", () => {
    const added = addEntry({}, day, { type: "task", text: "Task" });
    const id = getEntriesForDate(added, day)[0].id;
    const migrated = migrateEntry(added, day, id, otherDay);
    const result = toggleDone(migrated, day, id);
    expect(getEntriesForDate(result, day)[0].status).toBe("migrated");
  });
});

describe("migrateEntry", () => {
  it("marks the original entry as migrated in place", () => {
    const data = addEntry({}, day, { type: "task", text: "Call accountant" });
    const id = getEntriesForDate(data, day)[0].id;
    const result = migrateEntry(data, day, id, otherDay);
    expect(getEntriesForDate(result, day)[0]).toMatchObject({ id, status: "migrated" });
  });

  it("creates a fresh open copy on the target date", () => {
    const data = addEntry({}, day, { type: "task", text: "Call accountant", time: "10:00" });
    const id = getEntriesForDate(data, day)[0].id;
    const result = migrateEntry(data, day, id, otherDay);
    const target = getEntriesForDate(result, otherDay);
    expect(target).toHaveLength(1);
    expect(target[0]).toMatchObject({
      type: "task",
      status: "open",
      text: "Call accountant",
      time: "10:00",
    });
    expect(target[0].id).not.toBe(id);
  });

  it("is a no-op on non-task entries", () => {
    const data = addEntry({}, day, { type: "note", text: "Note" });
    const id = getEntriesForDate(data, day)[0].id;
    const result = migrateEntry(data, day, id, otherDay);
    expect(result).toBe(data);
  });

  it("is a no-op when the entry is already migrated", () => {
    const data = addEntry({}, day, { type: "task", text: "Task" });
    const id = getEntriesForDate(data, day)[0].id;
    const onceMigrated = migrateEntry(data, day, id, otherDay);
    const result = migrateEntry(onceMigrated, day, id, otherDay);
    expect(getEntriesForDate(result, otherDay)).toHaveLength(1);
  });
});

describe("deleteEntry", () => {
  it("removes the matching entry", () => {
    const data = addEntry({}, day, { type: "note", text: "Note" });
    const id = getEntriesForDate(data, day)[0].id;
    const result = deleteEntry(data, day, id);
    expect(getEntriesForDate(result, day)).toEqual([]);
  });

  it("leaves other entries on the same date untouched", () => {
    const withFirst = addEntry({}, day, { type: "note", text: "First" });
    const withSecond = addEntry(withFirst, day, { type: "note", text: "Second" });
    const id = getEntriesForDate(withSecond, day)[0].id;
    const result = deleteEntry(withSecond, day, id);
    expect(getEntriesForDate(result, day)).toHaveLength(1);
    expect(getEntriesForDate(result, day)[0].text).toBe("Second");
  });
});
```

- [ ] **Step 2: Run the tests and verify they fail**

Run: `yarn test lib/entries.test.ts`
Expected: FAIL — `addEntry`, `updateEntryTime`, `migrateEntry`, `deleteEntry`, etc. are not exported yet (only `buildPlaceholderEntries`/`entriesByDate`/`getEntriesForDate` exist currently).

- [ ] **Step 3: Replace `lib/entries.ts`**

```ts
import { toISODate } from "@/lib/date";

export type EntryType = "task" | "event" | "note";
export type EntryStatus = "open" | "done" | "migrated";

export interface Entry {
  id: string;
  type: EntryType;
  status?: EntryStatus;
  text: string;
  time?: string;
}

export type EntriesByDate = Record<string, Entry[]>;

export interface NewEntryInput {
  type: EntryType;
  text: string;
  time?: string;
}

export function getEntriesForDate(data: EntriesByDate, date: Date): Entry[] {
  return data[toISODate(date)] ?? [];
}

export function addEntry(data: EntriesByDate, date: Date, input: NewEntryInput): EntriesByDate {
  const key = toISODate(date);
  const entry: Entry = {
    id: crypto.randomUUID(),
    type: input.type,
    text: input.text,
    ...(input.time ? { time: input.time } : {}),
    ...(input.type === "task" ? { status: "open" as const } : {}),
  };
  const existing = data[key] ?? [];
  return { ...data, [key]: [...existing, entry] };
}

function updateEntryInDate(
  data: EntriesByDate,
  date: Date,
  id: string,
  update: (entry: Entry) => Entry
): EntriesByDate {
  const key = toISODate(date);
  const existing = data[key];
  if (!existing) return data;
  return {
    ...data,
    [key]: existing.map((entry) => (entry.id === id ? update(entry) : entry)),
  };
}

export function updateEntryText(
  data: EntriesByDate,
  date: Date,
  id: string,
  text: string
): EntriesByDate {
  return updateEntryInDate(data, date, id, (entry) => ({ ...entry, text }));
}

export function updateEntryTime(
  data: EntriesByDate,
  date: Date,
  id: string,
  time: string | undefined
): EntriesByDate {
  return updateEntryInDate(data, date, id, (entry) => {
    const next = { ...entry };
    if (time) {
      next.time = time;
    } else {
      delete next.time;
    }
    return next;
  });
}

export function toggleDone(data: EntriesByDate, date: Date, id: string): EntriesByDate {
  return updateEntryInDate(data, date, id, (entry) => {
    if (entry.type !== "task" || entry.status === "migrated") return entry;
    return { ...entry, status: entry.status === "done" ? "open" : "done" };
  });
}

export function migrateEntry(
  data: EntriesByDate,
  fromDate: Date,
  id: string,
  toDate: Date
): EntriesByDate {
  const fromKey = toISODate(fromDate);
  const source = data[fromKey];
  const original = source?.find((entry) => entry.id === id);
  if (!original || original.type !== "task" || original.status === "migrated") {
    return data;
  }

  const migratedOriginal: Entry = { ...original, status: "migrated" };
  const afterFrom: EntriesByDate = {
    ...data,
    [fromKey]: source.map((entry) => (entry.id === id ? migratedOriginal : entry)),
  };

  const toKey = toISODate(toDate);
  const copy: Entry = { ...original, id: crypto.randomUUID(), status: "open" };
  const existingTarget = afterFrom[toKey] ?? [];
  return { ...afterFrom, [toKey]: [...existingTarget, copy] };
}

export function deleteEntry(data: EntriesByDate, date: Date, id: string): EntriesByDate {
  const key = toISODate(date);
  const existing = data[key];
  if (!existing) return data;
  return { ...data, [key]: existing.filter((entry) => entry.id !== id) };
}
```

- [ ] **Step 4: Run the tests and verify they pass**

Run: `yarn test lib/entries.test.ts`
Expected: PASS (all tests green).

- [ ] **Step 5: Lint and typecheck**

Run: `yarn lint && yarn tsc --noEmit`
Expected: both clean. (Other files still importing `buildPlaceholderEntries`/`entriesByDate` will now error — that's expected; Tasks 2–7 remove those call sites. If `tsc`/`lint` fail only on files this task doesn't own, note it and continue; Task 7 is responsible for the final whole-project clean state.)

- [ ] **Step 6: Commit**

```bash
git add lib/entries.ts lib/entries.test.ts
git commit -m "Replace placeholder entry data with pure entry mutation functions"
```

---

### Task 2: Persistence + `useEntries` hook

**Files:**
- Create: `lib/storage.ts`
- Create: `hooks/use-entries.ts`

**Interfaces:**
- Consumes: `Entry`, `EntriesByDate`, `NewEntryInput`, and all mutation functions from Task 1 (`lib/entries.ts`).
- Produces: `useEntries()` returning `{ getEntriesForDate(date), addEntry(date, input), updateEntryText(date, id, text), updateEntryTime(date, id, time), toggleDone(date, id), migrateEntry(date, id, toDate), deleteEntry(date, id) }` — consumed by Task 7 (`app/page.tsx`).

- [ ] **Step 1: Create `lib/storage.ts`**

```ts
import type { EntriesByDate } from "@/lib/entries";

const STORAGE_KEY = "bujo:entries";

export function loadEntries(): EntriesByDate {
  if (typeof window === "undefined") return {};
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) return {};
  try {
    return JSON.parse(raw) as EntriesByDate;
  } catch {
    return {};
  }
}

export function saveEntries(data: EntriesByDate): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}
```

- [ ] **Step 2: Create `hooks/use-entries.ts`**

```ts
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  addEntry,
  deleteEntry,
  getEntriesForDate,
  migrateEntry,
  toggleDone,
  updateEntryText,
  updateEntryTime,
  type Entry,
  type EntriesByDate,
  type NewEntryInput,
} from "@/lib/entries";
import { loadEntries, saveEntries } from "@/lib/storage";

export function useEntries() {
  const [data, setData] = useState<EntriesByDate>({});
  const loaded = useRef(false);

  // Load after mount rather than via useState's lazy initializer — the
  // server always renders {} (no localStorage there), so loading here
  // avoids an SSR/client hydration mismatch.
  useEffect(() => {
    setData(loadEntries());
    loaded.current = true;
  }, []);

  useEffect(() => {
    if (!loaded.current) return;
    saveEntries(data);
  }, [data]);

  const getForDate = useCallback((date: Date): Entry[] => getEntriesForDate(data, date), [data]);

  const add = useCallback((date: Date, input: NewEntryInput) => {
    setData((current) => addEntry(current, date, input));
  }, []);

  const updateText = useCallback((date: Date, id: string, text: string) => {
    setData((current) => updateEntryText(current, date, id, text));
  }, []);

  const updateTime = useCallback((date: Date, id: string, time: string | undefined) => {
    setData((current) => updateEntryTime(current, date, id, time));
  }, []);

  const toggle = useCallback((date: Date, id: string) => {
    setData((current) => toggleDone(current, date, id));
  }, []);

  const migrate = useCallback((date: Date, id: string, toDate: Date) => {
    setData((current) => migrateEntry(current, date, id, toDate));
  }, []);

  const remove = useCallback((date: Date, id: string) => {
    setData((current) => deleteEntry(current, date, id));
  }, []);

  return {
    getEntriesForDate: getForDate,
    addEntry: add,
    updateEntryText: updateText,
    updateEntryTime: updateTime,
    toggleDone: toggle,
    migrateEntry: migrate,
    deleteEntry: remove,
  };
}
```

- [ ] **Step 3: Lint and typecheck**

Run: `yarn lint && yarn tsc --noEmit`
Expected: clean for these two new files (unrelated pre-existing errors from Task 1's removal of the old singleton are still expected until Task 7).

- [ ] **Step 4: Commit**

```bash
git add lib/storage.ts hooks/use-entries.ts
git commit -m "Add localStorage persistence and useEntries hook"
```

---

### Task 3: Mini calendar (date-grid logic + component)

**Files:**
- Modify: `lib/date.ts` (add `getCalendarWeeks`)
- Modify: `lib/date.test.ts` (add tests)
- Create: `components/monthly-daily/mini-calendar.tsx`

**Interfaces:**
- Consumes: `getMonthDays`, `addMonths`, `formatMonthLabel`, `isSameDay` from `lib/date.ts` (existing); `Button` from `components/ui/button.tsx` (existing).
- Produces: `getCalendarWeeks(year, month): (Date | null)[][]` and `<MiniCalendar initialMonth={Date} onSelectDate={(date: Date) => void} />` — consumed by Task 4's migrate popover.

- [ ] **Step 1: Add the failing test to `lib/date.test.ts`**

Append to `lib/date.test.ts` (add `getCalendarWeeks` to the existing import list at the top, then add this new `describe` block at the end of the file):

```ts
// Add getCalendarWeeks to the existing import from "./date" at the top of the file.

describe("getCalendarWeeks", () => {
  it("pads the first week with leading nulls up to the month's starting weekday", () => {
    const weeks = getCalendarWeeks(2026, 6); // July 2026 starts on a Wednesday
    expect(weeks[0]).toEqual([
      null,
      null,
      null,
      new Date(2026, 6, 1),
      new Date(2026, 6, 2),
      new Date(2026, 6, 3),
      new Date(2026, 6, 4),
    ]);
  });

  it("pads the last week with trailing nulls after the month's last day", () => {
    const weeks = getCalendarWeeks(2026, 6);
    const lastWeek = weeks[weeks.length - 1];
    expect(lastWeek).toEqual([
      new Date(2026, 6, 26),
      new Date(2026, 6, 27),
      new Date(2026, 6, 28),
      new Date(2026, 6, 29),
      new Date(2026, 6, 30),
      new Date(2026, 6, 31),
      null,
    ]);
  });

  it("every week has exactly 7 cells", () => {
    const weeks = getCalendarWeeks(2026, 6);
    expect(weeks.every((week) => week.length === 7)).toBe(true);
  });

  it("contains every day of the month exactly once", () => {
    const weeks = getCalendarWeeks(2026, 6);
    const flat = weeks.flat().filter((cell): cell is Date => cell !== null);
    expect(flat).toHaveLength(31);
  });
});
```

- [ ] **Step 2: Run the tests and verify they fail**

Run: `yarn test lib/date.test.ts`
Expected: FAIL — `getCalendarWeeks` is not exported yet.

- [ ] **Step 3: Add `getCalendarWeeks` to `lib/date.ts`**

Add this function after `getMonthDays`:

```ts
export function getCalendarWeeks(year: number, month: number): (Date | null)[][] {
  const days = getMonthDays(year, month);
  const leadingBlanks = days[0].getDay();
  const cells: (Date | null)[] = [
    ...Array.from({ length: leadingBlanks }, () => null),
    ...days,
  ];
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }
  const weeks: (Date | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }
  return weeks;
}
```

- [ ] **Step 4: Run the tests and verify they pass**

Run: `yarn test lib/date.test.ts`
Expected: PASS.

- [ ] **Step 5: Create `components/monthly-daily/mini-calendar.tsx`**

```tsx
"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { addMonths, formatMonthLabel, getCalendarWeeks, isSameDay } from "@/lib/date";
import { Button } from "@/components/ui/button";

interface MiniCalendarProps {
  initialMonth: Date;
  onSelectDate: (date: Date) => void;
}

const WEEKDAY_HEADERS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

export function MiniCalendar({ initialMonth, onSelectDate }: MiniCalendarProps) {
  const [displayMonth, setDisplayMonth] = useState(() => startOfMonth(initialMonth));
  const weeks = getCalendarWeeks(displayMonth.getFullYear(), displayMonth.getMonth());
  const today = new Date();

  return (
    <div className="w-56 text-[12px]">
      <div className="mb-2 flex items-center justify-between">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={() => setDisplayMonth((month) => addMonths(month, -1))}
        >
          ‹
        </Button>
        <span className="label-sm">{formatMonthLabel(displayMonth)}</span>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={() => setDisplayMonth((month) => addMonths(month, 1))}
        >
          ›
        </Button>
      </div>
      <div className="grid grid-cols-7 gap-y-1 text-center text-text-tertiary">
        {WEEKDAY_HEADERS.map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-y-1 text-center">
        {weeks.flat().map((day, index) =>
          day ? (
            <button
              key={day.getTime()}
              type="button"
              onClick={() => onSelectDate(day)}
              className={cn("rounded-md py-1 hover:bg-accent", isSameDay(day, today) && "font-bold")}
            >
              {day.getDate()}
            </button>
          ) : (
            <span key={`blank-${index}`} />
          )
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 6: Lint and typecheck**

Run: `yarn lint && yarn tsc --noEmit`
Expected: clean for these files.

- [ ] **Step 7: Commit**

```bash
git add lib/date.ts lib/date.test.ts components/monthly-daily/mini-calendar.tsx
git commit -m "Add calendar-grid date logic and MiniCalendar component"
```

---

### Task 4: Entry row actions (migrate + delete popovers)

**Files:**
- Create: `components/ui/popover.tsx`
- Create: `components/monthly-daily/entry-row-actions.tsx`

**Interfaces:**
- Consumes: `Entry` from `lib/entries.ts` (Task 1); `MiniCalendar` from Task 3; `Button` from `components/ui/button.tsx`.
- Produces: `<Popover>`, `<PopoverTrigger>`, `<PopoverContent>` (shadcn-style wrapper); `<EntryRowActions date={Date} entry={Entry} onMigrate={(id, toDate) => void} onDelete={(id) => void} />` — consumed by Task 6's `EntryList`.

- [ ] **Step 1: Create `components/ui/popover.tsx`**

```tsx
"use client"

import * as React from "react"
import { Popover as PopoverPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"

function Popover({ ...props }: React.ComponentProps<typeof PopoverPrimitive.Root>) {
  return <PopoverPrimitive.Root data-slot="popover" {...props} />
}

function PopoverTrigger({
  ...props
}: React.ComponentProps<typeof PopoverPrimitive.Trigger>) {
  return <PopoverPrimitive.Trigger data-slot="popover-trigger" {...props} />
}

function PopoverContent({
  className,
  align = "center",
  sideOffset = 4,
  ...props
}: React.ComponentProps<typeof PopoverPrimitive.Content>) {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        data-slot="popover-content"
        align={align}
        sideOffset={sideOffset}
        className={cn(
          "z-50 w-auto rounded-md border border-border bg-popover p-3 text-popover-foreground outline-none",
          className
        )}
        {...props}
      />
    </PopoverPrimitive.Portal>
  )
}

export { Popover, PopoverTrigger, PopoverContent }
```

- [ ] **Step 2: Create `components/monthly-daily/entry-row-actions.tsx`**

```tsx
"use client";

import { useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { MiniCalendar } from "@/components/monthly-daily/mini-calendar";
import type { Entry } from "@/lib/entries";

interface EntryRowActionsProps {
  date: Date;
  entry: Entry;
  onMigrate: (id: string, toDate: Date) => void;
  onDelete: (id: string) => void;
}

export function EntryRowActions({ date, entry, onMigrate, onDelete }: EntryRowActionsProps) {
  const [migrateOpen, setMigrateOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const canMigrate = entry.type === "task" && entry.status !== "migrated";

  return (
    <span className="flex shrink-0 items-center gap-1 opacity-0 group-hover:opacity-100">
      {canMigrate && (
        <Popover open={migrateOpen} onOpenChange={setMigrateOpen}>
          <PopoverTrigger asChild>
            <Button type="button" variant="ghost" size="icon-xs" aria-label="Migrate entry">
              ↗
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end">
            <MiniCalendar
              initialMonth={date}
              onSelectDate={(toDate) => {
                onMigrate(entry.id, toDate);
                setMigrateOpen(false);
              }}
            />
          </PopoverContent>
        </Popover>
      )}
      <Popover open={deleteOpen} onOpenChange={setDeleteOpen}>
        <PopoverTrigger asChild>
          <Button type="button" variant="ghost" size="icon-xs" aria-label="Delete entry">
            ×
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-48">
          <p className="mb-2">Delete this entry?</p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setDeleteOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="font-bold"
              onClick={() => {
                onDelete(entry.id);
                setDeleteOpen(false);
              }}
            >
              Delete
            </Button>
          </div>
        </PopoverContent>
      </Popover>
    </span>
  );
}
```

- [ ] **Step 3: Lint and typecheck**

Run: `yarn lint && yarn tsc --noEmit`
Expected: clean for these files.

- [ ] **Step 4: Commit**

```bash
git add components/ui/popover.tsx components/monthly-daily/entry-row-actions.tsx
git commit -m "Add popover primitive and entry row migrate/delete actions"
```

---

### Task 5: Add-entry row

**Files:**
- Create: `components/monthly-daily/add-entry-row.tsx`

**Interfaces:**
- Consumes: `EntryType`, `NewEntryInput` from `lib/entries.ts` (Task 1).
- Produces: `<AddEntryRow onAdd={(input: NewEntryInput) => void} />` — consumed by Task 7's `DailyCarousel`.

- [ ] **Step 1: Create `components/monthly-daily/add-entry-row.tsx`**

```tsx
"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import type { EntryType, NewEntryInput } from "@/lib/entries";

interface AddEntryRowProps {
  onAdd: (input: NewEntryInput) => void;
}

const TYPE_OPTIONS: { type: EntryType; glyph: string; label: string }[] = [
  { type: "task", glyph: "•", label: "Task" },
  { type: "event", glyph: "○", label: "Event" },
  { type: "note", glyph: "—", label: "Note" },
];

export function AddEntryRow({ onAdd }: AddEntryRowProps) {
  const [expanded, setExpanded] = useState(false);
  const [type, setType] = useState<EntryType>("task");
  const [text, setText] = useState("");
  const [time, setTime] = useState("");

  function reset() {
    setExpanded(false);
    setType("task");
    setText("");
    setTime("");
  }

  function submit() {
    const trimmed = text.trim();
    if (!trimmed) {
      reset();
      return;
    }
    onAdd({ type, text: trimmed, time: time || undefined });
    reset();
  }

  if (!expanded) {
    return (
      <button
        type="button"
        onClick={() => setExpanded(true)}
        className="px-1 py-1 text-left text-text-tertiary hover:text-foreground"
      >
        + add entry
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-2 rounded-md border border-border p-2">
      <div className="flex gap-1">
        {TYPE_OPTIONS.map((option) => (
          <button
            key={option.type}
            type="button"
            onClick={() => setType(option.type)}
            aria-label={option.label}
            className={cn(
              "w-6 rounded-md py-0.5 text-center text-text-tertiary hover:bg-accent",
              type === option.type && "bg-accent font-bold text-foreground"
            )}
          >
            {option.glyph}
          </button>
        ))}
      </div>
      <textarea
        autoFocus
        rows={1}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            submit();
          }
          if (event.key === "Escape") {
            reset();
          }
        }}
        placeholder="Entry text"
        className="w-full resize-none border-none bg-transparent outline-none placeholder:text-text-tertiary"
      />
      <div className="flex items-center justify-between">
        <input
          type="time"
          value={time}
          onChange={(event) => setTime(event.target.value)}
          className="rounded-md border border-border bg-transparent px-1 py-0.5 text-text-tertiary"
        />
        <div className="flex gap-2">
          <button type="button" onClick={reset} className="text-text-tertiary hover:text-foreground">
            Cancel
          </button>
          <button type="button" onClick={submit} className="font-bold hover:text-foreground">
            Add
          </button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Lint and typecheck**

Run: `yarn lint && yarn tsc --noEmit`
Expected: clean for this file.

- [ ] **Step 3: Commit**

```bash
git add components/monthly-daily/add-entry-row.tsx
git commit -m "Add inline add-entry row for the Daily pane"
```

---

### Task 6: Interactive entry list

**Files:**
- Modify: `components/entry-glyph.tsx` (full replacement)
- Modify: `components/entry-list.tsx` (full replacement)

**Interfaces:**
- Consumes: `Entry` from `lib/entries.ts` (Task 1); `EntryRowActions` from Task 4.
- Produces: `<EntryGlyph entry={Entry} onToggleDone={() => void}>` (`onToggleDone` optional — omitting it keeps the old static-glyph behavior used by `MonthDayRow`); `<EntryList date={Date} entries={Entry[]} onToggleDone={(id) => void} onUpdateText={(id, text) => void} onUpdateTime={(id, time) => void} onMigrate={(id, toDate) => void} onDelete={(id) => void} />` — consumed by Task 7's `DailyCarousel`.

- [ ] **Step 1: Replace `components/entry-glyph.tsx`**

```tsx
import type { Entry } from "@/lib/entries";

function glyphFor(entry: Entry): string {
  if (entry.type === "task") {
    if (entry.status === "done") return "✕";
    if (entry.status === "migrated") return ">";
    return "•";
  }
  if (entry.type === "event") return "○";
  return "—";
}

interface EntryGlyphProps {
  entry: Entry;
  onToggleDone?: () => void;
}

export function EntryGlyph({ entry, onToggleDone }: EntryGlyphProps) {
  const clickable = entry.type === "task" && entry.status !== "migrated" && onToggleDone;

  if (clickable) {
    return (
      <button
        type="button"
        onClick={onToggleDone}
        aria-label={entry.status === "done" ? "Mark as open" : "Mark as done"}
        className="inline-block w-4 shrink-0 text-center text-text-tertiary hover:text-foreground"
      >
        {glyphFor(entry)}
      </button>
    );
  }

  return (
    <span aria-hidden className="inline-block w-4 shrink-0 text-center text-text-tertiary">
      {glyphFor(entry)}
    </span>
  );
}
```

- [ ] **Step 2: Replace `components/entry-list.tsx`**

```tsx
"use client";

import { useState, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";
import type { Entry } from "@/lib/entries";
import { EntryGlyph } from "@/components/entry-glyph";
import { EntryRowActions } from "@/components/monthly-daily/entry-row-actions";

interface EntryListProps {
  date: Date;
  entries: Entry[];
  onToggleDone: (id: string) => void;
  onUpdateText: (id: string, text: string) => void;
  onUpdateTime: (id: string, time: string | undefined) => void;
  onMigrate: (id: string, toDate: Date) => void;
  onDelete: (id: string) => void;
}

export function EntryList({
  date,
  entries,
  onToggleDone,
  onUpdateText,
  onUpdateTime,
  onMigrate,
  onDelete,
}: EntryListProps) {
  return (
    <ul className="flex flex-col gap-1">
      {entries.map((entry) => (
        <EntryRow
          key={entry.id}
          date={date}
          entry={entry}
          onToggleDone={() => onToggleDone(entry.id)}
          onUpdateText={(text) => onUpdateText(entry.id, text)}
          onUpdateTime={(time) => onUpdateTime(entry.id, time)}
          onMigrate={onMigrate}
          onDelete={onDelete}
        />
      ))}
    </ul>
  );
}

interface EntryRowProps {
  date: Date;
  entry: Entry;
  onToggleDone: () => void;
  onUpdateText: (text: string) => void;
  onUpdateTime: (time: string | undefined) => void;
  onMigrate: (id: string, toDate: Date) => void;
  onDelete: (id: string) => void;
}

function EntryRow({
  date,
  entry,
  onToggleDone,
  onUpdateText,
  onUpdateTime,
  onMigrate,
  onDelete,
}: EntryRowProps) {
  const [editing, setEditing] = useState(false);
  const [draftText, setDraftText] = useState(entry.text);
  const [draftTime, setDraftTime] = useState(entry.time ?? "");
  const editable = entry.status !== "migrated";

  function commit() {
    const trimmed = draftText.trim();
    if (trimmed) onUpdateText(trimmed);
    onUpdateTime(draftTime || undefined);
    setEditing(false);
  }

  function cancel() {
    setDraftText(entry.text);
    setDraftTime(entry.time ?? "");
    setEditing(false);
  }

  function handleFieldKeyDown(event: KeyboardEvent) {
    if (event.key === "Enter" && event.ctrlKey) {
      event.preventDefault();
      commit();
    }
    if (event.key === "Escape") {
      cancel();
    }
  }

  return (
    <li className="group flex items-baseline gap-2 px-1 py-0.5">
      <EntryGlyph entry={entry} onToggleDone={onToggleDone} />
      {editing ? (
        <span
          className="flex min-w-0 flex-1 items-center gap-2"
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node)) {
              commit();
            }
          }}
        >
          <textarea
            autoFocus
            rows={1}
            value={draftText}
            onChange={(event) => setDraftText(event.target.value)}
            onKeyDown={handleFieldKeyDown}
            className="min-w-0 flex-1 resize-none border-none bg-transparent outline-none"
          />
          <input
            type="time"
            value={draftTime}
            onChange={(event) => setDraftTime(event.target.value)}
            onKeyDown={handleFieldKeyDown}
            className="shrink-0 rounded-md border border-border bg-transparent px-1 py-0.5 text-[11px] text-text-tertiary"
          />
        </span>
      ) : (
        <span
          role="button"
          tabIndex={editable ? 0 : -1}
          onClick={() => {
            if (!editable) return;
            setDraftText(entry.text);
            setDraftTime(entry.time ?? "");
            setEditing(true);
          }}
          className={cn(
            "min-w-0 flex-1",
            entry.status === "done" && "text-muted-foreground line-through",
            editable && "cursor-text"
          )}
        >
          {entry.time && <span className="mr-2 text-text-tertiary">{entry.time}</span>}
          {entry.text}
        </span>
      )}
      {entry.status === "migrated" && <span className="text-text-tertiary">(migrated)</span>}
      <EntryRowActions date={date} entry={entry} onMigrate={onMigrate} onDelete={onDelete} />
    </li>
  );
}
```

- [ ] **Step 3: Lint and typecheck**

Run: `yarn lint && yarn tsc --noEmit`
Expected: clean for these two files. (`MonthDayRow` still calls `<EntryGlyph entry={...} />` with no `onToggleDone` — that continues to compile since the prop is optional and renders the old static `<span>`.)

- [ ] **Step 4: Commit**

```bash
git add components/entry-glyph.tsx components/entry-list.tsx
git commit -m "Make entry glyph and entry list interactive (edit, toggle, actions)"
```

---

### Task 7: Wire into the app

**Files:**
- Modify: `app/page.tsx` (full replacement)
- Modify: `components/monthly-daily/daily-carousel.tsx` (full replacement)
- Modify: `components/monthly-daily/monthly-carousel.tsx` — replace the `getEntriesForDate` import with a prop

**Interfaces:**
- Consumes: `useEntries` from Task 2; `AddEntryRow` from Task 5; `EntryList` from Task 6.
- Produces: the fully wired page — no further tasks depend on this one besides Task 8's manual verification.

- [ ] **Step 1: Replace `app/page.tsx`**

```tsx
"use client";

import { useState } from "react";
import { ContentHeader } from "@/components/content-header";
import { MonthlyCarousel } from "@/components/monthly-daily/monthly-carousel";
import { DailyCarousel } from "@/components/monthly-daily/daily-carousel";
import { useEntries } from "@/hooks/use-entries";

export default function MonthlyDailyLogPage() {
  const [currentDay, setCurrentDay] = useState(() => new Date());
  const entries = useEntries();

  return (
    <main className="flex flex-1 flex-col overflow-hidden">
      <ContentHeader title="Monthly/Daily Log" />
      <div className="flex flex-1 overflow-hidden">
        <MonthlyCarousel
          selectedDay={currentDay}
          onSelectDay={setCurrentDay}
          getEntriesForDate={entries.getEntriesForDate}
        />
        <DailyCarousel
          currentDay={currentDay}
          onChangeDay={setCurrentDay}
          getEntriesForDate={entries.getEntriesForDate}
          onAddEntry={entries.addEntry}
          onUpdateText={entries.updateEntryText}
          onUpdateTime={entries.updateEntryTime}
          onToggleDone={entries.toggleDone}
          onMigrate={entries.migrateEntry}
          onDelete={entries.deleteEntry}
        />
      </div>
    </main>
  );
}
```

- [ ] **Step 2: Replace `components/monthly-daily/daily-carousel.tsx`**

```tsx
"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { addDays, formatDayLabel, isSameDay, toISODate } from "@/lib/date";
import type { Entry, NewEntryInput } from "@/lib/entries";
import { EntryList } from "@/components/entry-list";
import { AddEntryRow } from "@/components/monthly-daily/add-entry-row";
import { PeekLabel } from "@/components/monthly-daily/peek-label";

interface DailyCarouselProps {
  currentDay: Date;
  onChangeDay: (date: Date) => void;
  getEntriesForDate: (date: Date) => Entry[];
  onAddEntry: (date: Date, input: NewEntryInput) => void;
  onUpdateText: (date: Date, id: string, text: string) => void;
  onUpdateTime: (date: Date, id: string, time: string | undefined) => void;
  onToggleDone: (date: Date, id: string) => void;
  onMigrate: (date: Date, id: string, toDate: Date) => void;
  onDelete: (date: Date, id: string) => void;
}

const slideVariants = {
  enter: (direction: number) => ({ y: direction >= 0 ? 24 : -24, opacity: 0 }),
  center: { y: 0, opacity: 1 },
  exit: (direction: number) => ({ y: direction >= 0 ? -24 : 24, opacity: 0 }),
};

export function DailyCarousel({
  currentDay,
  onChangeDay,
  getEntriesForDate,
  onAddEntry,
  onUpdateText,
  onUpdateTime,
  onToggleDone,
  onMigrate,
  onDelete,
}: DailyCarouselProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const lockedRef = useRef(false);
  const [direction, setDirection] = useState(0);

  const previousDay = addDays(currentDay, -1);
  const nextDay = addDays(currentDay, 1);
  const entries = getEntriesForDate(currentDay);
  const today = new Date();

  function goTo(delta: -1 | 1) {
    if (lockedRef.current) return;
    lockedRef.current = true;
    setDirection(delta);
    onChangeDay(addDays(currentDay, delta));
    window.setTimeout(() => {
      lockedRef.current = false;
    }, 400);
  }

  function handleWheel(event: React.WheelEvent<HTMLDivElement>) {
    const el = contentRef.current;
    if (!el || lockedRef.current) return;

    const atTop = el.scrollTop <= 0;
    const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 1;

    if (event.deltaY < 0 && atTop) {
      event.preventDefault();
      goTo(-1);
    } else if (event.deltaY > 0 && atBottom) {
      event.preventDefault();
      goTo(1);
    }
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <PeekLabel
        position="top"
        label={`↑ ${formatDayLabel(previousDay)}`}
        onClick={() => goTo(-1)}
      />
      <div ref={contentRef} onWheel={handleWheel} className="flex-1 overflow-y-auto px-6 py-4">
        <AnimatePresence initial={false} custom={direction} mode="popLayout">
          <motion.div
            key={toISODate(currentDay)}
            custom={direction}
            variants={slideVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.2 }}
          >
            <div className="label-sm mb-2">
              {formatDayLabel(currentDay)}
              {isSameDay(currentDay, today) ? " · Today" : ""}
            </div>
            {entries.length > 0 ? (
              <EntryList
                date={currentDay}
                entries={entries}
                onToggleDone={(id) => onToggleDone(currentDay, id)}
                onUpdateText={(id, text) => onUpdateText(currentDay, id, text)}
                onUpdateTime={(id, time) => onUpdateTime(currentDay, id, time)}
                onMigrate={(id, toDate) => onMigrate(currentDay, id, toDate)}
                onDelete={(id) => onDelete(currentDay, id)}
              />
            ) : (
              <p className="text-text-tertiary">no entries</p>
            )}
            <AddEntryRow onAdd={(input) => onAddEntry(currentDay, input)} />
          </motion.div>
        </AnimatePresence>
      </div>
      <PeekLabel
        position="bottom"
        label={`↓ ${formatDayLabel(nextDay)}`}
        onClick={() => goTo(1)}
      />
    </div>
  );
}
```

- [ ] **Step 3: Update `components/monthly-daily/monthly-carousel.tsx`**

Remove this line:

```tsx
import { getEntriesForDate } from "@/lib/entries";
```

Replace it with:

```tsx
import type { Entry } from "@/lib/entries";
```

Update the props interface:

```tsx
interface MonthlyCarouselProps {
  selectedDay: Date;
  onSelectDay: (date: Date) => void;
  getEntriesForDate: (date: Date) => Entry[];
}
```

Update the function signature to destructure the new prop:

```tsx
export function MonthlyCarousel({ selectedDay, onSelectDay, getEntriesForDate }: MonthlyCarouselProps) {
```

No other lines in this file change — the existing `entries={getEntriesForDate(day)}` call inside the `days.map(...)` now resolves to the prop instead of the removed import.

- [ ] **Step 4: Lint, typecheck, and build**

Run: `yarn lint && yarn tsc --noEmit && yarn build`
Expected: all three clean. This is the first point where the whole project (not just this task's files) must be error-free — if `yarn build` surfaces anything left over from earlier tasks, fix it here.

- [ ] **Step 5: Run the full test suite**

Run: `yarn test`
Expected: PASS (all `lib/date.test.ts` and `lib/entries.test.ts` tests green).

- [ ] **Step 6: Commit**

```bash
git add app/page.tsx components/monthly-daily/daily-carousel.tsx components/monthly-daily/monthly-carousel.tsx
git commit -m "Wire useEntries into the Monthly/Daily Log page"
```

---

### Task 8: Manual verification

**Files:** none (verification only; fix-and-recommit if anything fails)

- [ ] **Step 1: Start the dev server**

Run: `yarn dev` (pick a free port if 3000 is taken, e.g. `yarn dev -- -p 3100`)

- [ ] **Step 2: Verify with Playwright**

Save and run this script (adjust the port to match Step 1), using the `playwright` package already available via the sibling `gemphub` project's `node_modules` (as used for prior manual verification in this project) or any locally available Playwright install:

```js
const { chromium } = require("playwright");

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const errors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });

  await page.goto("http://localhost:3100/");

  // Add an entry
  await page.click("text=+ add entry");
  await page.fill("textarea[placeholder='Entry text']", "Verify editable entries");
  await page.keyboard.press("Enter");
  await page.waitForSelector("text=Verify editable entries");

  // Toggle done
  await page.click("text=Verify editable entries >> xpath=../button[1]");

  // Reload and confirm persistence
  await page.reload();
  await page.waitForSelector("text=Verify editable entries");

  console.log("Errors:", errors);
  await browser.close();
})();
```

Expected: the entry appears immediately after adding, survives the reload (confirming `localStorage` persistence), and `errors` is an empty array.

- [ ] **Step 3: Manually confirm the remaining interactions in the browser**

Using the running dev server, confirm each of the following (this script only covers add + persistence; the rest is quick to check by hand):
- Clicking an entry's text turns it into an editable field; typing and pressing Ctrl+Enter saves the change.
- Clicking a task's glyph toggles it between open and done (strikethrough).
- Hovering a task reveals the migrate (↗) and delete (×) buttons; hovering an event/note reveals only delete.
- Clicking ↗ opens the mini-calendar; picking a date moves the task there (original becomes dimmed/"(migrated)", the new date shows an open copy).
- Clicking × opens a "Delete this entry?" confirmation; canceling keeps the entry, confirming removes it.
- The Monthly pane (left) reflects all of the above but stays read-only — clicking a row only navigates the Daily pane, no inline editing there.

- [ ] **Step 4: Stop the dev server**

Stop only the server started in Step 1 (match its exact port/PID) — do not use a broad `pkill -f "next dev"`, which would also kill any other Next.js dev server already running on the machine.

- [ ] **Step 5: Fix and recommit if anything failed**

If any check in Steps 2–3 failed, fix the relevant file from Tasks 1–7, rerun `yarn lint && yarn tsc --noEmit`, and commit the fix separately with a message describing what was broken.

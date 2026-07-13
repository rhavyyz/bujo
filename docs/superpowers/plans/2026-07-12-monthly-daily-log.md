# Monthly/Daily Log Carousel View Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the static "Today" placeholder page with a split-pane Monthly/Daily Log view — a month carousel on the left and a day carousel on the right, each independently scrollable with clickable prev/next peek labels and an animated slide transition, cross-linked so clicking a day in the month list jumps the day pane there.

**Architecture:** Two sibling client components (`MonthlyCarousel`, `DailyCarousel`) each render a fixed-height `[peek][content][peek]` column and drive navigation via a wheel-boundary handler plus peek clicks; `app/page.tsx` lifts the shared `currentDay` state that links them. Pure date/entry logic lives in `lib/date.ts` and `lib/entries.ts` and is unit-tested; the carousels themselves are hand-implemented and verified via a manual browser pass, since jsdom can't exercise real scroll geometry.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript, Tailwind v4, `motion` (React 19-compatible framer-motion successor) for `AnimatePresence` transitions, Vitest for pure-logic unit tests.

## Global Constraints

- Project conventions: Next.js 16 App Router, React 19, TypeScript, Tailwind v4, yarn as package manager (existing `bujo` scaffold).
- Design tokens already exist and must be reused, not redefined: `--color-text-tertiary` (utility `text-text-tertiary`), `--color-border` (utility `border-border`), `--color-sidebar-*` tokens, Space Mono already wired as the sole font.
- Data stays static/placeholder — no persistence, no CRUD, no backend. This pass only reshapes and expands the existing hardcoded entries.
- No new UI/animation dependency beyond `motion`. No date-math library (native `Date` + `Intl.DateTimeFormat` only).
- No component-testing framework is introduced. Only the pure functions in `lib/date.ts` and `lib/entries.ts` get TDD unit tests (Vitest, node environment). The carousel components are verified via a manual build/lint/browser-screenshot pass in the final task.
- Peeks show only current ± 1 unit (one day or one month away) — never more — as a compact clickable text label, no content preview.
- The cross-pane link is one-directional only: clicking a day row in the Monthly pane sets the Daily pane's current day. Nothing makes the Monthly pane's current month follow the Daily pane.
- The Monthly/Daily Log view replaces `app/page.tsx` entirely (no new route); it becomes the sidebar's default-active item at `/`. The "Today" nav item is removed.

---

### Task 1: Vitest setup + date utilities

**Files:**
- Create: `vitest.config.ts`
- Create: `lib/date.ts`
- Test: `lib/date.test.ts`
- Modify: `package.json` (add `vitest` devDependency and `"test": "vitest run"` script)

**Interfaces:**
- Produces: `toISODate(date: Date): string`, `addDays(date: Date, amount: number): Date`, `addMonths(date: Date, amount: number): Date`, `getMonthDays(year: number, month: number): Date[]` (month is 0-indexed, matches `Date.getMonth()`), `isSameDay(a: Date, b: Date): boolean`, `formatWeekday(date: Date): string`, `formatDayLabel(date: Date): string`, `formatMonthLabel(date: Date): string` — all exported from `lib/date.ts`.

- [ ] **Step 1: Install Vitest**

Run: `yarn add -D vitest`
Expected: `package.json` devDependencies gain `vitest`, `yarn.lock` updates.

- [ ] **Step 2: Add the Vitest config**

Create `vitest.config.ts`:

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
  },
});
```

- [ ] **Step 3: Add the test script**

In `package.json`, add to `"scripts"`:

```json
"test": "vitest run"
```

- [ ] **Step 4: Write the failing tests**

Create `lib/date.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import {
  addDays,
  addMonths,
  formatDayLabel,
  formatMonthLabel,
  formatWeekday,
  getMonthDays,
  isSameDay,
  toISODate,
} from "./date";

describe("toISODate", () => {
  it("formats a date as YYYY-MM-DD with zero-padding", () => {
    expect(toISODate(new Date(2026, 0, 5))).toBe("2026-01-05");
  });

  it("pads single-digit months and days", () => {
    expect(toISODate(new Date(2026, 6, 12))).toBe("2026-07-12");
  });
});

describe("addDays", () => {
  it("adds positive days within the same month", () => {
    expect(toISODate(addDays(new Date(2026, 6, 12), 3))).toBe("2026-07-15");
  });

  it("subtracts days crossing a month boundary", () => {
    expect(toISODate(addDays(new Date(2026, 6, 1), -1))).toBe("2026-06-30");
  });
});

describe("addMonths", () => {
  it("returns the first day of the target month regardless of the input day", () => {
    expect(toISODate(addMonths(new Date(2026, 0, 31), 1))).toBe("2026-02-01");
  });

  it("wraps across a year boundary", () => {
    expect(toISODate(addMonths(new Date(2026, 11, 15), 1))).toBe("2027-01-01");
  });
});

describe("getMonthDays", () => {
  it("returns 31 days for July", () => {
    expect(getMonthDays(2026, 6)).toHaveLength(31);
  });

  it("returns 28 days for February in a non-leap year", () => {
    expect(getMonthDays(2026, 1)).toHaveLength(28);
  });

  it("returns 29 days for February in a leap year", () => {
    expect(getMonthDays(2024, 1)).toHaveLength(29);
  });
});

describe("isSameDay", () => {
  it("is true for the same calendar day at different times", () => {
    expect(isSameDay(new Date(2026, 6, 12, 1), new Date(2026, 6, 12, 23))).toBe(true);
  });

  it("is false for different calendar days", () => {
    expect(isSameDay(new Date(2026, 6, 12), new Date(2026, 6, 13))).toBe(false);
  });
});

describe("formatWeekday", () => {
  it("formats the short weekday name", () => {
    expect(formatWeekday(new Date(2026, 6, 12))).toBe("Sun");
  });
});

describe("formatDayLabel", () => {
  it("formats as 'Weekday, Mon D'", () => {
    expect(formatDayLabel(new Date(2026, 6, 12))).toBe("Sun, Jul 12");
  });
});

describe("formatMonthLabel", () => {
  it("formats as 'Month YYYY'", () => {
    expect(formatMonthLabel(new Date(2026, 6, 1))).toBe("July 2026");
  });
});
```

- [ ] **Step 5: Run tests to verify they fail**

Run: `yarn test`
Expected: FAIL — `lib/date.ts` does not exist yet (module not found).

- [ ] **Step 6: Implement `lib/date.ts`**

```ts
export function toISODate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDays(date: Date, amount: number): Date {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  result.setDate(result.getDate() + amount);
  return result;
}

export function addMonths(date: Date, amount: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + amount, 1);
}

export function getMonthDays(year: number, month: number): Date[] {
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  return Array.from({ length: daysInMonth }, (_, index) => new Date(year, month, index + 1));
}

export function isSameDay(a: Date, b: Date): boolean {
  return toISODate(a) === toISODate(b);
}

const WEEKDAY_FORMATTER = new Intl.DateTimeFormat("en-US", { weekday: "short" });
const MONTH_DAY_FORMATTER = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
const MONTH_YEAR_FORMATTER = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" });

export function formatWeekday(date: Date): string {
  return WEEKDAY_FORMATTER.format(date);
}

export function formatDayLabel(date: Date): string {
  return `${formatWeekday(date)}, ${MONTH_DAY_FORMATTER.format(date)}`;
}

export function formatMonthLabel(date: Date): string {
  return MONTH_YEAR_FORMATTER.format(date);
}
```

- [ ] **Step 7: Run tests to verify they pass**

Run: `yarn test`
Expected: PASS — all `lib/date.test.ts` cases green.

- [ ] **Step 8: Commit**

```bash
git add package.json yarn.lock vitest.config.ts lib/date.ts lib/date.test.ts
git commit -m "Add date utilities for the monthly/daily carousel views"
```

---

### Task 2: Reshape entries into a date-keyed placeholder dataset

**Files:**
- Modify: `lib/entries.ts` (replace the flat `todayEntries` export)
- Test: `lib/entries.test.ts`

**Interfaces:**
- Consumes: `addDays(date: Date, amount: number): Date` and `toISODate(date: Date): string` from `lib/date.ts` (Task 1).
- Produces: `Entry`, `EntryType`, `EntryStatus` (unchanged shape), `buildPlaceholderEntries(today?: Date): Record<string, Entry[]>`, `entriesByDate: Record<string, Entry[]>`, `getEntriesForDate(date: Date): Entry[]` — all exported from `lib/entries.ts`. `entry-list.tsx` and `entry-glyph.tsx` are unchanged and continue to consume `Entry`/`EntryStatus` exactly as before.

- [ ] **Step 1: Write the failing tests**

Create `lib/entries.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { addDays, toISODate } from "./date";
import { buildPlaceholderEntries, getEntriesForDate } from "./entries";

describe("buildPlaceholderEntries", () => {
  const fixedToday = new Date(2026, 6, 12);

  it("places an open task and a done task on today", () => {
    const entries = buildPlaceholderEntries(fixedToday);
    expect(entries[toISODate(fixedToday)]).toEqual([
      { id: "2", type: "task", text: "Finish design spec" },
      { id: "3", type: "task", status: "done", text: "Buy notebook" },
    ]);
  });

  it("places a note the day before today", () => {
    const entries = buildPlaceholderEntries(fixedToday);
    expect(entries[toISODate(addDays(fixedToday, -1))]).toEqual([
      { id: "1", type: "note", text: "Idea: weekly review page" },
    ]);
  });

  it("places an event the day after today", () => {
    const entries = buildPlaceholderEntries(fixedToday);
    expect(entries[toISODate(addDays(fixedToday, 1))]).toEqual([
      { id: "4", type: "event", text: "Dentist @ 3pm" },
    ]);
  });

  it("places a migrated task three days after today", () => {
    const entries = buildPlaceholderEntries(fixedToday);
    expect(entries[toISODate(addDays(fixedToday, 3))]).toEqual([
      { id: "5", type: "task", status: "migrated", text: "Call accountant" },
    ]);
  });

  it("has no entry for a day far outside the placeholder range", () => {
    const entries = buildPlaceholderEntries(fixedToday);
    expect(entries[toISODate(addDays(fixedToday, 8))]).toBeUndefined();
  });
});

describe("getEntriesForDate", () => {
  it("returns an empty array for a date with no placeholder entries", () => {
    const farDate = addDays(new Date(), 100);
    expect(getEntriesForDate(farDate)).toEqual([]);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `yarn test`
Expected: FAIL — `buildPlaceholderEntries` and `getEntriesForDate` are not exported yet.

- [ ] **Step 3: Implement the new `lib/entries.ts`**

Replace the full file contents:

```ts
import { addDays, toISODate } from "@/lib/date";

export type EntryType = "task" | "event" | "note";
export type EntryStatus = "open" | "done" | "migrated";

export interface Entry {
  id: string;
  type: EntryType;
  status?: EntryStatus;
  text: string;
}

export function buildPlaceholderEntries(today: Date = new Date()): Record<string, Entry[]> {
  const entries: Record<string, Entry[]> = {};

  entries[toISODate(addDays(today, -1))] = [
    { id: "1", type: "note", text: "Idea: weekly review page" },
  ];
  entries[toISODate(today)] = [
    { id: "2", type: "task", text: "Finish design spec" },
    { id: "3", type: "task", status: "done", text: "Buy notebook" },
  ];
  entries[toISODate(addDays(today, 1))] = [
    { id: "4", type: "event", text: "Dentist @ 3pm" },
  ];
  entries[toISODate(addDays(today, 3))] = [
    { id: "5", type: "task", status: "migrated", text: "Call accountant" },
  ];

  return entries;
}

export const entriesByDate: Record<string, Entry[]> = buildPlaceholderEntries();

export function getEntriesForDate(date: Date): Entry[] {
  return entriesByDate[toISODate(date)] ?? [];
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `yarn test`
Expected: PASS — all `lib/entries.test.ts` and `lib/date.test.ts` cases green.

- [ ] **Step 5: Run the full app typecheck/lint to confirm no other file broke**

Run: `yarn lint`
Expected: Fails or warns on `app/page.tsx`, which still imports the removed `todayEntries` — this is expected here and gets fixed in Task 7. Confirm the *only* errors reported are about `todayEntries` in `app/page.tsx`; anything else is a regression to investigate now.

- [ ] **Step 6: Commit**

```bash
git add lib/entries.ts lib/entries.test.ts
git commit -m "Reshape placeholder entries into a date-keyed record"
```

---

### Task 3: Add `motion` dependency + `PeekLabel` component

**Files:**
- Modify: `package.json` (add `motion` dependency)
- Create: `components/monthly-daily/peek-label.tsx`

**Interfaces:**
- Consumes: `cn` from `@/lib/utils` (existing).
- Produces: `PeekLabel({ label, position, onClick }: { label: string; position: "top" | "bottom"; onClick: () => void })` from `components/monthly-daily/peek-label.tsx`, a default-exportless named component used by both carousels (Tasks 5 and 6).

- [ ] **Step 1: Install `motion`**

Run: `yarn add motion`
Expected: `package.json` dependencies gain `motion`, `yarn.lock` updates.

- [ ] **Step 2: Create the component**

Create `components/monthly-daily/peek-label.tsx`:

```tsx
import { cn } from "@/lib/utils";

interface PeekLabelProps {
  label: string;
  position: "top" | "bottom";
  onClick: () => void;
}

export function PeekLabel({ label, position, onClick }: PeekLabelProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "shrink-0 py-2 text-center text-[11px] text-text-tertiary hover:text-foreground",
        position === "top"
          ? "border-b border-dashed border-border"
          : "border-t border-dashed border-border"
      )}
    >
      {label}
    </button>
  );
}
```

- [ ] **Step 3: Verify it compiles**

Run: `yarn tsc --noEmit`
Expected: No new type errors introduced by this file (pre-existing errors about `todayEntries` in `app/page.tsx` from Task 2 are still expected and unrelated).

- [ ] **Step 4: Commit**

```bash
git add package.json yarn.lock components/monthly-daily/peek-label.tsx
git commit -m "Add motion dependency and shared PeekLabel component"
```

---

### Task 4: `MonthDayRow` component

**Files:**
- Create: `components/monthly-daily/month-day-row.tsx`

**Interfaces:**
- Consumes: `Entry` from `@/lib/entries` (Task 2), `formatWeekday` from `@/lib/date` (Task 1), `EntryGlyph` from `@/components/entry-glyph` (existing), `cn` from `@/lib/utils`.
- Produces: `MonthDayRow({ date, entries, active, onSelect }: { date: Date; entries: Entry[]; active: boolean; onSelect: (date: Date) => void })` from `components/monthly-daily/month-day-row.tsx`, used by `MonthlyCarousel` (Task 6).

- [ ] **Step 1: Create the component**

Create `components/monthly-daily/month-day-row.tsx`:

```tsx
import { cn } from "@/lib/utils";
import { formatWeekday } from "@/lib/date";
import type { Entry } from "@/lib/entries";
import { EntryGlyph } from "@/components/entry-glyph";

interface MonthDayRowProps {
  date: Date;
  entries: Entry[];
  active: boolean;
  onSelect: (date: Date) => void;
}

export function MonthDayRow({ date, entries, active, onSelect }: MonthDayRowProps) {
  const [firstEntry, ...rest] = entries;

  return (
    <button
      type="button"
      onClick={() => onSelect(date)}
      className={cn(
        "flex w-full items-center gap-2 rounded-md border-l-2 border-transparent px-2 py-1 text-left text-[12px] hover:bg-accent",
        active && "border-l-foreground bg-accent font-bold"
      )}
    >
      <span className="w-11 shrink-0 text-text-tertiary">
        {date.getDate()} {formatWeekday(date)}
      </span>
      {firstEntry ? (
        <span className="flex min-w-0 items-center gap-1">
          <EntryGlyph entry={firstEntry} />
          <span className="truncate">{firstEntry.text}</span>
          {rest.length > 0 && (
            <span className="shrink-0 text-text-tertiary">+{rest.length} more</span>
          )}
        </span>
      ) : (
        <span className="text-text-tertiary">no entries</span>
      )}
    </button>
  );
}
```

- [ ] **Step 2: Verify it compiles**

Run: `yarn tsc --noEmit`
Expected: No new type errors from this file.

- [ ] **Step 3: Commit**

```bash
git add components/monthly-daily/month-day-row.tsx
git commit -m "Add MonthDayRow component for the monthly carousel"
```

---

### Task 5: `DailyCarousel` component

**Files:**
- Create: `components/monthly-daily/daily-carousel.tsx`

**Interfaces:**
- Consumes: `addDays`, `formatDayLabel`, `isSameDay`, `toISODate` from `@/lib/date` (Task 1); `getEntriesForDate` from `@/lib/entries` (Task 2); `EntryList` from `@/components/entry-list` (existing); `PeekLabel` from `@/components/monthly-daily/peek-label` (Task 3); `motion`, `AnimatePresence` from `motion/react`.
- Produces: `DailyCarousel({ currentDay, onChangeDay }: { currentDay: Date; onChangeDay: (date: Date) => void })` from `components/monthly-daily/daily-carousel.tsx`, used by `app/page.tsx` (Task 7). This component is controlled — it owns no day state itself.

- [ ] **Step 1: Create the component**

Create `components/monthly-daily/daily-carousel.tsx`:

```tsx
"use client";

import { useRef } from "react";
import { AnimatePresence, motion } from "motion/react";
import { addDays, formatDayLabel, isSameDay, toISODate } from "@/lib/date";
import { getEntriesForDate } from "@/lib/entries";
import { EntryList } from "@/components/entry-list";
import { PeekLabel } from "@/components/monthly-daily/peek-label";

interface DailyCarouselProps {
  currentDay: Date;
  onChangeDay: (date: Date) => void;
}

const slideVariants = {
  enter: (direction: number) => ({ y: direction >= 0 ? 24 : -24, opacity: 0 }),
  center: { y: 0, opacity: 1 },
  exit: (direction: number) => ({ y: direction >= 0 ? -24 : 24, opacity: 0 }),
};

export function DailyCarousel({ currentDay, onChangeDay }: DailyCarouselProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const lockedRef = useRef(false);
  const directionRef = useRef(0);

  const previousDay = addDays(currentDay, -1);
  const nextDay = addDays(currentDay, 1);
  const entries = getEntriesForDate(currentDay);
  const today = new Date();

  function goTo(delta: -1 | 1) {
    if (lockedRef.current) return;
    lockedRef.current = true;
    directionRef.current = delta;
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
        <AnimatePresence initial={false} custom={directionRef.current} mode="popLayout">
          <motion.div
            key={toISODate(currentDay)}
            custom={directionRef.current}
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
              <EntryList entries={entries} />
            ) : (
              <p className="text-text-tertiary">no entries</p>
            )}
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

**Note:** the `initial`/`animate`/`exit` transitions use named variants (`slideVariants`) with a `custom` prop passed to both `AnimatePresence` and the `motion.div`, rather than inline objects computed from `directionRef.current` directly. This matters specifically for the *exit* animation: when a keyed child is removed, Motion animates it out using props resolved at removal time, not the child's last-rendered closure — a plain inline object would capture a stale `directionRef.current` value and could animate the wrong direction on a quick direction reversal. Motion's `custom` prop mechanism is designed exactly for this: `AnimatePresence`'s `custom` value is what an *exiting* child's variant functions receive, so it always reflects the direction current at the moment of removal.

- [ ] **Step 2: Verify it compiles**

Run: `yarn tsc --noEmit`
Expected: No new type errors from this file.

- [ ] **Step 3: Commit**

```bash
git add components/monthly-daily/daily-carousel.tsx
git commit -m "Add DailyCarousel component"
```

---

### Task 6: `MonthlyCarousel` component

**Files:**
- Create: `components/monthly-daily/monthly-carousel.tsx`

**Interfaces:**
- Consumes: `addMonths`, `formatMonthLabel`, `getMonthDays`, `isSameDay`, `toISODate` from `@/lib/date` (Task 1); `getEntriesForDate` from `@/lib/entries` (Task 2); `MonthDayRow` from `@/components/monthly-daily/month-day-row` (Task 4); `PeekLabel` from `@/components/monthly-daily/peek-label` (Task 3); `motion`, `AnimatePresence` from `motion/react`.
- Produces: `MonthlyCarousel({ selectedDay, onSelectDay }: { selectedDay: Date; onSelectDay: (date: Date) => void })` from `components/monthly-daily/monthly-carousel.tsx`, used by `app/page.tsx` (Task 7). Owns its own `currentMonth` state internally — the month shown is independent of `selectedDay` except for row highlighting.

- [ ] **Step 1: Create the component**

Create `components/monthly-daily/monthly-carousel.tsx`:

```tsx
"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  addMonths,
  formatMonthLabel,
  getMonthDays,
  isSameDay,
  toISODate,
} from "@/lib/date";
import { getEntriesForDate } from "@/lib/entries";
import { MonthDayRow } from "@/components/monthly-daily/month-day-row";
import { PeekLabel } from "@/components/monthly-daily/peek-label";

interface MonthlyCarouselProps {
  selectedDay: Date;
  onSelectDay: (date: Date) => void;
}

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

const slideVariants = {
  enter: (direction: number) => ({ y: direction >= 0 ? 24 : -24, opacity: 0 }),
  center: { y: 0, opacity: 1 },
  exit: (direction: number) => ({ y: direction >= 0 ? -24 : 24, opacity: 0 }),
};

export function MonthlyCarousel({ selectedDay, onSelectDay }: MonthlyCarouselProps) {
  const [currentMonth, setCurrentMonth] = useState(() => startOfMonth(new Date()));
  const contentRef = useRef<HTMLDivElement>(null);
  const lockedRef = useRef(false);
  const directionRef = useRef(0);

  const previousMonth = addMonths(currentMonth, -1);
  const nextMonth = addMonths(currentMonth, 1);
  const days = getMonthDays(currentMonth.getFullYear(), currentMonth.getMonth());

  function goTo(delta: -1 | 1) {
    if (lockedRef.current) return;
    lockedRef.current = true;
    directionRef.current = delta;
    setCurrentMonth((month) => addMonths(month, delta));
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
    <div className="flex flex-1 flex-col overflow-hidden border-r border-border">
      <PeekLabel
        position="top"
        label={`↑ ${formatMonthLabel(previousMonth)}`}
        onClick={() => goTo(-1)}
      />
      <div ref={contentRef} onWheel={handleWheel} className="flex-1 overflow-y-auto px-4 py-3">
        <AnimatePresence initial={false} custom={directionRef.current} mode="popLayout">
          <motion.div
            key={toISODate(currentMonth)}
            custom={directionRef.current}
            variants={slideVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.2 }}
          >
            <div className="label-sm mb-2">{formatMonthLabel(currentMonth)}</div>
            <div className="flex flex-col">
              {days.map((day) => (
                <MonthDayRow
                  key={toISODate(day)}
                  date={day}
                  entries={getEntriesForDate(day)}
                  active={isSameDay(day, selectedDay)}
                  onSelect={onSelectDay}
                />
              ))}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
      <PeekLabel
        position="bottom"
        label={`↓ ${formatMonthLabel(nextMonth)}`}
        onClick={() => goTo(1)}
      />
    </div>
  );
}
```

**Note:** same `slideVariants` + `custom` prop pattern as `DailyCarousel` (Task 5) — see that task's note for why the exit animation needs the `custom` mechanism rather than a plain inline object computed from `directionRef.current`.

- [ ] **Step 2: Verify it compiles**

Run: `yarn tsc --noEmit`
Expected: No new type errors from this file.

- [ ] **Step 3: Commit**

```bash
git add components/monthly-daily/monthly-carousel.tsx
git commit -m "Add MonthlyCarousel component"
```

---

### Task 7: Wire the page and update the sidebar

**Files:**
- Modify: `app/page.tsx` (replace the static Today placeholder entirely)
- Modify: `components/sidebar.tsx:5-32` (imports and `NAV_ITEMS`), `components/sidebar.tsx:70` (active check)

**Interfaces:**
- Consumes: `MonthlyCarousel` (Task 6), `DailyCarousel` (Task 5), `ContentHeader` from `@/components/content-header` (existing, unchanged).

- [ ] **Step 1: Replace `app/page.tsx`**

Replace the full file contents:

```tsx
"use client";

import { useState } from "react";
import { ContentHeader } from "@/components/content-header";
import { MonthlyCarousel } from "@/components/monthly-daily/monthly-carousel";
import { DailyCarousel } from "@/components/monthly-daily/daily-carousel";

export default function MonthlyDailyLogPage() {
  const [currentDay, setCurrentDay] = useState(() => new Date());

  return (
    <main className="flex flex-1 flex-col overflow-hidden">
      <ContentHeader title="Monthly/Daily Log" />
      <div className="flex flex-1 overflow-hidden">
        <MonthlyCarousel selectedDay={currentDay} onSelectDay={setCurrentDay} />
        <DailyCarousel currentDay={currentDay} onChangeDay={setCurrentDay} />
      </div>
    </main>
  );
}
```

- [ ] **Step 2: Update the sidebar's imports and nav items**

In `components/sidebar.tsx`, replace the import block (lines 5-13):

```tsx
import {
  BookMarked,
  CalendarDays,
  CalendarRange,
  Layers,
  PanelLeft,
  type LucideIcon,
} from "lucide-react";
```

Replace `NAV_ITEMS` (lines 26-32):

```tsx
const NAV_ITEMS: NavItem[] = [
  { label: "Index", href: "#", icon: BookMarked },
  { label: "Future Log", href: "#", icon: CalendarRange },
  { label: "Monthly/Daily Log", href: "/", icon: CalendarDays },
  { label: "Collections", href: "#", icon: Layers },
];
```

- [ ] **Step 3: Update the active-item check**

In `components/sidebar.tsx`, replace line 70:

```tsx
const active = item.label === "Monthly/Daily Log";
```

- [ ] **Step 4: Run the full test suite, lint, and typecheck**

Run: `yarn test && yarn lint && yarn tsc --noEmit`
Expected: All PASS — no references to the removed `todayEntries` or `SunDim` import remain anywhere.

- [ ] **Step 5: Run the production build**

Run: `yarn build`
Expected: PASS — `Route (app)` output shows `/` as the only page, no errors.

- [ ] **Step 6: Commit**

```bash
git add app/page.tsx components/sidebar.tsx
git commit -m "Wire Monthly/Daily Log view into the app and sidebar"
```

---

### Task 8: Manual browser verification

**Files:** none (verification only)

- [ ] **Step 1: Start the dev server**

Run: `yarn dev &` (background), then poll until it responds:
`timeout 30 bash -c 'until curl -sf http://localhost:3000 >/dev/null || curl -sf http://localhost:3001 >/dev/null; do sleep 1; done'`

- [ ] **Step 2: Screenshot the initial view**

Using a headless-Chromium driver (e.g. Playwright, matching how the earlier scaffold pass was verified), navigate to the dev server URL and screenshot the page. Confirm visually:
- Sidebar shows exactly 4 items (Index, Future Log, Monthly/Daily Log, Collections) — no "Today".
- "Monthly/Daily Log" is the highlighted/active sidebar item.
- Left pane shows the current month's day list with today's row bold/bordered; top/bottom peek labels show the adjacent months.
- Right pane shows today's entries (two tasks, one struck through as done); top/bottom peek labels show the adjacent days' date labels.

- [ ] **Step 3: Exercise the interactions**

In the same driver session:
- Click the daily pane's bottom peek label; screenshot; confirm the day advanced by one and the entries updated (tomorrow's event should now show), with a visible slide transition.
- Click a non-today day row in the monthly pane's list; screenshot; confirm the daily pane jumped to that date and the monthly pane's current month did not change.
- Click the monthly pane's top peek label; screenshot; confirm the month moved back by one and the daily pane's current day did not change.
- Check console output for errors (e.g. `page.on("console", ...)` filtered to `type() === "error"`); expected: empty.

- [ ] **Step 4: Stop the dev server**

Run: `kill %1` (or `pkill -f "next dev"`).

- [ ] **Step 5: Report results**

Summarize what was confirmed working (or not) from Steps 2-3. This task has no commit — it's a verification gate, not a code change.

---

## Self-Review Notes

- **Spec coverage:** carousel mechanics (Tasks 5, 6), cross-link (Task 6's `onSelectDay` wired to Task 7's shared `currentDay` state), peek labels current±1 only (Tasks 5, 6 always compute exactly one adjacent unit, never more), monthly list-style content (Task 4), data reshaping to `Record<isoDate, Entry[]>` (Task 2), `motion` dependency (Task 3), sidebar changes (Task 7), manual verification in place of component tests (Task 8) — all spec sections have a corresponding task.
- **Placeholder scan:** no TBD/TODO; every step has complete, runnable code or an exact command with expected output.
- **Type consistency:** `Entry`/`EntryStatus` unchanged from the original scaffold and used identically by `EntryList`, `EntryGlyph`, and the new `MonthDayRow`. `getEntriesForDate(date: Date): Entry[]` (Task 2) is the single lookup used by both carousels (Tasks 5, 6) — no divergent helper names introduced.

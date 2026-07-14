# Collections Carousel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a third cycling view, "Collections" — one freeform notes textarea per month — to the existing Monthly/Future carousel, with all three views sharing a single `currentMonth` position.

**Architecture:** Extract the carousel-shell mechanics (peek labels, scroll/wheel ±1-month navigation, render-time slide-direction derivation, scroll-to-far-edge continuity) out of `MonthlyCarousel` into a new, content-agnostic `MonthCarouselShell`. `MonthlyCarousel` becomes a thin wrapper passing the day-list as content; a new `CollectionsCarousel` wraps the same shell passing a notes textarea. A new `useCollectionNotes()` hook (mirroring `useEntries()`) persists month-keyed notes to localStorage. `app/page.tsx` drops the separate `futureLogMonth` state (all three views now share `currentMonth`) and replaces the two-way `showFutureLog` boolean with a three-way `view` cycle.

**Tech Stack:** Next.js 16 / React 19 / TypeScript, Tailwind v4, `motion` (existing dependency, same pattern reused).

## Global Constraints

- Monthly, Future, and Collections all read/write the same `currentMonth` — no independent month state per view.
- Cycle order: Monthly → Future → Collections → Monthly → ... (right arrow / forward); the exact reverse for the left arrow.
- Collections' textarea auto-saves on every keystroke, no explicit save action.
- The `MonthlyCarousel` → `MonthCarouselShell` extraction must be behavior-preserving for the existing Monthly/Future use case — no visual or interaction change for day-list rendering.
- No new npm dependencies.
- `yarn lint`, `yarn tsc --noEmit`, `yarn build`, and `yarn test` must all be clean after Task 5 (final wiring).

---

### Task 1: `toMonthKey` pure function

**Files:**
- Modify: `lib/date.ts` (append)
- Modify: `lib/date.test.ts` (append)

**Interfaces:**
- Produces: `toMonthKey(date: Date): string` (e.g. `"2026-07"`) — consumed by Task 2's storage module and hook.

- [ ] **Step 1: Write the failing test**

Append to `lib/date.test.ts` (add `toMonthKey` to the existing import list at the top of the file, then add this `describe` block at the end):

```ts
describe("toMonthKey", () => {
  it("formats a date as YYYY-MM with zero-padding", () => {
    expect(toMonthKey(new Date(2026, 0, 15))).toBe("2026-01");
  });

  it("pads single-digit months", () => {
    expect(toMonthKey(new Date(2026, 6, 1))).toBe("2026-07");
  });

  it("ignores the day of month", () => {
    expect(toMonthKey(new Date(2026, 6, 1))).toBe(toMonthKey(new Date(2026, 6, 31)));
  });
});
```

- [ ] **Step 2: Run the test and verify it fails**

Run: `yarn test lib/date.test.ts`
Expected: FAIL — `toMonthKey` is not exported yet.

- [ ] **Step 3: Add `toMonthKey` to `lib/date.ts`**

Add this function anywhere after `toISODate`:

```ts
export function toMonthKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}
```

- [ ] **Step 4: Run the test and verify it passes**

Run: `yarn test lib/date.test.ts`
Expected: PASS (all tests, old and new, green).

- [ ] **Step 5: Lint and typecheck**

Run: `yarn lint && yarn tsc --noEmit`
Expected: clean.

- [ ] **Step 6: Commit**

```bash
git add lib/date.ts lib/date.test.ts
git commit -m "Add toMonthKey date helper"
```

---

### Task 2: Collection notes persistence + hook

**Files:**
- Create: `lib/collections-storage.ts`
- Create: `hooks/use-collection-notes.ts`

**Interfaces:**
- Consumes: `toMonthKey` from Task 1.
- Produces: `useCollectionNotes()` returning `{ getNotesForMonth(month: Date): string, setNotesForMonth(month: Date, text: string): void }` — consumed by Task 5's `app/page.tsx`.

- [ ] **Step 1: Create `lib/collections-storage.ts`**

```ts
const STORAGE_KEY = "bujo:collections";

export type CollectionNotes = Record<string, string>;

export function loadCollectionNotes(): CollectionNotes {
  if (typeof window === "undefined") return {};
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      return {};
    }
    return parsed as CollectionNotes;
  } catch {
    return {};
  }
}

export function saveCollectionNotes(data: CollectionNotes): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}
```

This mirrors `lib/storage.ts` exactly, including the malformed-shape guard (reject non-plain-objects after `JSON.parse`) that an earlier feature's final review added to that file.

- [ ] **Step 2: Create `hooks/use-collection-notes.ts`**

```ts
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toMonthKey } from "@/lib/date";
import {
  loadCollectionNotes,
  saveCollectionNotes,
  type CollectionNotes,
} from "@/lib/collections-storage";

export function useCollectionNotes() {
  const [data, setData] = useState<CollectionNotes>({});
  const loaded = useRef(false);

  // Load after mount rather than via useState's lazy initializer — the
  // server always renders {} (no localStorage there), so loading here
  // avoids an SSR/client hydration mismatch.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setData(loadCollectionNotes());
    loaded.current = true;
  }, []);

  useEffect(() => {
    if (!loaded.current) return;
    saveCollectionNotes(data);
  }, [data]);

  const getNotesForMonth = useCallback(
    (month: Date) => data[toMonthKey(month)] ?? "",
    [data]
  );

  const setNotesForMonth = useCallback((month: Date, text: string) => {
    setData((current) => ({ ...current, [toMonthKey(month)]: text }));
  }, []);

  return { getNotesForMonth, setNotesForMonth };
}
```

This mirrors `hooks/use-entries.ts`'s structure exactly (same mount-load pattern, same `eslint-disable-next-line react-hooks/set-state-in-effect` comment — an earlier feature's task reviewer independently verified this exact suppression is necessary and correctly scoped for this mount-load-from-localStorage pattern).

- [ ] **Step 3: Lint and typecheck**

Run: `yarn lint && yarn tsc --noEmit`
Expected: clean for these two new files.

- [ ] **Step 4: Commit**

```bash
git add lib/collections-storage.ts hooks/use-collection-notes.ts
git commit -m "Add localStorage persistence and useCollectionNotes hook"
```

---

### Task 3: Extract `MonthCarouselShell` from `MonthlyCarousel`

**Files:**
- Create: `components/monthly-daily/month-carousel-shell.tsx`
- Modify: `components/monthly-daily/monthly-carousel.tsx` (full replacement)

**Interfaces:**
- Produces: `<MonthCarouselShell currentMonth={Date} onChangeMonth={(date: Date) => void}>{(month: Date) => ReactNode}</MonthCarouselShell>` — consumed by both the refactored `MonthlyCarousel` (this task) and Task 4's new `CollectionsCarousel`.
- `MonthlyCarousel`'s own external props (`selectedDay`, `onSelectDay`, `getEntriesForDate`, `currentMonth`, `onChangeMonth`) are unchanged — no consumer of `MonthlyCarousel` needs to change because of this task.

This task is a **behavior-preserving refactor**: the day-list rendering, peek labels, scroll/wheel navigation, and slide-direction logic must produce identical behavior to the current `monthly-carousel.tsx` — only the *code organization* changes.

- [ ] **Step 1: Create `components/monthly-daily/month-carousel-shell.tsx`**

```tsx
"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { addMonths, formatMonthLabel, toISODate } from "@/lib/date";
import { PeekLabel } from "@/components/monthly-daily/peek-label";

interface MonthCarouselShellProps {
  currentMonth: Date;
  onChangeMonth: (date: Date) => void;
  children: (month: Date) => ReactNode;
}

const slideVariants = {
  enter: (direction: number) => ({ y: direction >= 0 ? 24 : -24, opacity: 0 }),
  center: { y: 0, opacity: 1 },
  exit: (direction: number) => ({ y: direction >= 0 ? -24 : 24, opacity: 0 }),
};

function monthIndex(date: Date): number {
  return date.getFullYear() * 12 + date.getMonth();
}

export function MonthCarouselShell({ currentMonth, onChangeMonth, children }: MonthCarouselShellProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const lockedRef = useRef(false);
  const [direction, setDirection] = useState(0);
  const [trackedMonth, setTrackedMonth] = useState(currentMonth);

  // Derive the slide direction from how currentMonth actually changed, computed
  // during render (not in an effect) so it's correct in the very same render
  // that mounts the new month's content — reading it a render late (via an
  // effect) would reintroduce the stale-direction animation bug this app hit
  // once before. A ±1 month change (this component's own scroll/peek
  // navigation, via goTo below) animates as a slide; any other change (a
  // header-triggered jump to an arbitrary month) computes direction 0, which
  // this component treats as "snap, no slide, scroll to top" — see the
  // useLayoutEffect below.
  if (monthIndex(trackedMonth) !== monthIndex(currentMonth)) {
    const diff = monthIndex(currentMonth) - monthIndex(trackedMonth);
    setDirection(diff === 1 ? 1 : diff === -1 ? -1 : 0);
    setTrackedMonth(currentMonth);
  }

  const previousMonth = addMonths(currentMonth, -1);
  const nextMonth = addMonths(currentMonth, 1);

  // Land at the far edge of the new month so scrolling feels continuous:
  // arriving from the next month (scrolled down into it) starts at its top,
  // arriving from the previous month (scrolled up into it) starts at its
  // bottom. A header-triggered jump (direction 0) also resets to the top,
  // same as the "next month" case.
  useLayoutEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    if (direction < 0) {
      el.scrollTop = el.scrollHeight - el.clientHeight;
    } else {
      el.scrollTop = 0;
    }
  }, [currentMonth, direction]);

  function goTo(delta: -1 | 1) {
    if (lockedRef.current) return;
    lockedRef.current = true;
    onChangeMonth(addMonths(currentMonth, delta));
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
        <AnimatePresence initial={false} custom={direction} mode="popLayout">
          <motion.div
            key={toISODate(currentMonth)}
            custom={direction}
            variants={slideVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.2 }}
            className="flex h-full flex-col"
          >
            {children(currentMonth)}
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

Note the one intentional addition versus the current `monthly-carousel.tsx`: the `motion.div` gains `className="flex h-full flex-col"` (it currently has no className at all). This is required so Task 4's notes textarea can fill the available height via `flex-1`; for the day-list content (this task), it has no visible effect — the day-list still renders at its own natural height inside a `flex-col` wrapper exactly as before.

- [ ] **Step 2: Replace `components/monthly-daily/monthly-carousel.tsx`**

```tsx
"use client";

import { formatMonthLabel, getMonthDays, isSameDay, toISODate } from "@/lib/date";
import type { Entry } from "@/lib/entries";
import { MonthDayRow } from "@/components/monthly-daily/month-day-row";
import { MonthCarouselShell } from "@/components/monthly-daily/month-carousel-shell";

interface MonthlyCarouselProps {
  selectedDay: Date;
  onSelectDay: (date: Date) => void;
  getEntriesForDate: (date: Date) => Entry[];
  currentMonth: Date;
  onChangeMonth: (date: Date) => void;
}

export function MonthlyCarousel({
  selectedDay,
  onSelectDay,
  getEntriesForDate,
  currentMonth,
  onChangeMonth,
}: MonthlyCarouselProps) {
  return (
    <MonthCarouselShell currentMonth={currentMonth} onChangeMonth={onChangeMonth}>
      {(month) => {
        const days = getMonthDays(month.getFullYear(), month.getMonth());
        return (
          <>
            <div className="label-sm mb-2">{formatMonthLabel(month)}</div>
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
          </>
        );
      }}
    </MonthCarouselShell>
  );
}
```

- [ ] **Step 3: Run the full verification suite**

Run: `yarn lint && yarn tsc --noEmit && yarn build && yarn test`
Expected: all four clean. `yarn test` should show the same test count as before this task (this refactor adds no new automated tests of its own — `MonthlyCarousel`/`MonthCarouselShell` are UI, verified manually, same as before).

- [ ] **Step 4: Commit**

```bash
git add components/monthly-daily/month-carousel-shell.tsx components/monthly-daily/monthly-carousel.tsx
git commit -m "Extract MonthCarouselShell from MonthlyCarousel"
```

---

### Task 4: `CollectionsCarousel` component

**Files:**
- Create: `components/monthly-daily/collections-carousel.tsx`

**Interfaces:**
- Consumes: `MonthCarouselShell` from Task 3.
- Produces: `<CollectionsCarousel currentMonth={Date} onChangeMonth={(date: Date) => void} getNotesForMonth={(month: Date) => string} onChangeNotes={(month: Date, text: string) => void} />` — consumed by Task 5's `app/page.tsx`.

- [ ] **Step 1: Create `components/monthly-daily/collections-carousel.tsx`**

```tsx
"use client";

import { formatMonthLabel } from "@/lib/date";
import { MonthCarouselShell } from "@/components/monthly-daily/month-carousel-shell";

interface CollectionsCarouselProps {
  currentMonth: Date;
  onChangeMonth: (date: Date) => void;
  getNotesForMonth: (month: Date) => string;
  onChangeNotes: (month: Date, text: string) => void;
}

export function CollectionsCarousel({
  currentMonth,
  onChangeMonth,
  getNotesForMonth,
  onChangeNotes,
}: CollectionsCarouselProps) {
  return (
    <MonthCarouselShell currentMonth={currentMonth} onChangeMonth={onChangeMonth}>
      {(month) => (
        <>
          <div className="label-sm mb-2">{formatMonthLabel(month)}</div>
          <textarea
            value={getNotesForMonth(month)}
            onChange={(event) => onChangeNotes(month, event.target.value)}
            placeholder="Free notes for this month..."
            className="w-full flex-1 resize-none border-none bg-transparent outline-none placeholder:text-text-tertiary"
          />
        </>
      )}
    </MonthCarouselShell>
  );
}
```

- [ ] **Step 2: Lint and typecheck**

Run: `yarn lint && yarn tsc --noEmit`
Expected: clean for this file.

- [ ] **Step 3: Commit**

```bash
git add components/monthly-daily/collections-carousel.tsx
git commit -m "Add CollectionsCarousel component"
```

---

### Task 5: Wire the three-way view cycle into the page

**Files:**
- Modify: `app/page.tsx` (full replacement)

**Interfaces:**
- Consumes: `MonthlyCarousel` (Task 3, unchanged props), `CollectionsCarousel` (Task 4), `useCollectionNotes` (Task 2).

- [ ] **Step 1: Replace `app/page.tsx`**

```tsx
"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Calendar } from "lucide-react";
import { addMonths } from "@/lib/date";
import { ContentHeader } from "@/components/content-header";
import { MonthlyCarousel } from "@/components/monthly-daily/monthly-carousel";
import { CollectionsCarousel } from "@/components/monthly-daily/collections-carousel";
import { DailyCarousel } from "@/components/monthly-daily/daily-carousel";
import { MonthPicker } from "@/components/monthly-daily/month-picker";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { useEntries } from "@/hooks/use-entries";
import { useCollectionNotes } from "@/hooks/use-collection-notes";

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

type MonthView = "monthly" | "future" | "collections";

const VIEW_ORDER: MonthView[] = ["monthly", "future", "collections"];
const VIEW_TITLES: Record<MonthView, string> = {
  monthly: "Monthly",
  future: "Future",
  collections: "Collections",
};

const paneSlideVariants = {
  enter: (direction: number) => ({ x: direction >= 0 ? 24 : -24, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (direction: number) => ({ x: direction >= 0 ? -24 : 24, opacity: 0 }),
};

const titleSlideVariants = {
  enter: (direction: number) => ({ x: direction >= 0 ? 12 : -12, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (direction: number) => ({ x: direction >= 0 ? -12 : 12, opacity: 0 }),
};

export default function MonthlyDailyLogPage() {
  const [currentDay, setCurrentDay] = useState(() => new Date());
  const [currentMonth, setCurrentMonth] = useState(() => startOfMonth(new Date()));
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);
  const [view, setView] = useState<MonthView>("monthly");
  const [viewDirection, setViewDirection] = useState(0);
  const entries = useEntries();
  const collectionNotes = useCollectionNotes();

  function cycleView(direction: 1 | -1) {
    setViewDirection(direction);
    setView((current) => {
      const index = VIEW_ORDER.indexOf(current);
      const nextIndex = (index + direction + VIEW_ORDER.length) % VIEW_ORDER.length;
      return VIEW_ORDER[nextIndex];
    });
  }

  function returnToMonthly() {
    setViewDirection(-1);
    setView("monthly");
  }

  return (
    <main className="relative flex flex-1 flex-col">
      <ContentHeader
        title={
          <span className="inline-flex overflow-hidden">
            <AnimatePresence initial={false} custom={viewDirection} mode="popLayout">
              <motion.span
                key={view}
                custom={viewDirection}
                variants={titleSlideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.2 }}
                className="inline-block"
              >
                {VIEW_TITLES[view]}
              </motion.span>
            </AnimatePresence>
            /Daily Log
          </span>
        }
        actions={
          <Popover open={monthPickerOpen} onOpenChange={setMonthPickerOpen}>
            <PopoverTrigger asChild>
              <Button type="button" variant="ghost" size="icon-sm" aria-label="Jump to month">
                <Calendar className="size-4" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end">
              <MonthPicker
                currentMonth={currentMonth}
                onSelectMonth={(date) => {
                  setCurrentMonth(date);
                  setMonthPickerOpen(false);
                }}
              />
            </PopoverContent>
          </Popover>
        }
      />
      <div className="flex flex-1 overflow-hidden">
        <div className="flex flex-1 flex-col overflow-hidden">
          <AnimatePresence initial={false} custom={viewDirection} mode="popLayout">
            {view === "monthly" && (
              <motion.div
                key="monthly"
                custom={viewDirection}
                variants={paneSlideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.2 }}
                className="flex flex-1 flex-col overflow-hidden"
              >
                <MonthlyCarousel
                  selectedDay={currentDay}
                  onSelectDay={setCurrentDay}
                  getEntriesForDate={entries.getEntriesForDate}
                  currentMonth={currentMonth}
                  onChangeMonth={setCurrentMonth}
                />
              </motion.div>
            )}
            {view === "future" && (
              <motion.div
                key="future"
                custom={viewDirection}
                variants={paneSlideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.2 }}
                className="flex flex-1 flex-col overflow-hidden"
              >
                <MonthlyCarousel
                  selectedDay={currentDay}
                  onSelectDay={(day) => {
                    setCurrentDay(day);
                    returnToMonthly();
                  }}
                  getEntriesForDate={entries.getEntriesForDate}
                  currentMonth={currentMonth}
                  onChangeMonth={setCurrentMonth}
                />
              </motion.div>
            )}
            {view === "collections" && (
              <motion.div
                key="collections"
                custom={viewDirection}
                variants={paneSlideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.2 }}
                className="flex flex-1 flex-col overflow-hidden"
              >
                <CollectionsCarousel
                  currentMonth={currentMonth}
                  onChangeMonth={setCurrentMonth}
                  getNotesForMonth={collectionNotes.getNotesForMonth}
                  onChangeNotes={collectionNotes.setNotesForMonth}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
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
      <button
        type="button"
        onClick={() => cycleView(-1)}
        aria-label="Show previous view"
        className="absolute top-[calc(50%+1.5rem)] left-0 z-10 flex size-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-background text-foreground shadow-sm hover:bg-accent"
      >
        ‹
      </button>
      <button
        type="button"
        onClick={() => cycleView(1)}
        aria-label="Show next view"
        className="absolute top-[calc(50%+1.5rem)] left-1/2 z-10 flex size-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-background text-foreground shadow-sm hover:bg-accent"
      >
        ›
      </button>
    </main>
  );
}
```

Note what changed from the current file: `futureLogMonth`/`setFutureLogMonth` and `showFutureLog`/`cycleFutureLog`/`closeFutureLog` are gone, replaced by `view`/`viewDirection`/`cycleView`/`returnToMonthly`. Both `MonthlyCarousel` instances (`"monthly"` and `"future"` branches) now receive the SAME `currentMonth`/`onChangeMonth` — this is the "shared month" decision; only their `onSelectDay` differs. The floating buttons keep their exact existing positioning/styling — only their `onClick` handlers change (`cycleView(-1)`/`cycleView(1)` instead of `cycleFutureLog`).

- [ ] **Step 2: Run the full verification suite**

Run: `yarn lint && yarn tsc --noEmit && yarn build && yarn test`
Expected: all four clean — this is the whole-project gate for this plan.

- [ ] **Step 3: Commit**

```bash
git add app/page.tsx
git commit -m "Wire the three-way Monthly/Future/Collections view cycle"
```

---

### Task 6: Manual verification

**Files:** none (verification only; fix-and-recommit if anything fails)

- [ ] **Step 1: Start the dev server**

Run: `yarn dev` (pick a free port if 3000 is taken)

- [ ] **Step 2: Manually verify in the browser**

- Clicking the right arrow repeatedly cycles: Monthly → Future → Collections → Monthly → Future → ... (title and content both change each time, sliding in the same fixed direction every time).
- Clicking the left arrow repeatedly cycles the exact reverse: Monthly → Collections → Future → Monthly → ...
- From any of the three views, scrolling/peeking to a different month, then switching to either of the other two views, shows that SAME month (not a different one) — confirming the shared `currentMonth`.
- Typing in the Collections textarea persists across a page reload (for that month); switching to a different month (via scroll) and back shows each month's own separate notes.
- Selecting a day inside the Future view still returns to the Monthly view and jumps the Daily pane to that day, unchanged from before.
- The Daily pane is completely unaffected throughout (never remounts, never changes except via its own navigation).
- No console errors at any point.

- [ ] **Step 3: Stop the dev server**

Stop only the server started in Step 1 — do not use a broad `pkill -f "next dev"`.

- [ ] **Step 4: Fix and recommit if anything failed**

If any check in Step 2 failed, fix the relevant file from Tasks 1–5, rerun `yarn lint && yarn tsc --noEmit`, and commit the fix separately with a message describing what was broken.

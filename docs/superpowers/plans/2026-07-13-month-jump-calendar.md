# Month-Jump Calendar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a calendar icon next to the "Monthly/Daily Log" title that opens a month picker; selecting a month snaps the Monthly pane directly there, with no slide animation and no effect on the Daily pane.

**Architecture:** `MonthlyCarousel`'s displayed month moves from local, uncontrolled state to a controlled prop owned by `app/page.tsx` (mirroring the existing `currentDay`/`onChangeDay` lift). A new `MonthPicker` component (year + 12-month grid) lives in a `Popover` triggered by a calendar icon in `ContentHeader`'s new `actions` slot. `MonthlyCarousel` derives its own slide direction by comparing the incoming `currentMonth` prop to the previously rendered one during render (not in an effect) — a ±1 month change (from its own scroll/peek navigation) animates as before; any other change (a header jump) computes direction `0`, which snaps instantly and scrolls to the top.

**Tech Stack:** Next.js 16 / React 19 / TypeScript, Tailwind v4, `radix-ui` Popover (existing `components/ui/popover.tsx`, no new dependency), `motion` (existing carousel animation, untouched behavior for sequential nav), lucide-react (`Calendar` icon).

## Global Constraints

- No new npm dependencies.
- The Daily pane is unaffected by picking a month in this header calendar — only `MonthlyCarousel`'s displayed month changes.
- Header-triggered month jumps snap instantly (no slide animation); the existing ±1 scroll/peek navigation keeps its current slide + scroll-to-edge behavior, unchanged.
- Monochrome design system: selection/emphasis via font-weight + background only, never color/hue. `MonthPicker` must visually match the existing `MiniCalendar` (same button sizing/hover treatment).
- `yarn lint`, `yarn tsc --noEmit`, `yarn build`, and `yarn test` must all be clean after Task 2 (the whole-project gate for this plan).

---

### Task 1: `MonthPicker` component

**Files:**
- Create: `components/monthly-daily/month-picker.tsx`

**Interfaces:**
- Consumes: `Button` from `@/components/ui/button` (existing); `cn` from `@/lib/utils` (existing).
- Produces: `<MonthPicker currentMonth={Date} onSelectMonth={(date: Date) => void} />` — consumed by Task 2's header trigger in `app/page.tsx`.

- [ ] **Step 1: Create `components/monthly-daily/month-picker.tsx`**

```tsx
"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface MonthPickerProps {
  currentMonth: Date;
  onSelectMonth: (date: Date) => void;
}

const MONTH_LABELS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

export function MonthPicker({ currentMonth, onSelectMonth }: MonthPickerProps) {
  const [displayYear, setDisplayYear] = useState(() => currentMonth.getFullYear());

  return (
    <div className="w-56 text-[12px]">
      <div className="mb-2 flex items-center justify-between">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={() => setDisplayYear((year) => year - 1)}
        >
          ‹
        </Button>
        <span className="label-sm">{displayYear}</span>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={() => setDisplayYear((year) => year + 1)}
        >
          ›
        </Button>
      </div>
      <div className="grid grid-cols-3 gap-1 text-center">
        {MONTH_LABELS.map((label, index) => {
          const isCurrent =
            displayYear === currentMonth.getFullYear() && index === currentMonth.getMonth();
          return (
            <button
              key={label}
              type="button"
              onClick={() => onSelectMonth(new Date(displayYear, index, 1))}
              className={cn("rounded-md py-1.5 hover:bg-accent", isCurrent && "font-bold")}
            >
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
```

This mirrors `components/monthly-daily/mini-calendar.tsx`'s conventions exactly: same `w-56 text-[12px]` container, same ghost/icon-sm nav buttons either side of a `label-sm` label, same `rounded-md hover:bg-accent` grid-cell styling, same `font-bold` (no color) for the current selection.

- [ ] **Step 2: Lint and typecheck**

Run: `yarn lint && yarn tsc --noEmit`
Expected: clean for this file. (No unit tests for this task — it's presentational, same as `MiniCalendar`; there's no new pure date-math function worth extracting, since navigating by year is a plain `year ± 1` increment.)

- [ ] **Step 3: Commit**

```bash
git add components/monthly-daily/month-picker.tsx
git commit -m "Add MonthPicker component for jumping to an arbitrary month"
```

---

### Task 2: Wire the month-jump calendar into the header

**Files:**
- Modify: `components/content-header.tsx` (add `actions` prop)
- Modify: `components/monthly-daily/monthly-carousel.tsx` (controlled `currentMonth`, derived slide direction)
- Modify: `app/page.tsx` (lift `currentMonth` state, render the calendar trigger)

**Interfaces:**
- Consumes: `MonthPicker` from Task 1; existing `Popover`/`PopoverTrigger`/`PopoverContent` (`components/ui/popover.tsx`); existing `Button`; `Calendar` icon from `lucide-react`.
- Produces: the fully wired feature — no further tasks depend on this one besides Task 3's manual verification.

- [ ] **Step 1: Add an `actions` prop to `components/content-header.tsx`**

Replace the full contents of `components/content-header.tsx`:

```tsx
import type { ReactNode } from "react";

export function ContentHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="flex h-12 shrink-0 items-center justify-between border-b border-border px-6">
      <div className="flex items-baseline gap-2">
        <h1 className="font-bold text-foreground">{title}</h1>
        {subtitle && <span className="label-sm">{subtitle}</span>}
      </div>
      <div>{actions}</div>
    </header>
  );
}
```

- [ ] **Step 2: Convert `MonthlyCarousel`'s month to a controlled prop with derived slide direction**

Replace the full contents of `components/monthly-daily/monthly-carousel.tsx`:

```tsx
"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  addMonths,
  formatMonthLabel,
  getMonthDays,
  isSameDay,
  toISODate,
} from "@/lib/date";
import type { Entry } from "@/lib/entries";
import { MonthDayRow } from "@/components/monthly-daily/month-day-row";
import { PeekLabel } from "@/components/monthly-daily/peek-label";

interface MonthlyCarouselProps {
  selectedDay: Date;
  onSelectDay: (date: Date) => void;
  getEntriesForDate: (date: Date) => Entry[];
  currentMonth: Date;
  onChangeMonth: (date: Date) => void;
}

const slideVariants = {
  enter: (direction: number) => ({ y: direction >= 0 ? 24 : -24, opacity: 0 }),
  center: { y: 0, opacity: 1 },
  exit: (direction: number) => ({ y: direction >= 0 ? -24 : 24, opacity: 0 }),
};

function monthIndex(date: Date): number {
  return date.getFullYear() * 12 + date.getMonth();
}

export function MonthlyCarousel({
  selectedDay,
  onSelectDay,
  getEntriesForDate,
  currentMonth,
  onChangeMonth,
}: MonthlyCarouselProps) {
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
  const days = getMonthDays(currentMonth.getFullYear(), currentMonth.getMonth());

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

Note what changed from the current file: `currentMonth`/`onChangeMonth` are now props (the `startOfMonth` helper and the local `useState` for the month are both removed — `startOfMonth` moves to `app/page.tsx`, Step 3 below, since that's the only place that still needs it). `direction` is no longer set inside `goTo` — it's derived automatically from comparing `trackedMonth` to `currentMonth` during render. The `useLayoutEffect`'s `else if (direction > 0)` became a plain `else`, so a header jump (`direction === 0`) also resets scroll to the top.

If `yarn lint` flags the `setDirection`/`setTrackedMonth` calls inside the render body (some `eslint-plugin-react-hooks` configurations warn about state updates outside effects/handlers): this is React's documented "adjusting state when a prop changes" pattern (see React's own guidance on this — calling `setState` conditionally during render, guarded so it only fires when the compared values actually differ, is safe and terminates after one extra render; it is intentionally NOT wrapped in `useEffect` because an effect would apply the derived direction one render late, which is exactly the timing bug this codebase already fixed once for the ±1 navigation case). If lint reports a real, specific violation here, follow the same approach used earlier in this codebase for a comparable case: verify the rule is genuinely triggered (don't assume), apply the narrowest possible fix or disclosed suppression, and note it in your report — do not restructure this into a `useEffect`, which would reintroduce the stale-direction bug.

- [ ] **Step 3: Lift `currentMonth` state and wire the header trigger in `app/page.tsx`**

Replace the full contents of `app/page.tsx`:

```tsx
"use client";

import { useState } from "react";
import { Calendar } from "lucide-react";
import { ContentHeader } from "@/components/content-header";
import { MonthlyCarousel } from "@/components/monthly-daily/monthly-carousel";
import { DailyCarousel } from "@/components/monthly-daily/daily-carousel";
import { MonthPicker } from "@/components/monthly-daily/month-picker";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { useEntries } from "@/hooks/use-entries";

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

export default function MonthlyDailyLogPage() {
  const [currentDay, setCurrentDay] = useState(() => new Date());
  const [currentMonth, setCurrentMonth] = useState(() => startOfMonth(new Date()));
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);
  const entries = useEntries();

  return (
    <main className="flex flex-1 flex-col overflow-hidden">
      <ContentHeader
        title="Monthly/Daily Log"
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
        <MonthlyCarousel
          selectedDay={currentDay}
          onSelectDay={setCurrentDay}
          getEntriesForDate={entries.getEntriesForDate}
          currentMonth={currentMonth}
          onChangeMonth={setCurrentMonth}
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

- [ ] **Step 4: Run the full verification suite**

Run: `yarn lint && yarn tsc --noEmit && yarn build && yarn test`
Expected: all four clean — this is the whole-project gate for this plan (there is no earlier task with interim breakage to carve out this time, since Task 1 was a standalone, already-clean addition).

- [ ] **Step 5: Commit**

```bash
git add components/content-header.tsx components/monthly-daily/monthly-carousel.tsx app/page.tsx
git commit -m "Add month-jump calendar to the Monthly/Daily Log header"
```

---

### Task 3: Manual verification

**Files:** none (verification only; fix-and-recommit if anything fails)

- [ ] **Step 1: Start the dev server**

Run: `yarn dev` (pick a free port if 3000 is taken)

- [ ] **Step 2: Manually verify in the browser**

- Clicking the calendar icon next to "Monthly/Daily Log" opens a popover showing the current year and a 3×4 month grid, with the current month bolded.
- Clicking a different month closes the popover and the Monthly pane immediately shows that month — with a snap, not a slide/fade transition.
- The Daily pane (right side) is completely unaffected by this — it stays on whatever day it was showing.
- Navigating the year (‹/› in the picker) and picking a month in a different year works the same way.
- After a header jump, scrolling the Monthly pane still works normally (scroll up/down still moves ±1 month with the existing slide animation and scroll-to-edge behavior, unchanged from before this plan).
- No console errors at any point.

- [ ] **Step 3: Stop the dev server**

Stop only the server started in Step 1 — do not use a broad `pkill -f "next dev"`, which could affect other unrelated dev servers already running on the machine.

- [ ] **Step 4: Fix and recommit if anything failed**

If any check in Step 2 failed, fix the relevant file from Task 1 or 2, rerun `yarn lint && yarn tsc --noEmit`, and commit the fix separately with a message describing what was broken.

# Future Log Inline Swap With Motion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Change the embedded Future Log so only the Monthly pane's slot toggles (Daily pane always stays mounted, untouched) and the toggle animates with a horizontal slide instead of snapping instantly.

**Architecture:** `DailyCarousel` moves out of the conditional entirely — it's now an unconditional sibling. The Monthly pane's slot becomes an `AnimatePresence`-wrapped pair of `motion.div`s (one per `MonthlyCarousel` instance, keyed `"monthly-pane"` / `"future-log"`), sliding horizontally via the exact same `custom`/`variants` technique already used elsewhere in this app for month/day navigation, just on the x-axis. `MonthlyCarousel`'s now-unnecessary `hideBorder` prop is removed.

**Tech Stack:** Next.js 16 / React 19 / TypeScript, Tailwind v4, `motion` (existing dependency, same pattern reused).

## Global Constraints

- `DailyCarousel` must never unmount or remount as a result of toggling Future Log — it's a permanent sibling now, outside the animated stack.
- The Monthly-slot toggle must animate: a 24px horizontal slide + fade, `duration: 0.2`, matching the exact numeric conventions already used by this app's other carousel transitions (see `components/monthly-daily/monthly-carousel.tsx`'s own `slideVariants`, just on `x` instead of `y`).
- Opening Future Log slides in the `direction: 1` sense; closing it (via the toggle button OR via selecting a day inside Future Log) slides in the `direction: -1` sense.
- No new npm dependencies.
- `yarn lint`, `yarn tsc --noEmit`, `yarn build`, and `yarn test` must all be clean after Task 1.

---

### Task 1: Move Daily pane outside the toggle, animate the Monthly-slot swap

**Files:**
- Modify: `components/monthly-daily/monthly-carousel.tsx` (remove `hideBorder`)
- Modify: `app/page.tsx` (full replacement)

- [ ] **Step 1: Remove `hideBorder` from `components/monthly-daily/monthly-carousel.tsx`**

Remove the `cn` import (no longer needed):

```tsx
import { cn } from "@/lib/utils";
```

Remove `hideBorder?: boolean;` from `MonthlyCarouselProps`:

```tsx
interface MonthlyCarouselProps {
  selectedDay: Date;
  onSelectDay: (date: Date) => void;
  getEntriesForDate: (date: Date) => Entry[];
  currentMonth: Date;
  onChangeMonth: (date: Date) => void;
}
```

Remove `hideBorder = false,` from the destructured props:

```tsx
export function MonthlyCarousel({
  selectedDay,
  onSelectDay,
  getEntriesForDate,
  currentMonth,
  onChangeMonth,
}: MonthlyCarouselProps) {
```

Change the root `<div>`'s className back to a plain string (no more conditional border):

```tsx
<div className="flex flex-1 flex-col overflow-hidden border-r border-border">
```

No other line in this file changes.

- [ ] **Step 2: Replace `app/page.tsx`**

```tsx
"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Calendar } from "lucide-react";
import { addMonths } from "@/lib/date";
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

const paneSlideVariants = {
  enter: (direction: number) => ({ x: direction >= 0 ? 24 : -24, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (direction: number) => ({ x: direction >= 0 ? -24 : 24, opacity: 0 }),
};

export default function MonthlyDailyLogPage() {
  const [currentDay, setCurrentDay] = useState(() => new Date());
  const [currentMonth, setCurrentMonth] = useState(() => startOfMonth(new Date()));
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);
  const [showFutureLog, setShowFutureLog] = useState(false);
  const [futureLogDirection, setFutureLogDirection] = useState(0);
  const [futureLogMonth, setFutureLogMonth] = useState(() => addMonths(startOfMonth(new Date()), 1));
  const entries = useEntries();

  function toggleFutureLog(nextValue: boolean) {
    setFutureLogDirection(nextValue ? 1 : -1);
    setShowFutureLog(nextValue);
  }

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
        <div className="relative flex flex-1 flex-col overflow-hidden">
          <AnimatePresence initial={false} custom={futureLogDirection} mode="popLayout">
            {showFutureLog ? (
              <motion.div
                key="future-log"
                custom={futureLogDirection}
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
                    toggleFutureLog(false);
                  }}
                  getEntriesForDate={entries.getEntriesForDate}
                  currentMonth={futureLogMonth}
                  onChangeMonth={setFutureLogMonth}
                />
              </motion.div>
            ) : (
              <motion.div
                key="monthly-pane"
                custom={futureLogDirection}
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
          </AnimatePresence>
          <button
            type="button"
            onClick={() => toggleFutureLog(!showFutureLog)}
            aria-label={showFutureLog ? "Back to Monthly Log" : "Go to Future Log"}
            className="absolute top-1/2 right-0 z-10 flex size-8 translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-background text-foreground shadow-sm hover:bg-accent"
          >
            {showFutureLog ? "‹" : "›"}
          </button>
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
    </main>
  );
}
```

Note: neither `MonthlyCarousel` instance needs its own explicit `key` prop anymore — each is nested inside a `motion.div` that already carries a distinct key (`"future-log"` / `"monthly-pane"`), and `AnimatePresence` unmounting/mounting that `motion.div` naturally cascades to unmounting/mounting everything inside it, including the `MonthlyCarousel`. This still gives each instance a clean, fresh internal state on every toggle (same guarantee the previous version's explicit keys provided), so the render-time slide-direction-derivation logic inside `MonthlyCarousel` (from an earlier feature) never sees stale cross-instance state — it just now arrives via the wrapping `motion.div`'s key instead of a key on `MonthlyCarousel` directly.

The floating button's absolute positioning (`right-0`, `translate-x-1/2`) is relative to the Monthly slot's own `relative` wrapper (not the whole row), so it lands exactly on the boundary between the Monthly slot and `DailyCarousel` — the same visual position as before.

- [ ] **Step 3: Run the full verification suite**

Run: `yarn lint && yarn tsc --noEmit && yarn build && yarn test`
Expected: all four clean.

- [ ] **Step 4: Commit**

```bash
git add components/monthly-daily/monthly-carousel.tsx app/page.tsx
git commit -m "Keep Daily pane mounted and animate the Future Log toggle"
```

---

### Task 2: Manual verification

**Files:** none (verification only; fix-and-recommit if anything fails)

- [ ] **Step 1: Start the dev server**

Run: `yarn dev` (pick a free port if 3000 is taken)

- [ ] **Step 2: Manually verify in the browser**

- The Daily pane is visible and interactive at all times — including while Future Log is showing (it never disappears, never appears to reset/remount: e.g., an in-progress inline edit in the Daily pane should NOT be interrupted by toggling Future Log, since Daily pane is untouched by the toggle).
- Clicking the `›` button slides the Monthly pane's content out to the left while Future Log's content (next month, by default) slides in from the right — a visible, smooth transition, not an instant cut.
- Clicking `‹` reverses this: Future Log slides out to the right, the Monthly pane slides back in from the left, landing back on whatever month it was on before.
- Selecting a day inside Future Log triggers the same "closing" slide (right-to-left reversal) and sets the Daily pane to that day.
- The Monthly pane's own month position is unaffected by any Future Log browsing, exactly as before.
- No console errors at any point.

- [ ] **Step 3: Stop the dev server**

Stop only the server started in Step 1 — do not use a broad `pkill -f "next dev"`.

- [ ] **Step 4: Fix and recommit if anything failed**

If any check in Step 2 failed, fix the relevant file from Task 1, rerun `yarn lint && yarn tsc --noEmit`, and commit the fix separately with a message describing what was broken.

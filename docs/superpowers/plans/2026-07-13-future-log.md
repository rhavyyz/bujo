# Embedded Future Log Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a floating chevron button that swaps the Monthly/Daily split view for a second, independent instance of the same month-carousel — the Future Log — defaulting to next month, with a matching button to return.

**Architecture:** No new component. `MonthlyCarousel` gains one optional `hideBorder` prop (for when it's the only pane on screen). `app/page.tsx` gains a `showFutureLog` boolean and a second `futureLogMonth` state, and conditionally renders either the existing split view (Monthly + Daily, with a forward chevron) or a single full-width `MonthlyCarousel` wired to the Future Log state (with a back chevron). The two `MonthlyCarousel` instances get distinct `key`s so React fully remounts between them — this matters because otherwise the render-time slide-direction derivation built for the month-jump calendar would compare `futureLogMonth` against whatever `currentMonth` the reused instance last held, producing spurious slide animations on the view swap instead of the required instant, unanimated toggle.

**Tech Stack:** Next.js 16 / React 19 / TypeScript, Tailwind v4, existing `lib/date.ts` (`addMonths`).

## Global Constraints

- No new npm dependencies, no new component file — this is prop/state/layout reuse of the existing `MonthlyCarousel`.
- Swapping between the split view and the Future Log view is instant, with no slide/fade animation.
- Future Log opens on next month by default and keeps its own independent `currentMonth` position — browsing there must never move the Monthly pane's own displayed month.
- Selecting a day inside Future Log returns to the split view and sets that day as `currentDay` (jumping the Daily pane there).
- `yarn lint`, `yarn tsc --noEmit`, `yarn build`, and `yarn test` must all be clean after Task 1.

---

### Task 1: Add Future Log toggle and `hideBorder` support

**Files:**
- Modify: `components/monthly-daily/monthly-carousel.tsx` (add `hideBorder` prop)
- Modify: `app/page.tsx` (full replacement)

**Interfaces:**
- `MonthlyCarousel`'s props gain `hideBorder?: boolean` (default `false`) — no other consumer of `MonthlyCarousel` needs to change, since it's optional and the existing split-view usage doesn't pass it.

- [ ] **Step 1: Add `hideBorder` to `components/monthly-daily/monthly-carousel.tsx`**

Add `cn` to the existing imports (it's not currently imported in this file):

```tsx
import { cn } from "@/lib/utils";
```

Add `hideBorder?: boolean;` to `MonthlyCarouselProps`:

```tsx
interface MonthlyCarouselProps {
  selectedDay: Date;
  onSelectDay: (date: Date) => void;
  getEntriesForDate: (date: Date) => Entry[];
  currentMonth: Date;
  onChangeMonth: (date: Date) => void;
  hideBorder?: boolean;
}
```

Destructure it in the function signature (default `false`):

```tsx
export function MonthlyCarousel({
  selectedDay,
  onSelectDay,
  getEntriesForDate,
  currentMonth,
  onChangeMonth,
  hideBorder = false,
}: MonthlyCarouselProps) {
```

Change the root `<div>`'s className from:

```tsx
<div className="flex flex-1 flex-col overflow-hidden border-r border-border">
```

to:

```tsx
<div className={cn("flex flex-1 flex-col overflow-hidden", !hideBorder && "border-r border-border")}>
```

No other line in this file changes.

- [ ] **Step 2: Replace `app/page.tsx`**

```tsx
"use client";

import { useState } from "react";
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

export default function MonthlyDailyLogPage() {
  const [currentDay, setCurrentDay] = useState(() => new Date());
  const [currentMonth, setCurrentMonth] = useState(() => startOfMonth(new Date()));
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);
  const [showFutureLog, setShowFutureLog] = useState(false);
  const [futureLogMonth, setFutureLogMonth] = useState(() => addMonths(startOfMonth(new Date()), 1));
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
      <div className="relative flex flex-1 overflow-hidden">
        {showFutureLog ? (
          <MonthlyCarousel
            key="future-log"
            selectedDay={currentDay}
            onSelectDay={(day) => {
              setCurrentDay(day);
              setShowFutureLog(false);
            }}
            getEntriesForDate={entries.getEntriesForDate}
            currentMonth={futureLogMonth}
            onChangeMonth={setFutureLogMonth}
            hideBorder
          />
        ) : (
          <>
            <MonthlyCarousel
              key="monthly-pane"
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
          </>
        )}
        <button
          type="button"
          onClick={() => setShowFutureLog((value) => !value)}
          aria-label={showFutureLog ? "Back to Monthly/Daily Log" : "Go to Future Log"}
          className="absolute top-1/2 left-1/2 z-10 flex size-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-background text-foreground shadow-sm hover:bg-accent"
        >
          {showFutureLog ? "‹" : "›"}
        </button>
      </div>
    </main>
  );
}
```

Note the floating button moved outside the ternary — it's the same button in both states (same position, same element), just its icon/label/click-behavior flips via `showFutureLog`. This avoids duplicating the button markup and keeps exactly one button in the DOM at a time.

- [ ] **Step 3: Run the full verification suite**

Run: `yarn lint && yarn tsc --noEmit && yarn build && yarn test`
Expected: all four clean, whole project, no carve-outs.

- [ ] **Step 4: Commit**

```bash
git add components/monthly-daily/monthly-carousel.tsx app/page.tsx
git commit -m "Add embedded Future Log reachable via a floating chevron toggle"
```

---

### Task 2: Manual verification

**Files:** none (verification only; fix-and-recommit if anything fails)

- [ ] **Step 1: Start the dev server**

Run: `yarn dev` (pick a free port if 3000 is taken)

- [ ] **Step 2: Manually verify in the browser**

- The floating `›` button appears centered on the border between the Monthly and Daily panes.
- Clicking it swaps to a full-width carousel showing **next month** (not the Monthly pane's current month), instantly, no animation.
- A `‹` button appears in the same spot; clicking it returns to the normal split view.
- Scrolling/peeking within Future Log navigates independently — after returning to the split view, the Monthly pane's own displayed month is unchanged from before Future Log was opened.
- Reopening Future Log after having scrolled it away from next month: confirm it resumes wherever it was left (session-only state; no persistence expected) rather than resetting to next month again on every open — if this doesn't hold, note it as a finding, don't fix silently.
- Clicking a day row inside Future Log returns to the split view with the Daily pane showing that day.
- No console errors at any point.

- [ ] **Step 3: Stop the dev server**

Stop only the server started in Step 1 — do not use a broad `pkill -f "next dev"`.

- [ ] **Step 4: Fix and recommit if anything failed**

If any check in Step 2 failed, fix the relevant file from Task 1, rerun `yarn lint && yarn tsc --noEmit`, and commit the fix separately with a message describing what was broken.

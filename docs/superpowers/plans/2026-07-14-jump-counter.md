# Jump Counter Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show a per-task jump (migration) counter badge in the Daily pane, with an escalating red/purple alert state at 4+ jumps, and let a migrated-away entry link straight to the copy it produced.

**Architecture:** A new `jumpCount` field on `Entry` is incremented by the existing `migrateEntry` function and carried onto the new copy it creates; the dead original additionally records `migratedToId`/`migratedToDate` pointing at that copy. `EntryRow` (in `components/entry-list.tsx`) renders the badge/alert styling from `jumpCount` and, for dead entries, a clickable link built from the two new pointer fields that reuses the app's existing "jump to a specific day" navigation plumbing (`currentDay`/`currentMonth`/`scrollToDayToken` in `app/page.tsx`).

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript, Tailwind v4, Vitest for pure-logic tests, manual Playwright scripts (via `npx`/direct `playwright` import — already available in this environment, not a project dependency) for UI verification since this repo has no component-testing setup (`vitest.config.ts` uses `environment: "node"`, no `@testing-library/react`).

## Global Constraints

- Only `task` entries ever have a jump count — `migrateEntry` already no-ops for other types; nothing else needs a type guard added.
- The alert threshold is hardcoded at `jumpCount >= 4` (not configurable) per the approved design.
- The alert/badge colors are deliberate one-off exceptions to this app's otherwise strictly monochrome design system. Use these exact values everywhere, not existing design tokens:
  - Normal-tier ball and 4+-tier row background: `#b91c1c` (`rgb(185, 28, 28)`)
  - 4+-tier ball: `#a855f7` (`rgb(168, 85, 247)`)
- `MonthDayRow` (the Monthly/Future panes' compact per-day list) is explicitly out of scope — no badge or color changes there.
- No new source files are created by this plan; every change is to an existing file. (Verification scripts are throwaway files under `/tmp`, not part of the repo.)

---

## Task 1: Data model — `jumpCount` and migration pointer fields

**Files:**
- Modify: `lib/entries.ts`
- Test: `lib/entries.test.ts`

**Interfaces:**
- Produces: `Entry.jumpCount?: number`, `Entry.migratedToId?: string`, `Entry.migratedToDate?: string` — consumed by Task 2 (`jumpCount` for badge rendering) and Task 3 (`migratedToId`/`migratedToDate` for the link).
- `migrateEntry(data, fromDate, id, toDate): EntriesByDate` keeps its existing signature; only its internal behavior changes.

- [ ] **Step 1: Write the failing tests**

Add these three tests inside the existing `describe("migrateEntry", ...)` block in `lib/entries.test.ts` (after the existing tests, before the closing `});` of that describe block):

```ts
  it("sets jumpCount to 1 on the copy when migrating an entry with no prior jumps", () => {
    const data = addEntry({}, day, { type: "task", text: "Task" });
    const id = getEntriesForDate(data, day)[0].id;
    const result = migrateEntry(data, day, id, otherDay);
    expect(getEntriesForDate(result, otherDay)[0].jumpCount).toBe(1);
  });

  it("carries the jump count forward across repeated migrations", () => {
    const thirdDay = new Date(2026, 6, 14);
    const data = addEntry({}, day, { type: "task", text: "Task" });
    const id = getEntriesForDate(data, day)[0].id;
    const onceMigrated = migrateEntry(data, day, id, otherDay);
    const copyId = getEntriesForDate(onceMigrated, otherDay)[0].id;
    const twiceMigrated = migrateEntry(onceMigrated, otherDay, copyId, thirdDay);
    expect(getEntriesForDate(twiceMigrated, thirdDay)[0].jumpCount).toBe(2);
  });

  it("sets migratedToId and migratedToDate on the original when migrated", () => {
    const data = addEntry({}, day, { type: "task", text: "Task" });
    const id = getEntriesForDate(data, day)[0].id;
    const result = migrateEntry(data, day, id, otherDay);
    const original = getEntriesForDate(result, day)[0];
    const copy = getEntriesForDate(result, otherDay)[0];
    expect(original.migratedToId).toBe(copy.id);
    expect(original.migratedToDate).toBe("2026-07-13");
  });
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `yarn test`
Expected: 3 new failures in `migrateEntry` (e.g. `expected undefined to be 1`), all other existing tests still pass.

- [ ] **Step 3: Implement the data model changes**

In `lib/entries.ts`, update the `Entry` interface:

```ts
export interface Entry {
  id: string;
  type: EntryType;
  status?: EntryStatus;
  text: string;
  time?: string;
  jumpCount?: number;
  migratedToId?: string;
  migratedToDate?: string;
}
```

Replace the body of `migrateEntry` with:

```ts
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

  const toKey = toISODate(toDate);
  const copy: Entry = {
    ...original,
    id: crypto.randomUUID(),
    status: "open",
    jumpCount: (original.jumpCount ?? 0) + 1,
  };

  const migratedOriginal: Entry = {
    ...original,
    status: "migrated",
    migratedToId: copy.id,
    migratedToDate: toKey,
  };
  const afterFrom: EntriesByDate = {
    ...data,
    [fromKey]: source.map((entry) => (entry.id === id ? migratedOriginal : entry)),
  };

  const existingTarget = afterFrom[toKey] ?? [];
  return { ...afterFrom, [toKey]: [...existingTarget, copy] };
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `yarn test`
Expected: all tests pass, including the 3 new ones (output ends with something like `Tests  43 passed (43)`).

- [ ] **Step 5: Commit**

```bash
git add lib/entries.ts lib/entries.test.ts
git commit -m "Add jumpCount and migration-link fields to Entry"
```

---

## Task 2: Badge rendering, alert thresholds, and hover layout

**Files:**
- Modify: `components/entry-list.tsx`
- Modify: `components/monthly-daily/entry-row-actions.tsx`

**Interfaces:**
- Consumes: `Entry.jumpCount` (from Task 1). Does not touch `migratedToId`/`migratedToDate` (that's Task 3).
- No new props on `EntryList`/`EntryRow` in this task — purely internal rendering logic.
- Produces: the visual badge/alert/hover behavior that Task 3 builds on top of (the migrated-link text sits alongside this in the same row).

This task has no pure-logic unit test — it's presentational. Verify with the Playwright script in Step 5.

- [ ] **Step 1: Update `EntryRowActions` to not reserve layout space at rest**

In `components/monthly-daily/entry-row-actions.tsx`, change the wrapping `<span>`'s className (currently `"flex shrink-0 items-center gap-1 opacity-0 group-hover:opacity-100"`) to:

```tsx
    <span className="absolute right-1 flex items-center gap-1 opacity-0 group-hover:opacity-100">
```

This requires its parent `<li>` (in `entry-list.tsx`, Step 2 below) to be `position: relative` so the icons anchor to the row, not the page.

- [ ] **Step 2: Add the badge and alert-row styling in `EntryRow`**

In `components/entry-list.tsx`, inside the `EntryRow` function, add this line right after the existing `const editable = entry.status !== "migrated";` line:

```tsx
  const jumpCount = entry.status === "migrated" ? 0 : (entry.jumpCount ?? 0);
  const alert = jumpCount >= 4;
```

Replace the `<li>`'s className (currently `"group flex items-baseline gap-2 px-1 py-0.5"`) with:

```tsx
    <li
      className={cn(
        "group relative flex items-baseline gap-2 rounded-md px-1 py-0.5",
        alert && "bg-[#b91c1c]"
      )}
    >
```

In the non-editing display `<span>`, add `alert && "text-white"` to its `cn(...)` call so it reads:

```tsx
          className={cn(
            "min-w-0 flex-1 whitespace-pre-wrap break-words",
            entry.status === "done" && "text-muted-foreground line-through",
            editable && "cursor-text",
            alert && "text-white"
          )}
```

Immediately after the existing `{entry.status === "migrated" && <span className="text-text-tertiary">(migrated)</span>}` line, add the badge:

```tsx
      {jumpCount > 0 && (
        <span
          aria-label={`Migrated ${jumpCount} time${jumpCount === 1 ? "" : "s"}`}
          className={cn(
            "flex size-[17px] shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white transition-transform group-hover:-translate-x-[42px]",
            alert ? "bg-[#a855f7]" : "bg-[#b91c1c]"
          )}
        >
          {jumpCount}
        </span>
      )}
```

- [ ] **Step 3: Start the dev server**

Run (in the background — it must keep running for the verification script):
```bash
yarn dev
```
Expected: "Ready" log, server listening on `http://localhost:3000`.

- [ ] **Step 4: Write the Playwright verification script**

Create `/tmp/bujo-verify-badge.mjs`:

```js
import { chromium } from "playwright";

function toISODate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const todayKey = toISODate(new Date());

const seed = {
  [todayKey]: [
    { id: "e0", type: "task", status: "open", text: "No jumps yet" },
    { id: "e1", type: "task", status: "open", text: "Two jumps", jumpCount: 2 },
    { id: "e2", type: "task", status: "open", text: "Four jumps", jumpCount: 4 },
  ],
};

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto("http://localhost:3000");
await page.evaluate((data) => {
  window.localStorage.setItem("bujo:entries", JSON.stringify(data));
}, seed);
await page.reload();

const noJumpsRow = page.locator("li", { hasText: "No jumps yet" });
const twoJumpsRow = page.locator("li", { hasText: "Two jumps" });
const fourJumpsRow = page.locator("li", { hasText: "Four jumps" });

if (await noJumpsRow.locator('[aria-label^="Migrated"]').count()) {
  throw new Error("FAIL: badge rendered on an entry with no jumps");
}

const twoBall = twoJumpsRow.locator('[aria-label="Migrated 2 times"]');
await twoBall.waitFor();
const twoBallColor = await twoBall.evaluate((el) => getComputedStyle(el).backgroundColor);
if (twoBallColor !== "rgb(185, 28, 28)") {
  throw new Error(`FAIL: two-jump ball color was ${twoBallColor}, expected rgb(185, 28, 28)`);
}
const twoRowColor = await twoJumpsRow.evaluate((el) => getComputedStyle(el).backgroundColor);
if (twoRowColor === "rgb(185, 28, 28)") {
  throw new Error("FAIL: two-jump row background should not be red");
}

const fourBall = fourJumpsRow.locator('[aria-label="Migrated 4 times"]');
await fourBall.waitFor();
const fourBallColor = await fourBall.evaluate((el) => getComputedStyle(el).backgroundColor);
if (fourBallColor !== "rgb(168, 85, 247)") {
  throw new Error(`FAIL: four-jump ball color was ${fourBallColor}, expected rgb(168, 85, 247)`);
}
const fourRowColor = await fourJumpsRow.evaluate((el) => getComputedStyle(el).backgroundColor);
if (fourRowColor !== "rgb(185, 28, 28)") {
  throw new Error(`FAIL: four-jump row background was ${fourRowColor}, expected rgb(185, 28, 28)`);
}

await twoJumpsRow.hover();
await page.waitForTimeout(150);
const translateX = await twoBall.evaluate((el) => {
  const matrix = new DOMMatrixReadOnly(getComputedStyle(el).transform);
  return matrix.m41;
});
if (Math.round(translateX) !== -42) {
  throw new Error(`FAIL: ball translateX was ${translateX}, expected -42`);
}
const migrateIcon = twoJumpsRow.locator('[aria-label="Migrate entry"]');
const iconOpacity = await migrateIcon.evaluate((el) => getComputedStyle(el).opacity);
if (iconOpacity !== "1") {
  throw new Error(`FAIL: migrate icon opacity on hover was ${iconOpacity}, expected 1`);
}

console.log("PASS: badge rendering, thresholds, and hover layout all correct");
await browser.close();
```

- [ ] **Step 5: Run the verification script**

Run: `node /tmp/bujo-verify-badge.mjs`
Expected: `PASS: badge rendering, thresholds, and hover layout all correct`, exit code 0. If Playwright complains about missing browsers, run `npx playwright install chromium` once, then re-run the script.

- [ ] **Step 6: Commit**

```bash
git add components/entry-list.tsx components/monthly-daily/entry-row-actions.tsx
git commit -m "Render jump-count badge with escalating alert styling"
```

---

## Task 3: Migrated-entry link and jump-to-day navigation

**Files:**
- Modify: `lib/date.ts`
- Modify: `components/entry-list.tsx`
- Modify: `components/monthly-daily/daily-carousel.tsx`
- Modify: `app/page.tsx`

**Interfaces:**
- Consumes: `Entry.migratedToId`/`Entry.migratedToDate` (Task 1); the existing `scrollToDayToken`/`scrollRequest` mechanism already wired through `MonthlyCarousel` → `MonthCarouselShell` (unchanged by this plan).
- Produces: `fromISODate(iso: string): Date` in `lib/date.ts`; `EntryList`/`EntryRow` gain `onJumpToEntry: (date: Date) => void`; `DailyCarousel` gains the same prop and forwards it; `app/page.tsx` gains `jumpToDate(date: Date): void`.

- [ ] **Step 1: Add `fromISODate` to `lib/date.ts`**

`toISODate` has no existing inverse, and `new Date("2026-07-18")` parses as UTC midnight — which can display as the wrong local day. Add this function right after `toISODate` in `lib/date.ts`:

```ts
export function fromISODate(iso: string): Date {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day);
}
```

- [ ] **Step 2: Wire `onJumpToEntry` through `EntryList` and make the migrated annotation clickable**

In `components/entry-list.tsx`, add the import:

```ts
import { formatDayLabel, fromISODate } from "@/lib/date";
```

Add `onJumpToEntry: (date: Date) => void` to both interfaces:

```ts
interface EntryListProps {
  date: Date;
  entries: Entry[];
  onToggleDone: (id: string) => void;
  onUpdateText: (id: string, text: string) => void;
  onUpdateTime: (id: string, time: string | undefined) => void;
  onMigrate: (id: string, toDate: Date) => void;
  onDelete: (id: string) => void;
  onJumpToEntry: (date: Date) => void;
}
```

```ts
interface EntryRowProps {
  date: Date;
  entry: Entry;
  onToggleDone: () => void;
  onUpdateText: (text: string) => void;
  onUpdateTime: (time: string | undefined) => void;
  onMigrate: (id: string, toDate: Date) => void;
  onDelete: (id: string) => void;
  onJumpToEntry: (date: Date) => void;
}
```

Update `EntryList`'s function signature and its `<EntryRow>` call to destructure and forward the new prop:

```tsx
export function EntryList({
  date,
  entries,
  onToggleDone,
  onUpdateText,
  onUpdateTime,
  onMigrate,
  onDelete,
  onJumpToEntry,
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
          onJumpToEntry={onJumpToEntry}
        />
      ))}
    </ul>
  );
}
```

And `EntryRow`'s function signature:

```tsx
function EntryRow({
  date,
  entry,
  onToggleDone,
  onUpdateText,
  onUpdateTime,
  onMigrate,
  onDelete,
  onJumpToEntry,
}: EntryRowProps) {
```

Add this line right after the `const alert = jumpCount >= 4;` line (added in Task 2, Step 2) — a local `const` is needed rather than repeated `entry.migratedToDate` accesses so TypeScript can narrow it to `string` inside the `onClick` closure below:

```tsx
  const migratedToDate = entry.migratedToDate;
```

Replace the existing line:

```tsx
      {entry.status === "migrated" && <span className="text-text-tertiary">(migrated)</span>}
```

with:

```tsx
      {entry.status === "migrated" && (
        migratedToDate ? (
          <button
            type="button"
            onClick={() => onJumpToEntry(fromISODate(migratedToDate))}
            className="text-text-tertiary underline decoration-dotted hover:text-foreground"
          >
            (migrated → {formatDayLabel(fromISODate(migratedToDate))})
          </button>
        ) : (
          <span className="text-text-tertiary">(migrated)</span>
        )
      )}
```

- [ ] **Step 3: Thread `onJumpToEntry` through `DailyCarousel`**

In `components/monthly-daily/daily-carousel.tsx`, add `onJumpToEntry: (date: Date) => void` to the props interface:

```tsx
interface DailyCarouselProps {
  currentDay: Date;
  onChangeDay: (date: Date) => void;
  onJumpToCurrentDay: () => void;
  onJumpToEntry: (date: Date) => void;
  getEntriesForDate: (date: Date) => Entry[];
  onAddEntry: (date: Date, input: NewEntryInput) => void;
  onUpdateText: (date: Date, id: string, text: string) => void;
  onUpdateTime: (date: Date, id: string, time: string | undefined) => void;
  onToggleDone: (date: Date, id: string) => void;
  onMigrate: (date: Date, id: string, toDate: Date) => void;
  onDelete: (date: Date, id: string) => void;
}
```

Destructure it in the component's parameters:

```tsx
export function DailyCarousel({
  currentDay,
  onChangeDay,
  onJumpToCurrentDay,
  onJumpToEntry,
  getEntriesForDate,
  onAddEntry,
  onUpdateText,
  onUpdateTime,
  onToggleDone,
  onMigrate,
  onDelete,
}: DailyCarouselProps) {
```

And pass it to `EntryList`:

```tsx
              <EntryList
                date={currentDay}
                entries={entries}
                onToggleDone={(id) => onToggleDone(currentDay, id)}
                onUpdateText={(id, text) => onUpdateText(currentDay, id, text)}
                onUpdateTime={(id, time) => onUpdateTime(currentDay, id, time)}
                onMigrate={(id, toDate) => onMigrate(currentDay, id, toDate)}
                onDelete={(id) => onDelete(currentDay, id)}
                onJumpToEntry={onJumpToEntry}
              />
```

- [ ] **Step 4: Add `jumpToDate` in `app/page.tsx` and pass it down**

Add this function in `app/page.tsx` right after the existing `jumpToCurrentDay` function:

```ts
  function jumpToDate(date: Date) {
    setCurrentDay(date);
    setCurrentMonth(startOfMonth(date));
    setScrollToDayToken((token) => token + 1);
  }
```

Add `onJumpToEntry={jumpToDate}` to the `<DailyCarousel>` element's props (alongside the existing `onJumpToCurrentDay={jumpToCurrentDay}`).

- [ ] **Step 5: Write the Playwright verification script**

Ensure `yarn dev` is still running (from Task 2, Step 3 — if it isn't, start it again and wait for "Ready").

Create `/tmp/bujo-verify-migrated-link.mjs`:

```js
import { chromium } from "playwright";

function toISODate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const today = new Date();
const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
const todayKey = toISODate(today);
const tomorrowKey = toISODate(tomorrow);

const seed = {
  [todayKey]: [
    {
      id: "dead1",
      type: "task",
      status: "migrated",
      text: "Renew passport",
      migratedToId: "live1",
      migratedToDate: tomorrowKey,
    },
  ],
  [tomorrowKey]: [
    { id: "live1", type: "task", status: "open", text: "Renew passport", jumpCount: 1 },
  ],
};

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto("http://localhost:3000");
await page.evaluate((data) => {
  window.localStorage.setItem("bujo:entries", JSON.stringify(data));
}, seed);
await page.reload();

const link = page.locator("button", { hasText: "migrated" });
await link.waitFor();
await link.click();
await page.waitForTimeout(300);

const labelText = await page.locator("button.label-sm").innerText();
if (!labelText.includes(String(tomorrow.getDate()))) {
  throw new Error(`FAIL: daily label was "${labelText}", expected it to include ${tomorrow.getDate()}`);
}

const activeDayRow = page.locator(`[data-day="${tomorrowKey}"]`);
const isActive = await activeDayRow.evaluate((el) => el.className.includes("font-bold"));
if (!isActive) {
  throw new Error("FAIL: monthly pane's day row for tomorrow is not marked active");
}

console.log("PASS: clicking the migrated link jumps the daily pane and highlights the day in the monthly pane");
await browser.close();
```

- [ ] **Step 6: Run the verification script**

Run: `node /tmp/bujo-verify-migrated-link.mjs`
Expected: `PASS: clicking the migrated link jumps the daily pane and highlights the day in the monthly pane`, exit code 0.

- [ ] **Step 7: Run the full existing check suite**

Run: `yarn lint && yarn test && yarn build`
Expected: all three succeed with no errors (lint clean, all vitest tests pass, production build succeeds).

- [ ] **Step 8: Commit**

```bash
git add lib/date.ts components/entry-list.tsx components/monthly-daily/daily-carousel.tsx app/page.tsx
git commit -m "Add clickable migrated-entry link that jumps to the day it moved to"
```

# Collections Notes Formatting Toolbar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a Bold/Strikethrough formatting toolbar below the month label in the Collections notes view, wrapping/unwrapping the current textarea selection in Markdown-style markers (`**`/`~~`).

**Architecture:** A new pure module (`lib/text-markers.ts`) implements the wrap/unwrap toggle logic on plain strings given a selection range. A new presentational component (`components/monthly-daily/notes-format-toolbar.tsx`) renders the two buttons. `components/monthly-daily/collections-carousel.tsx` wires them together: it tracks the live textarea selection, calls the pure toggle function on click, and restores the resulting selection range via the same `useLayoutEffect` pattern already used for the existing Tab-key fix (generalized from a single cursor position to a `{start, end}` range).

**Tech Stack:** Next.js 16 / React 19 / TypeScript, Tailwind v4, existing shadcn `Button` component, lucide-react icons (`Bold`, `Strikethrough`), Vitest for pure-function tests, manual Playwright verification (via the sibling `gemphub` project's `node_modules/playwright`, the same technique used all session — adjust the import path if that sibling project isn't present).

## Global Constraints

- No new npm dependencies — `Bold`/`Strikethrough` already exist in the installed `lucide-react` version; the `Button` component already exists in `components/ui/button.tsx`.
- Notes stay plain strings — no storage format change, no migration. `lib/collections-storage.ts` and `hooks/use-collection-notes.ts` are untouched.
- Toolbar-only interaction — no keyboard shortcuts (Ctrl/Cmd+B etc.) in this pass.
- Buttons disabled (not just inert) whenever the textarea has no active (non-empty) selection — no "insert empty markers at the cursor" behavior.
- Toggle detection must handle both "markers sit just outside the selection" and "the selection's own first/last characters are the markers" — either case unwraps; anything else wraps.

---

### Task 1: Pure marker-toggle logic

**Files:**
- Create: `lib/text-markers.ts`
- Test: `lib/text-markers.test.ts`

**Interfaces:**
- Produces: `BOLD_MARKER: string` (`"**"`), `STRIKETHROUGH_MARKER: string` (`"~~"`), `toggleMarker(value: string, selectionStart: number, selectionEnd: number, marker: string): { value: string; selectionStart: number; selectionEnd: number }` — all named exports from `lib/text-markers.ts`. Task 3 imports and calls `toggleMarker` directly; nothing else depends on this task.

- [ ] **Step 1: Write the failing tests**

Create `lib/text-markers.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { BOLD_MARKER, STRIKETHROUGH_MARKER, toggleMarker } from "./text-markers";

describe("toggleMarker", () => {
  it("wraps a selection that isn't touching any marker", () => {
    const result = toggleMarker("hello world", 0, 5, BOLD_MARKER);
    expect(result.value).toBe("**hello** world");
    expect(result.selectionStart).toBe(2);
    expect(result.selectionEnd).toBe(7);
  });

  it("unwraps when the markers sit just outside the selection", () => {
    const result = toggleMarker("**hello** world", 2, 7, BOLD_MARKER);
    expect(result.value).toBe("hello world");
    expect(result.selectionStart).toBe(0);
    expect(result.selectionEnd).toBe(5);
  });

  it("unwraps when the selection's own edges are the markers", () => {
    const result = toggleMarker("**hello** world", 0, 9, BOLD_MARKER);
    expect(result.value).toBe("hello world");
    expect(result.selectionStart).toBe(0);
    expect(result.selectionEnd).toBe(5);
  });

  it("wraps and unwraps with the strikethrough marker", () => {
    const wrapped = toggleMarker("todo item", 0, 9, STRIKETHROUGH_MARKER);
    expect(wrapped.value).toBe("~~todo item~~");
    expect(wrapped.selectionStart).toBe(2);
    expect(wrapped.selectionEnd).toBe(11);

    const unwrapped = toggleMarker(wrapped.value, wrapped.selectionStart, wrapped.selectionEnd, STRIKETHROUGH_MARKER);
    expect(unwrapped.value).toBe("todo item");
    expect(unwrapped.selectionStart).toBe(0);
    expect(unwrapped.selectionEnd).toBe(9);
  });

  it("wraps a selection at the very start of the string", () => {
    const result = toggleMarker("hello", 0, 5, BOLD_MARKER);
    expect(result.value).toBe("**hello**");
    expect(result.selectionStart).toBe(2);
    expect(result.selectionEnd).toBe(7);
  });

  it("wraps a partial overlap with an existing marker as a fresh pair, not a special case", () => {
    // Selecting "bol" (indices 2-5) out of "**bold**": the "outside" check
    // fails (chars at 5-7 are "d*", not "**"), and the "inside" check fails
    // (selection is only 3 chars, shorter than markerLength * 2), so this
    // wraps a fresh pair around just "bol" rather than treating it specially.
    const result = toggleMarker("**bold**", 2, 5, BOLD_MARKER);
    expect(result.value).toBe("****bol**d**");
    expect(result.selectionStart).toBe(4);
    expect(result.selectionEnd).toBe(7);
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `yarn test`
Expected: FAIL — `lib/text-markers.ts` does not exist yet (import error).

- [ ] **Step 3: Implement `lib/text-markers.ts`**

```ts
export const BOLD_MARKER = "**";
export const STRIKETHROUGH_MARKER = "~~";

export interface MarkerToggleResult {
  value: string;
  selectionStart: number;
  selectionEnd: number;
}

export function toggleMarker(
  value: string,
  selectionStart: number,
  selectionEnd: number,
  marker: string
): MarkerToggleResult {
  const markerLength = marker.length;

  const outsideBefore = value.slice(selectionStart - markerLength, selectionStart);
  const outsideAfter = value.slice(selectionEnd, selectionEnd + markerLength);
  const wrappedOutside = outsideBefore === marker && outsideAfter === marker;

  const insideStart = value.slice(selectionStart, selectionStart + markerLength);
  const insideEnd = value.slice(selectionEnd - markerLength, selectionEnd);
  const wrappedInside =
    !wrappedOutside &&
    selectionEnd - selectionStart >= markerLength * 2 &&
    insideStart === marker &&
    insideEnd === marker;

  if (wrappedOutside) {
    const newValue =
      value.slice(0, selectionStart - markerLength) +
      value.slice(selectionStart, selectionEnd) +
      value.slice(selectionEnd + markerLength);
    return {
      value: newValue,
      selectionStart: selectionStart - markerLength,
      selectionEnd: selectionEnd - markerLength,
    };
  }

  if (wrappedInside) {
    const newValue =
      value.slice(0, selectionStart) +
      value.slice(selectionStart + markerLength, selectionEnd - markerLength) +
      value.slice(selectionEnd);
    return {
      value: newValue,
      selectionStart,
      selectionEnd: selectionEnd - markerLength * 2,
    };
  }

  const newValue =
    value.slice(0, selectionStart) +
    marker +
    value.slice(selectionStart, selectionEnd) +
    marker +
    value.slice(selectionEnd);
  return {
    value: newValue,
    selectionStart: selectionStart + markerLength,
    selectionEnd: selectionEnd + markerLength,
  };
}
```

Note on the `selectionStart - markerLength` / `selectionEnd + markerLength` slicing near the string's edges: this is deliberately *not* bounds-guarded. JS's `.slice()` clamps out-of-range indices rather than throwing, and a slice near either edge of the string can only come back *shorter* than `markerLength` when there aren't enough real characters there — never longer, and never a different (wraparound) substring — so it can never spuriously equal the fixed-length `marker` string. The boundary tests in Step 1 lock this invariant in; don't add manual bounds checks here.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `yarn test`
Expected: PASS — all tests in `lib/text-markers.test.ts` pass, and the existing suite (`lib/date.test.ts`, `lib/entries.test.ts`) still passes.

- [ ] **Step 5: Lint and typecheck**

Run: `yarn lint && yarn tsc --noEmit`
Expected: both clean, no errors.

- [ ] **Step 6: Commit**

```bash
git add lib/text-markers.ts lib/text-markers.test.ts
git commit -m "Add pure toggleMarker logic for wrapping/unwrapping Markdown-style markers"
```

---

### Task 2: Formatting toolbar component

**Files:**
- Create: `components/monthly-daily/notes-format-toolbar.tsx`

**Interfaces:**
- Consumes: the existing `Button` component from `@/components/ui/button` (`variant="ghost" size="icon-sm"`, accepts standard `React.ComponentProps<"button">` including `disabled`, `onClick`, `type`, `aria-label`).
- Produces: `NotesFormatToolbar` component with props `{ disabled: boolean; onToggleBold: () => void; onToggleStrikethrough: () => void }`. Task 3 renders this directly.

- [ ] **Step 1: Create the component**

```tsx
"use client";

import { Bold, Strikethrough } from "lucide-react";
import { Button } from "@/components/ui/button";

interface NotesFormatToolbarProps {
  disabled: boolean;
  onToggleBold: () => void;
  onToggleStrikethrough: () => void;
}

export function NotesFormatToolbar({
  disabled,
  onToggleBold,
  onToggleStrikethrough,
}: NotesFormatToolbarProps) {
  return (
    <div className="mb-2 flex items-center gap-1">
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label="Bold"
        disabled={disabled}
        onClick={onToggleBold}
      >
        <Bold className="size-4" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label="Strikethrough"
        disabled={disabled}
        onClick={onToggleStrikethrough}
      >
        <Strikethrough className="size-4" />
      </Button>
    </div>
  );
}
```

- [ ] **Step 2: Lint and typecheck**

Run: `yarn lint && yarn tsc --noEmit`
Expected: both clean. (This component isn't rendered anywhere yet, so there's nothing to manually verify until Task 3 wires it in.)

- [ ] **Step 3: Commit**

```bash
git add components/monthly-daily/notes-format-toolbar.tsx
git commit -m "Add NotesFormatToolbar presentational component"
```

---

### Task 3: Wire the toolbar into Collections notes

**Files:**
- Modify: `components/monthly-daily/collections-carousel.tsx` (full replacement below)

**Interfaces:**
- Consumes: `toggleMarker`, `BOLD_MARKER`, `STRIKETHROUGH_MARKER` from `@/lib/text-markers` (Task 1); `NotesFormatToolbar` from `@/components/monthly-daily/notes-format-toolbar` (Task 2).
- Produces: no new exports — `CollectionsCarousel`'s external props are unchanged, so `app/page.tsx` needs no changes.

- [ ] **Step 1: Replace `components/monthly-daily/collections-carousel.tsx` in full**

```tsx
"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { formatMonthLabel } from "@/lib/date";
import { BOLD_MARKER, STRIKETHROUGH_MARKER, toggleMarker } from "@/lib/text-markers";
import { MonthCarouselShell } from "@/components/monthly-daily/month-carousel-shell";
import { NotesFormatToolbar } from "@/components/monthly-daily/notes-format-toolbar";

interface CollectionsCarouselProps {
  currentMonth: Date;
  onChangeMonth: (date: Date) => void;
  getNotesForMonth: (month: Date) => string;
  onChangeNotes: (month: Date, text: string) => void;
}

function handleTextareaWheel(event: React.WheelEvent<HTMLTextAreaElement>) {
  const el = event.currentTarget;
  const atTop = el.scrollTop <= 0;
  const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 1;
  if ((event.deltaY < 0 && !atTop) || (event.deltaY > 0 && !atBottom)) {
    event.stopPropagation();
  }
}

export function CollectionsCarousel({
  currentMonth,
  onChangeMonth,
  getNotesForMonth,
  onChangeNotes,
}: CollectionsCarouselProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const pendingSelectionRef = useRef<{ start: number; end: number } | null>(null);
  const [selection, setSelection] = useState({ start: 0, end: 0 });
  const [trackedMonth, setTrackedMonth] = useState(currentMonth);

  // Reset the tracked selection when the visible month changes (peek/wheel
  // navigation or a header jump) — computed during render, not in an effect,
  // so the toolbar never shows a stale "enabled" state left over from the
  // previous month's selection for even one frame. Mirrors the render-time
  // state adjustment MonthCarouselShell already uses for its own tracking.
  if (trackedMonth.getTime() !== currentMonth.getTime()) {
    setTrackedMonth(currentMonth);
    setSelection({ start: 0, end: 0 });
  }

  // Restore the selection right after a toolbar- or Tab-triggered edit
  // commits. This runs in useLayoutEffect (synchronously, right after the DOM
  // updates) rather than requestAnimationFrame — a rAF callback fires on the
  // next paint, which is late enough that fast subsequent keystrokes can land
  // before it runs, landing at the wrong position and garbling the typed text.
  useLayoutEffect(() => {
    if (pendingSelectionRef.current !== null && textareaRef.current) {
      textareaRef.current.selectionStart = pendingSelectionRef.current.start;
      textareaRef.current.selectionEnd = pendingSelectionRef.current.end;
      pendingSelectionRef.current = null;
    }
  });

  function handleTextareaSelect(event: React.SyntheticEvent<HTMLTextAreaElement>) {
    const el = event.currentTarget;
    setSelection({ start: el.selectionStart, end: el.selectionEnd });
  }

  // Tab normally moves focus to the next element instead of typing — intercept
  // it and insert a literal tab character at the cursor, like a text editor.
  function handleTextareaKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>, month: Date) {
    if (event.key !== "Tab") return;
    event.preventDefault();
    const el = event.currentTarget;
    const { selectionStart, selectionEnd, value } = el;
    const nextValue = `${value.slice(0, selectionStart)}\t${value.slice(selectionEnd)}`;
    pendingSelectionRef.current = { start: selectionStart + 1, end: selectionStart + 1 };
    onChangeNotes(month, nextValue);
  }

  function applyMarker(month: Date, marker: string) {
    const el = textareaRef.current;
    if (!el) return;
    const result = toggleMarker(el.value, el.selectionStart, el.selectionEnd, marker);
    pendingSelectionRef.current = { start: result.selectionStart, end: result.selectionEnd };
    onChangeNotes(month, result.value);
  }

  return (
    <MonthCarouselShell currentMonth={currentMonth} onChangeMonth={onChangeMonth}>
      {(month) => (
        <>
          <div className="label-sm mb-2">{formatMonthLabel(month)}</div>
          <NotesFormatToolbar
            disabled={selection.end <= selection.start}
            onToggleBold={() => applyMarker(month, BOLD_MARKER)}
            onToggleStrikethrough={() => applyMarker(month, STRIKETHROUGH_MARKER)}
          />
          <textarea
            ref={textareaRef}
            value={getNotesForMonth(month)}
            onChange={(event) => onChangeNotes(month, event.target.value)}
            onSelect={handleTextareaSelect}
            onWheel={handleTextareaWheel}
            onKeyDown={(event) => handleTextareaKeyDown(event, month)}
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
Expected: both clean.

- [ ] **Step 3: Run the full test suite**

Run: `yarn test`
Expected: PASS — all existing tests plus `lib/text-markers.test.ts` from Task 1.

- [ ] **Step 4: Start the dev server**

Run: `yarn dev` (in the background, or check whether one is already running on port 3000 with `curl -s http://localhost:3000 -o /dev/null -w "%{http_code}\n"` — reuse it if so, since Next's Turbopack dev server hot-reloads on file save).

- [ ] **Step 5: Write and run a Playwright verification script**

Save as `/tmp/verify-notes-toolbar.mjs` (adjust the `chromium` import path to wherever a Playwright install is available — this repo doesn't have one directly; the rest of this session has used a sibling prototype's, e.g. `../gemphub/node_modules/playwright/index.mjs`):

```js
import { chromium } from "../gemphub/node_modules/playwright/index.mjs";

const results = [];
function check(name, cond) {
  results.push({ name, pass: !!cond });
  console.log(cond ? "PASS" : "FAIL", "-", name);
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await page.goto("http://localhost:3000", { waitUntil: "networkidle" });

// Navigate to the Collections view.
await page.locator('button[aria-label="Show next view"]').click(); // monthly -> future
await page.waitForTimeout(400);
await page.locator('button[aria-label="Show next view"]').click(); // future -> collections
await page.waitForTimeout(400);

const textarea = page.locator("textarea");
const boldBtn = page.locator('button[aria-label="Bold"]');
const strikeBtn = page.locator('button[aria-label="Strikethrough"]');

// --- No selection: buttons disabled ---
await textarea.click();
await textarea.type("hello world", { delay: 10 });
check("Bold disabled with no selection", await boldBtn.isDisabled());
check("Strikethrough disabled with no selection", await strikeBtn.isDisabled());

// --- Select "hello" (chars 0-5) and toggle Bold on ---
await page.evaluate(() => {
  const el = document.querySelector("textarea");
  el.focus();
  el.setSelectionRange(0, 5);
  el.dispatchEvent(new Event("select", { bubbles: true }));
});
check("Bold enabled with a selection", !(await boldBtn.isDisabled()));
await boldBtn.click();
let value = await textarea.inputValue();
check('Bold wraps the selection: "**hello** world"', value === "**hello** world");

// --- Toggle Bold off on the same (now-restored) selection ---
const selAfterWrap = await page.evaluate(() => {
  const el = document.querySelector("textarea");
  return { start: el.selectionStart, end: el.selectionEnd, value: el.value };
});
check("Selection restored to cover \"hello\" after wrapping", selAfterWrap.value.slice(selAfterWrap.start, selAfterWrap.end) === "hello");
await boldBtn.click();
value = await textarea.inputValue();
check('Bold toggles back off: "hello world"', value === "hello world");

// --- Strikethrough wraps too ---
await page.evaluate(() => {
  const el = document.querySelector("textarea");
  el.focus();
  el.setSelectionRange(0, 5);
  el.dispatchEvent(new Event("select", { bubbles: true }));
});
await strikeBtn.click();
value = await textarea.inputValue();
check('Strikethrough wraps the selection: "~~hello~~ world"', value === "~~hello~~ world");

// --- Switching months resets the toolbar to disabled ---
const downPeek = page.locator("main .overflow-y-auto button", { hasText: "↓" }).first();
await downPeek.click();
await page.waitForTimeout(300);
check("Toolbar disabled again after switching months", await boldBtn.isDisabled());

// --- Existing Tab-key behavior still works ---
await textarea.click();
await textarea.type("before", { delay: 10 });
await page.keyboard.press("Tab");
await textarea.type("after", { delay: 10 });
value = await textarea.inputValue();
check('Tab still inserts a literal tab: ends with "before\\tafter"', value.endsWith("before\tafter"));

const failed = results.filter((r) => !r.pass);
await browser.close();
if (failed.length) {
  console.error("\nFAILURES:", failed.map((f) => f.name));
  process.exit(1);
} else {
  console.log("\nALL PASS");
}
```

Run: `timeout 60 node /tmp/verify-notes-toolbar.mjs`
Expected: `ALL PASS` printed, exit code 0. If the Playwright import path fails, find an installed Playwright in a sibling prototype directory (`ls ../*/node_modules/playwright/index.mjs`) and adjust the import.

- [ ] **Step 6: Commit**

```bash
git add components/monthly-daily/collections-carousel.tsx
git commit -m "Wire a Bold/Strikethrough formatting toolbar into Collections notes"
```

---

## Self-Review Notes

- **Spec coverage:** `lib/text-markers.ts` (Task 1) covers the "Architecture" section's pure-logic requirements including both toggle-detection cases and the partial-overlap behavior; `NotesFormatToolbar` (Task 2) covers the toolbar component spec (icon buttons, disabled prop, same `Button` styling as the header's Calendar button); Task 3 covers the "Data flow", "Cursor handling", and "Interaction summary" sections (selection tracking, `pendingSelectionRef` generalization, toolbar placement between the month label and textarea, month-change reset). "Out of scope" items (no real rich rendering, no shortcuts, no active/pressed state) are simply not built — nothing in the plan does them.
- **Placeholder scan:** none — every step has complete, runnable code and concrete expected values (including the partial-overlap test's exact expected string, hand-derived rather than left as a tautology).
- **Type consistency:** `toggleMarker`'s return shape (`{ value, selectionStart, selectionEnd }`) is used identically in Task 1's tests and Task 3's `applyMarker`. `NotesFormatToolbarProps` in Task 2 exactly matches the props passed to `<NotesFormatToolbar>` in Task 3. `pendingCursorRef: number | null` from the prior Tab-key fix is fully replaced by `pendingSelectionRef: { start: number; end: number } | null` in Task 3 — no leftover references to the old name.

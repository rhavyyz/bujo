# Collections notes formatting toolbar — design

## Context

The Collections view's per-month notes (`components/monthly-daily/collections-carousel.tsx`) is a single plain `<textarea>` — see [2026-07-13-collections-carousel-design.md](2026-07-13-collections-carousel-design.md), which explicitly scoped rich text formatting out. This adds a formatting toolbar below the month label with Bold and Strikethrough buttons, matching the visual language of the done-task strikethrough (`entry.status === "done"` → `text-muted-foreground line-through` in `components/entry-list.tsx`) as closely as a `<textarea>` allows.

## Locked decisions (from user input)

- **Marker style, not real rich text:** a `<textarea>` cannot render inline styling, so formatting is expressed as literal Markdown-style markers (`**bold**`, `~~strikethrough~~`) inserted around the selection — not actual bold/crossed-out rendering while editing. Notes stay plain strings; no storage format change, no migration.
- **Toggle behavior:** clicking a button on an already-wrapped selection removes the markers (toggle off) rather than nesting a second pair.
- **No selection → disabled:** both buttons are disabled unless there's a non-empty text selection in the notes textarea. No "insert empty markers at the cursor" behavior.
- **Toolbar-only, no keyboard shortcuts:** scoped to the two toolbar buttons. No Ctrl/Cmd+B-style shortcuts.

## Architecture

### `lib/text-markers.ts` (new)

Pure module, mirroring the style of `lib/date.ts`/`lib/entries.ts`:

- `BOLD_MARKER = "**"`, `STRIKETHROUGH_MARKER = "~~"` — exported constants.
- `toggleMarker(value: string, selectionStart: number, selectionEnd: number, marker: string): { value: string; selectionStart: number; selectionEnd: number }`.
  - Requires `selectionStart < selectionEnd` (callers never invoke this without an active selection, since the toolbar buttons are disabled otherwise).
  - Detects "already wrapped" two ways: (a) the `marker.length` characters immediately outside `[selectionStart, selectionEnd)` equal `marker`, or (b) the selection's own first/last `marker.length` characters equal `marker`. Either match triggers unwrap.
  - **Unwrap:** strips the marker from wherever it matched, returns the new value and a selection range covering the same underlying text (now shorter).
  - **Wrap (default, no match found):** inserts `marker` immediately before `selectionStart` and immediately after `selectionEnd`, returns a selection range covering the original text between the two new marker instances.
  - A selection that only partially overlaps an existing marker (e.g. selecting "bol" out of "**bold**") matches neither detection case, so it wraps a fresh marker pair around just that partial selection — no special-casing, self-correctable by selecting precisely.

### `components/monthly-daily/notes-format-toolbar.tsx` (new)

Presentational component: two icon buttons using the existing shadcn `Button` (`variant="ghost" size="icon-sm"`, same as the `ContentHeader` "jump to month" Calendar button), with lucide-react `Bold` and `Strikethrough` icons.

```ts
interface NotesFormatToolbarProps {
  disabled: boolean;
  onToggleBold: () => void;
  onToggleStrikethrough: () => void;
}
```

### `components/monthly-daily/collections-carousel.tsx` (modified)

- Tracks the live selection with a `selection: { start: number; end: number }` state, updated via the textarea's `onSelect` handler (fires for both mouse and keyboard selection changes). `hasSelection = selection.end > selection.start` drives the toolbar's `disabled` prop.
- The existing `pendingCursorRef: number | null` (added for the Tab-key fix) generalizes to `pendingSelectionRef: { start: number; end: number } | null` — a range instead of a single point. The `useLayoutEffect` that restores it after a DOM commit is otherwise unchanged; it just sets both `selectionStart` and `selectionEnd` from the stored range. The Tab handler updates to store `{ start: selectionStart + 1, end: selectionStart + 1 }` (a zero-width range at the same position as before).
- `handleToggleBold()` / `handleToggleStrikethrough()`: read `selectionStart`/`selectionEnd` directly off the textarea DOM node (via the existing `textareaRef`, not from React state, to avoid acting on a stale selection), call `toggleMarker(value, start, end, marker)`, commit the returned text via the existing `onChangeNotes(month, text)`, and stash the returned range into `pendingSelectionRef`.
- Renders `<NotesFormatToolbar>` between the `<div className="label-sm mb-2">{formatMonthLabel(month)}</div>` line and the `<textarea>`.

## Data flow / persistence

Unchanged from the existing Collections design: `useCollectionNotes` still owns a `Record<string, string>` (month-key → plain text, now sometimes containing literal `**`/`~~`), saved wholesale to `localStorage["bujo:collections"]` on every change. No schema migration; existing notes are untouched and remain valid.

## Interaction summary

1. Select text in the notes textarea → toolbar buttons enable.
2. Click Bold → selection wraps in `**...**` (or unwraps, if already wrapped); the same underlying text stays selected afterward, so it can be toggled again or typed over immediately.
3. Click Strikethrough → same behavior with `~~...~~`.
4. Deselect (collapse the cursor) → toolbar buttons disable again.
5. The Tab-key-inserts-a-tab and wheel-scroll-passthrough behaviors already shipped for this textarea are unaffected.

## Out of scope

- Actual rendered bold/strikethrough while editing (would require a contenteditable rich-text surface — explicitly declined during design in favor of staying with a plain `<textarea>` and Markdown-style markers).
- A separate "preview" or "reading" view that renders the markers as real formatting.
- Keyboard shortcuts for toggling formatting.
- An active/pressed toolbar state indicating "the current selection is already bold" — buttons only reflect enabled/disabled based on selection presence, not formatting state.

## Testing

- `lib/text-markers.test.ts` (new, vitest): pure-function coverage for `toggleMarker` — wrap when unwrapped, unwrap when markers sit outside the selection, unwrap when the selection's own edges are the markers, both `BOLD_MARKER` and `STRIKETHROUGH_MARKER`, selection at the very start/end of the string.
- Manual Playwright verification (`yarn dev`), consistent with how this page's interactive behavior has been verified all session: toolbar buttons disabled with no selection and enabled with one, clicking Bold/Strikethrough wraps and un-wraps correctly, selection is preserved/restored after each toggle, and the existing Tab-key and wheel-scroll behaviors still work after `pendingCursorRef` generalizes to `pendingSelectionRef`.

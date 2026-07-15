"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { formatMonthLabel } from "@/lib/date";
import { BOLD_MARKER, STRIKETHROUGH_MARKER, toggleMarker } from "@/lib/text-markers";
import { MonthCarouselShell } from "@/components/monthly-daily/month-carousel-shell";
import { MonthJumpButton } from "@/components/monthly-daily/month-jump-button";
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
  // Deliberately has no dependency array: it must re-check pendingSelectionRef
  // after every render, since the ref is populated outside React's render
  // cycle (in event handlers) and cleared back to null here — that null-out
  // is what actually prevents the infinite-update loop exhaustive-deps warns
  // about, not a dependency list.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    if (pendingSelectionRef.current !== null && textareaRef.current) {
      // Toolbar buttons steal focus from the textarea on click (default
      // button behavior), and a still-blurred textarea doesn't durably keep
      // a selection set on it — Chromium silently collapses it back to
      // (0, 0) shortly afterward. Refocusing the textarea first keeps the
      // restored selection intact. (The Tab-key path already keeps focus on
      // the textarea via preventDefault, so this focus() call is a no-op
      // there.)
      const { start, end } = pendingSelectionRef.current;
      textareaRef.current.focus();
      textareaRef.current.selectionStart = start;
      textareaRef.current.selectionEnd = end;
      setSelection({ start, end });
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
          <div className="mb-2 flex items-center gap-2">
            <span className="label-sm">{formatMonthLabel(month)}</span>
            <MonthJumpButton currentMonth={currentMonth} onSelectMonth={onChangeMonth} />
          </div>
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

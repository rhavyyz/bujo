"use client";

import { useLayoutEffect, useRef } from "react";
import { formatMonthLabel } from "@/lib/date";
import { MonthCarouselShell } from "@/components/monthly-daily/month-carousel-shell";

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
  const pendingCursorRef = useRef<number | null>(null);

  // Restore the cursor right after a Tab-triggered edit commits. This runs in
  // useLayoutEffect (synchronously, right after the DOM updates) rather than
  // requestAnimationFrame — a rAF callback fires on the next paint, which is
  // late enough that fast subsequent keystrokes can land before it runs,
  // landing at the wrong position and garbling the typed text.
  useLayoutEffect(() => {
    if (pendingCursorRef.current !== null && textareaRef.current) {
      textareaRef.current.selectionStart = pendingCursorRef.current;
      textareaRef.current.selectionEnd = pendingCursorRef.current;
      pendingCursorRef.current = null;
    }
  });

  // Tab normally moves focus to the next element instead of typing — intercept
  // it and insert a literal tab character at the cursor, like a text editor.
  function handleTextareaKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>, month: Date) {
    if (event.key !== "Tab") return;
    event.preventDefault();
    const el = event.currentTarget;
    const { selectionStart, selectionEnd, value } = el;
    const nextValue = `${value.slice(0, selectionStart)}\t${value.slice(selectionEnd)}`;
    pendingCursorRef.current = selectionStart + 1;
    onChangeNotes(month, nextValue);
  }

  return (
    <MonthCarouselShell currentMonth={currentMonth} onChangeMonth={onChangeMonth}>
      {(month) => (
        <>
          <div className="label-sm mb-2">{formatMonthLabel(month)}</div>
          <textarea
            ref={textareaRef}
            value={getNotesForMonth(month)}
            onChange={(event) => onChangeNotes(month, event.target.value)}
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

"use client";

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
  return (
    <MonthCarouselShell currentMonth={currentMonth} onChangeMonth={onChangeMonth}>
      {(month) => (
        <>
          <div className="label-sm mb-2">{formatMonthLabel(month)}</div>
          <textarea
            value={getNotesForMonth(month)}
            onChange={(event) => onChangeNotes(month, event.target.value)}
            onWheel={handleTextareaWheel}
            placeholder="Free notes for this month..."
            className="w-full flex-1 resize-none border-none bg-transparent outline-none placeholder:text-text-tertiary"
          />
        </>
      )}
    </MonthCarouselShell>
  );
}

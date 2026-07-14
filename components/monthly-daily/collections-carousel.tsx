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

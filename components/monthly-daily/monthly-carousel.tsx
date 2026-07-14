"use client";

import { formatMonthLabel, getMonthDays, isSameDay, toISODate } from "@/lib/date";
import type { Entry } from "@/lib/entries";
import { MonthDayRow } from "@/components/monthly-daily/month-day-row";
import { MonthCarouselShell } from "@/components/monthly-daily/month-carousel-shell";

interface MonthlyCarouselProps {
  selectedDay: Date;
  onSelectDay: (date: Date) => void;
  getEntriesForDate: (date: Date) => Entry[];
  currentMonth: Date;
  onChangeMonth: (date: Date) => void;
}

export function MonthlyCarousel({
  selectedDay,
  onSelectDay,
  getEntriesForDate,
  currentMonth,
  onChangeMonth,
}: MonthlyCarouselProps) {
  return (
    <MonthCarouselShell currentMonth={currentMonth} onChangeMonth={onChangeMonth}>
      {(month) => {
        const days = getMonthDays(month.getFullYear(), month.getMonth());
        return (
          <>
            <div className="label-sm mb-2">{formatMonthLabel(month)}</div>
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
          </>
        );
      }}
    </MonthCarouselShell>
  );
}

"use client";

import { formatMonthLabel, getMonthDays, isSameDay, toISODate } from "@/lib/date";
import type { Entry } from "@/lib/entries";
import { MonthDayRow } from "@/components/monthly-daily/month-day-row";
import { MonthCarouselShell } from "@/components/monthly-daily/month-carousel-shell";
import { MonthJumpButton } from "@/components/monthly-daily/month-jump-button";

interface MonthlyCarouselProps {
  selectedDay: Date;
  onSelectDay: (date: Date) => void;
  getEntriesForDate: (date: Date) => Entry[];
  currentMonth: Date;
  onChangeMonth: (date: Date) => void;
  scrollToDayToken?: number;
}

export function MonthlyCarousel({
  selectedDay,
  onSelectDay,
  getEntriesForDate,
  currentMonth,
  onChangeMonth,
  scrollToDayToken,
}: MonthlyCarouselProps) {
  const scrollRequest = scrollToDayToken
    ? { token: scrollToDayToken, selector: `[data-day="${toISODate(selectedDay)}"]` }
    : undefined;

  return (
    <MonthCarouselShell currentMonth={currentMonth} onChangeMonth={onChangeMonth} scrollRequest={scrollRequest}>
      {(month) => {
        const days = getMonthDays(month.getFullYear(), month.getMonth());
        const today = new Date();
        return (
          <>
            <div className="mb-2 flex items-center gap-2">
              <span className="label-sm">{formatMonthLabel(month)}</span>
              <MonthJumpButton currentMonth={currentMonth} onSelectMonth={onChangeMonth} />
            </div>
            <div className="flex flex-col">
              {days.map((day) => (
                <MonthDayRow
                  key={toISODate(day)}
                  date={day}
                  entries={getEntriesForDate(day)}
                  active={isSameDay(day, selectedDay)}
                  isToday={isSameDay(day, today)}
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

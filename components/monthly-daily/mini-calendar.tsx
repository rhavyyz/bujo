"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { addMonths, formatMonthLabel, getCalendarWeeks, isSameDay } from "@/lib/date";
import { Button } from "@/components/ui/button";

interface MiniCalendarProps {
  initialMonth: Date;
  onSelectDate: (date: Date) => void;
}

const WEEKDAY_HEADERS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

export function MiniCalendar({ initialMonth, onSelectDate }: MiniCalendarProps) {
  const [displayMonth, setDisplayMonth] = useState(() => startOfMonth(initialMonth));
  const weeks = getCalendarWeeks(displayMonth.getFullYear(), displayMonth.getMonth());
  const today = new Date();

  return (
    <div className="w-56 text-[12px]">
      <div className="mb-2 flex items-center justify-between">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={() => setDisplayMonth((month) => addMonths(month, -1))}
        >
          ‹
        </Button>
        <span className="label-sm">{formatMonthLabel(displayMonth)}</span>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={() => setDisplayMonth((month) => addMonths(month, 1))}
        >
          ›
        </Button>
      </div>
      <div className="grid grid-cols-7 gap-y-1 text-center text-text-tertiary">
        {WEEKDAY_HEADERS.map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-y-1 text-center">
        {weeks.flat().map((day, index) =>
          day ? (
            <button
              key={day.getTime()}
              type="button"
              onClick={() => onSelectDate(day)}
              className={cn(
                "rounded-md py-1",
                isSameDay(day, today) ? "bg-white font-bold text-background" : "hover:bg-accent"
              )}
            >
              {day.getDate()}
            </button>
          ) : (
            <span key={`blank-${index}`} />
          )
        )}
      </div>
    </div>
  );
}

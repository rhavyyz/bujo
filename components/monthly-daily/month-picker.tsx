"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface MonthPickerProps {
  currentMonth: Date;
  onSelectMonth: (date: Date) => void;
}

const MONTH_LABELS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

export function MonthPicker({ currentMonth, onSelectMonth }: MonthPickerProps) {
  const [displayYear, setDisplayYear] = useState(() => currentMonth.getFullYear());
  const today = new Date();

  return (
    <div className="w-56 text-[12px]">
      <div className="mb-2 flex items-center justify-between">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={() => setDisplayYear((year) => year - 1)}
        >
          ‹
        </Button>
        <span className="label-sm">{displayYear}</span>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={() => setDisplayYear((year) => year + 1)}
        >
          ›
        </Button>
      </div>
      <div className="grid grid-cols-3 gap-1 text-center">
        {MONTH_LABELS.map((label, index) => {
          const isCurrent = displayYear === today.getFullYear() && index === today.getMonth();
          return (
            <button
              key={label}
              type="button"
              onClick={() => onSelectMonth(new Date(displayYear, index, 1))}
              className={cn(
                "rounded-md py-1.5",
                isCurrent ? "bg-white font-bold text-background" : "hover:bg-accent"
              )}
            >
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

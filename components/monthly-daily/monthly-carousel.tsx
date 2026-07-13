"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  addMonths,
  formatMonthLabel,
  getMonthDays,
  isSameDay,
  toISODate,
} from "@/lib/date";
import type { Entry } from "@/lib/entries";
import { MonthDayRow } from "@/components/monthly-daily/month-day-row";
import { PeekLabel } from "@/components/monthly-daily/peek-label";

interface MonthlyCarouselProps {
  selectedDay: Date;
  onSelectDay: (date: Date) => void;
  getEntriesForDate: (date: Date) => Entry[];
}

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

const slideVariants = {
  enter: (direction: number) => ({ y: direction >= 0 ? 24 : -24, opacity: 0 }),
  center: { y: 0, opacity: 1 },
  exit: (direction: number) => ({ y: direction >= 0 ? -24 : 24, opacity: 0 }),
};

export function MonthlyCarousel({ selectedDay, onSelectDay, getEntriesForDate }: MonthlyCarouselProps) {
  const [currentMonth, setCurrentMonth] = useState(() => startOfMonth(new Date()));
  const contentRef = useRef<HTMLDivElement>(null);
  const lockedRef = useRef(false);
  const [direction, setDirection] = useState(0);

  const previousMonth = addMonths(currentMonth, -1);
  const nextMonth = addMonths(currentMonth, 1);
  const days = getMonthDays(currentMonth.getFullYear(), currentMonth.getMonth());

  // Land at the far edge of the new month so scrolling feels continuous:
  // arriving from the next month (scrolled down into it) starts at its top,
  // arriving from the previous month (scrolled up into it) starts at its bottom.
  useLayoutEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    if (direction < 0) {
      el.scrollTop = el.scrollHeight - el.clientHeight;
    } else if (direction > 0) {
      el.scrollTop = 0;
    }
  }, [currentMonth, direction]);

  function goTo(delta: -1 | 1) {
    if (lockedRef.current) return;
    lockedRef.current = true;
    setDirection(delta);
    setCurrentMonth((month) => addMonths(month, delta));
    window.setTimeout(() => {
      lockedRef.current = false;
    }, 400);
  }

  function handleWheel(event: React.WheelEvent<HTMLDivElement>) {
    const el = contentRef.current;
    if (!el || lockedRef.current) return;

    const atTop = el.scrollTop <= 0;
    const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 1;

    if (event.deltaY < 0 && atTop) {
      event.preventDefault();
      goTo(-1);
    } else if (event.deltaY > 0 && atBottom) {
      event.preventDefault();
      goTo(1);
    }
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden border-r border-border">
      <PeekLabel
        position="top"
        label={`↑ ${formatMonthLabel(previousMonth)}`}
        onClick={() => goTo(-1)}
      />
      <div ref={contentRef} onWheel={handleWheel} className="flex-1 overflow-y-auto px-4 py-3">
        <AnimatePresence initial={false} custom={direction} mode="popLayout">
          <motion.div
            key={toISODate(currentMonth)}
            custom={direction}
            variants={slideVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.2 }}
          >
            <div className="label-sm mb-2">{formatMonthLabel(currentMonth)}</div>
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
          </motion.div>
        </AnimatePresence>
      </div>
      <PeekLabel
        position="bottom"
        label={`↓ ${formatMonthLabel(nextMonth)}`}
        onClick={() => goTo(1)}
      />
    </div>
  );
}

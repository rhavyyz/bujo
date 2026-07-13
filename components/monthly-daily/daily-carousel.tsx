"use client";

import { useRef } from "react";
import { AnimatePresence, motion } from "motion/react";
import { addDays, formatDayLabel, isSameDay, toISODate } from "@/lib/date";
import { getEntriesForDate } from "@/lib/entries";
import { EntryList } from "@/components/entry-list";
import { PeekLabel } from "@/components/monthly-daily/peek-label";

interface DailyCarouselProps {
  currentDay: Date;
  onChangeDay: (date: Date) => void;
}

const slideVariants = {
  enter: (direction: number) => ({ y: direction >= 0 ? 24 : -24, opacity: 0 }),
  center: { y: 0, opacity: 1 },
  exit: (direction: number) => ({ y: direction >= 0 ? -24 : 24, opacity: 0 }),
};

export function DailyCarousel({ currentDay, onChangeDay }: DailyCarouselProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const lockedRef = useRef(false);
  const directionRef = useRef(0);

  const previousDay = addDays(currentDay, -1);
  const nextDay = addDays(currentDay, 1);
  const entries = getEntriesForDate(currentDay);
  const today = new Date();

  function goTo(delta: -1 | 1) {
    if (lockedRef.current) return;
    lockedRef.current = true;
    directionRef.current = delta;
    onChangeDay(addDays(currentDay, delta));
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
    <div className="flex flex-1 flex-col overflow-hidden">
      <PeekLabel
        position="top"
        label={`↑ ${formatDayLabel(previousDay)}`}
        onClick={() => goTo(-1)}
      />
      <div ref={contentRef} onWheel={handleWheel} className="flex-1 overflow-y-auto px-6 py-4">
        <AnimatePresence initial={false} custom={directionRef.current} mode="popLayout">
          <motion.div
            key={toISODate(currentDay)}
            custom={directionRef.current}
            variants={slideVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.2 }}
          >
            <div className="label-sm mb-2">
              {formatDayLabel(currentDay)}
              {isSameDay(currentDay, today) ? " · Today" : ""}
            </div>
            {entries.length > 0 ? (
              <EntryList entries={entries} />
            ) : (
              <p className="text-text-tertiary">no entries</p>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
      <PeekLabel
        position="bottom"
        label={`↓ ${formatDayLabel(nextDay)}`}
        onClick={() => goTo(1)}
      />
    </div>
  );
}

"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { addDays, formatDayLabel, isSameDay, toISODate } from "@/lib/date";
import type { Entry, NewEntryInput } from "@/lib/entries";
import { EntryList } from "@/components/entry-list";
import { AddEntryRow } from "@/components/monthly-daily/add-entry-row";
import { PeekLabel } from "@/components/monthly-daily/peek-label";

interface DailyCarouselProps {
  currentDay: Date;
  onChangeDay: (date: Date) => void;
  onJumpToCurrentDay: () => void;
  onJumpToEntry: (date: Date) => void;
  getEntriesForDate: (date: Date) => Entry[];
  onAddEntry: (date: Date, input: NewEntryInput) => void;
  onUpdateText: (date: Date, id: string, text: string) => void;
  onUpdateTime: (date: Date, id: string, time: string | undefined) => void;
  onToggleDone: (date: Date, id: string) => void;
  onMigrate: (date: Date, id: string, toDate: Date) => void;
  onDelete: (date: Date, id: string) => void;
}

const slideVariants = {
  enter: (direction: number) => ({ y: direction >= 0 ? 24 : -24, opacity: 0 }),
  center: { y: 0, opacity: 1 },
  exit: (direction: number) => ({ y: direction >= 0 ? -24 : 24, opacity: 0 }),
};

export function DailyCarousel({
  currentDay,
  onChangeDay,
  onJumpToCurrentDay,
  onJumpToEntry,
  getEntriesForDate,
  onAddEntry,
  onUpdateText,
  onUpdateTime,
  onToggleDone,
  onMigrate,
  onDelete,
}: DailyCarouselProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const lockedRef = useRef(false);
  const [direction, setDirection] = useState(0);

  const previousDay = addDays(currentDay, -1);
  const nextDay = addDays(currentDay, 1);
  const entries = getEntriesForDate(currentDay);
  const today = new Date();

  // Land at the far edge of the new day so scrolling feels continuous:
  // arriving from the next day (scrolled down into it) starts at its top,
  // arriving from the previous day (scrolled up into it) starts at its bottom.
  useLayoutEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    if (direction < 0) {
      el.scrollTop = el.scrollHeight - el.clientHeight;
    } else {
      el.scrollTop = 0;
    }
  }, [currentDay, direction]);

  function goTo(delta: -1 | 1) {
    if (lockedRef.current) return;
    lockedRef.current = true;
    setDirection(delta);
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
        <AnimatePresence initial={false} custom={direction} mode="popLayout">
          <motion.div
            key={toISODate(currentDay)}
            custom={direction}
            variants={slideVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.5 }}
          >
            <button
              type="button"
              onClick={onJumpToCurrentDay}
              className="label-sm mb-2 block hover:text-foreground"
            >
              {formatDayLabel(currentDay)}
              {isSameDay(currentDay, today) && (
                <>
                  {" · "}
                  <span className="text-foreground">Today</span>
                </>
              )}
            </button>
            {entries.length > 0 ? (
              <EntryList
                date={currentDay}
                entries={entries}
                onToggleDone={(id) => onToggleDone(currentDay, id)}
                onUpdateText={(id, text) => onUpdateText(currentDay, id, text)}
                onUpdateTime={(id, time) => onUpdateTime(currentDay, id, time)}
                onMigrate={(id, toDate) => onMigrate(currentDay, id, toDate)}
                onDelete={(id) => onDelete(currentDay, id)}
                onJumpToEntry={onJumpToEntry}
              />
            ) : (
              <p className="text-text-tertiary">no entries</p>
            )}
            <AddEntryRow onAdd={(input) => onAddEntry(currentDay, input)} />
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

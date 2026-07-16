"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ContentHeader } from "@/components/content-header";
import { MonthlyCarousel } from "@/components/monthly-daily/monthly-carousel";
import { CollectionsCarousel } from "@/components/monthly-daily/collections-carousel";
import { DailyCarousel } from "@/components/monthly-daily/daily-carousel";
import { useEntries } from "@/hooks/use-entries";
import { useCollectionNotes } from "@/hooks/use-collection-notes";
import { MemorySyncButton } from "@/components/memory-sync-button";
import { useMemorySync } from "@/hooks/use-memory-sync";

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

type MonthView = "monthly" | "future" | "collections";

// "future" is intentionally left out of the cycle below — the Future view
// currently duplicates Monthly with no distinct content, so it's hidden from
// navigation (and its title) without deleting the view/render branch itself.
const VIEW_ORDER: MonthView[] = ["monthly", "collections"];
const VIEW_TITLES: Record<MonthView, string> = {
  monthly: "Monthly",
  future: "Future",
  collections: "Collections",
};

const paneSlideVariants = {
  enter: (direction: number) => ({ x: direction >= 0 ? 24 : -24, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (direction: number) => ({ x: direction >= 0 ? -24 : 24, opacity: 0 }),
};

const titleSlideVariants = {
  enter: (direction: number) => ({ x: direction >= 0 ? 12 : -12, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (direction: number) => ({ x: direction >= 0 ? -12 : 12, opacity: 0 }),
};

export default function MonthlyDailyLogPage() {
  const [currentDay, setCurrentDay] = useState(() => new Date());
  const [currentMonth, setCurrentMonth] = useState(() => startOfMonth(new Date()));
  const [view, setView] = useState<MonthView>("monthly");
  const [viewDirection, setViewDirection] = useState(0);
  const [scrollToDayToken, setScrollToDayToken] = useState(0);
  const entries = useEntries();
  const collectionNotes = useCollectionNotes();
  const memorySync = useMemorySync({
    entriesData: entries.data,
    collectionsData: collectionNotes.data,
    replaceEntries: entries.replaceAll,
    replaceCollections: collectionNotes.replaceAll,
  });

  function jumpToCurrentDay() {
    setCurrentMonth(startOfMonth(currentDay));
    setScrollToDayToken((token) => token + 1);
  }

  function jumpToDate(date: Date) {
    setCurrentDay(date);
    setCurrentMonth(startOfMonth(date));
    setScrollToDayToken((token) => token + 1);
  }

  function cycleView(direction: 1 | -1) {
    setViewDirection(direction);
    setView((current) => {
      const index = VIEW_ORDER.indexOf(current);
      const nextIndex = (index + direction + VIEW_ORDER.length) % VIEW_ORDER.length;
      return VIEW_ORDER[nextIndex];
    });
  }

  function returnToMonthly() {
    setViewDirection(-1);
    setView("monthly");
  }

  return (
    <main className="relative flex flex-1 flex-col">
      <ContentHeader
        title={
          <span className="inline-flex overflow-hidden">
            <AnimatePresence initial={false} custom={viewDirection} mode="popLayout">
              <motion.span
                key={view}
                custom={viewDirection}
                variants={titleSlideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.5 }}
                className="inline-block"
              >
                {VIEW_TITLES[view]}
              </motion.span>
            </AnimatePresence>
            /Daily Log
          </span>
        }
        actions={
          <div className="flex items-center gap-2">
            <MemorySyncButton mode="load" label="Load Memory" onConfirm={memorySync.loadMemory} />
            <MemorySyncButton mode="save" label="Save Memory" onConfirm={memorySync.saveMemory} />
          </div>
        }
      />
      <div className="flex flex-1 overflow-hidden">
        <div className="flex flex-1 flex-col overflow-hidden">
          <AnimatePresence initial={false} custom={viewDirection} mode="popLayout">
            {view === "monthly" && (
              <motion.div
                key="monthly"
                custom={viewDirection}
                variants={paneSlideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.5 }}
                className="flex flex-1 flex-col overflow-hidden"
              >
                <MonthlyCarousel
                  selectedDay={currentDay}
                  onSelectDay={setCurrentDay}
                  getEntriesForDate={entries.getEntriesForDate}
                  currentMonth={currentMonth}
                  onChangeMonth={setCurrentMonth}
                  scrollToDayToken={scrollToDayToken}
                />
              </motion.div>
            )}
            {view === "future" && (
              <motion.div
                key="future"
                custom={viewDirection}
                variants={paneSlideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.5 }}
                className="flex flex-1 flex-col overflow-hidden"
              >
                <MonthlyCarousel
                  selectedDay={currentDay}
                  onSelectDay={(day) => {
                    setCurrentDay(day);
                    returnToMonthly();
                  }}
                  getEntriesForDate={entries.getEntriesForDate}
                  currentMonth={currentMonth}
                  onChangeMonth={setCurrentMonth}
                  scrollToDayToken={scrollToDayToken}
                />
              </motion.div>
            )}
            {view === "collections" && (
              <motion.div
                key="collections"
                custom={viewDirection}
                variants={paneSlideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.5 }}
                className="flex flex-1 flex-col overflow-hidden"
              >
                <CollectionsCarousel
                  currentMonth={currentMonth}
                  onChangeMonth={setCurrentMonth}
                  getNotesForMonth={collectionNotes.getNotesForMonth}
                  onChangeNotes={collectionNotes.setNotesForMonth}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <DailyCarousel
          currentDay={currentDay}
          onChangeDay={setCurrentDay}
          onJumpToCurrentDay={jumpToCurrentDay}
          onJumpToEntry={jumpToDate}
          getEntriesForDate={entries.getEntriesForDate}
          onAddEntry={entries.addEntry}
          onUpdateText={entries.updateEntryText}
          onUpdateTime={entries.updateEntryTime}
          onToggleDone={entries.toggleDone}
          onMigrate={entries.migrateEntry}
          onDelete={entries.deleteEntry}
        />
      </div>
      <button
        type="button"
        onClick={() => cycleView(-1)}
        aria-label="Show previous view"
        className="absolute top-[calc(50%+1.5rem)] left-0 z-10 flex size-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-background text-foreground shadow-sm hover:bg-accent"
      >
        ‹
      </button>
      <button
        type="button"
        onClick={() => cycleView(1)}
        aria-label="Show next view"
        className="absolute top-[calc(50%+1.5rem)] left-1/2 z-10 flex size-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-background text-foreground shadow-sm hover:bg-accent"
      >
        ›
      </button>
    </main>
  );
}

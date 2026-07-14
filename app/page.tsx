"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Calendar } from "lucide-react";
import { addMonths } from "@/lib/date";
import { ContentHeader } from "@/components/content-header";
import { MonthlyCarousel } from "@/components/monthly-daily/monthly-carousel";
import { DailyCarousel } from "@/components/monthly-daily/daily-carousel";
import { MonthPicker } from "@/components/monthly-daily/month-picker";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { useEntries } from "@/hooks/use-entries";

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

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
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);
  const [showFutureLog, setShowFutureLog] = useState(false);
  const [futureLogDirection, setFutureLogDirection] = useState(0);
  const [futureLogMonth, setFutureLogMonth] = useState(() => addMonths(startOfMonth(new Date()), 1));
  const entries = useEntries();

  function cycleFutureLog(direction: 1 | -1) {
    setFutureLogDirection(direction);
    setShowFutureLog((value) => !value);
  }

  function closeFutureLog() {
    setFutureLogDirection(-1);
    setShowFutureLog(false);
  }

  return (
    <main className="relative flex flex-1 flex-col">
      <ContentHeader
        title={
          <span className="inline-flex overflow-hidden">
            <AnimatePresence initial={false} custom={futureLogDirection} mode="popLayout">
              <motion.span
                key={showFutureLog ? "future" : "monthly"}
                custom={futureLogDirection}
                variants={titleSlideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.2 }}
                className="inline-block"
              >
                {showFutureLog ? "Future" : "Monthly"}
              </motion.span>
            </AnimatePresence>
            /Daily Log
          </span>
        }
        actions={
          <Popover open={monthPickerOpen} onOpenChange={setMonthPickerOpen}>
            <PopoverTrigger asChild>
              <Button type="button" variant="ghost" size="icon-sm" aria-label="Jump to month">
                <Calendar className="size-4" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end">
              <MonthPicker
                currentMonth={currentMonth}
                onSelectMonth={(date) => {
                  setCurrentMonth(date);
                  setMonthPickerOpen(false);
                }}
              />
            </PopoverContent>
          </Popover>
        }
      />
      <div className="flex flex-1 overflow-hidden">
        <div className="flex flex-1 flex-col overflow-hidden">
            <AnimatePresence initial={false} custom={futureLogDirection} mode="popLayout">
              {showFutureLog ? (
                <motion.div
                  key="future-log"
                  custom={futureLogDirection}
                  variants={paneSlideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.2 }}
                  className="flex flex-1 flex-col overflow-hidden"
                >
                  <MonthlyCarousel
                    selectedDay={currentDay}
                    onSelectDay={(day) => {
                      setCurrentDay(day);
                      closeFutureLog();
                    }}
                    getEntriesForDate={entries.getEntriesForDate}
                    currentMonth={futureLogMonth}
                    onChangeMonth={setFutureLogMonth}
                  />
                </motion.div>
              ) : (
                <motion.div
                  key="monthly-pane"
                  custom={futureLogDirection}
                  variants={paneSlideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.2 }}
                  className="flex flex-1 flex-col overflow-hidden"
                >
                  <MonthlyCarousel
                    selectedDay={currentDay}
                    onSelectDay={setCurrentDay}
                    getEntriesForDate={entries.getEntriesForDate}
                    currentMonth={currentMonth}
                    onChangeMonth={setCurrentMonth}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <DailyCarousel
            currentDay={currentDay}
            onChangeDay={setCurrentDay}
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
        onClick={() => cycleFutureLog(-1)}
        aria-label="Show previous view"
        className="absolute top-[calc(50%+1.5rem)] left-0 z-10 flex size-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-background text-foreground shadow-sm hover:bg-accent"
      >
        ‹
      </button>
      <button
        type="button"
        onClick={() => cycleFutureLog(1)}
        aria-label="Show next view"
        className="absolute top-[calc(50%+1.5rem)] left-1/2 z-10 flex size-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-background text-foreground shadow-sm hover:bg-accent"
      >
        ›
      </button>
    </main>
  );
}

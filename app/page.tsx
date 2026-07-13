"use client";

import { useState } from "react";
import { Calendar } from "lucide-react";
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

export default function MonthlyDailyLogPage() {
  const [currentDay, setCurrentDay] = useState(() => new Date());
  const [currentMonth, setCurrentMonth] = useState(() => startOfMonth(new Date()));
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);
  const entries = useEntries();

  return (
    <main className="flex flex-1 flex-col overflow-hidden">
      <ContentHeader
        title="Monthly/Daily Log"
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
        <MonthlyCarousel
          selectedDay={currentDay}
          onSelectDay={setCurrentDay}
          getEntriesForDate={entries.getEntriesForDate}
          currentMonth={currentMonth}
          onChangeMonth={setCurrentMonth}
        />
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
    </main>
  );
}

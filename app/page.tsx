"use client";

import { useState } from "react";
import { ContentHeader } from "@/components/content-header";
import { MonthlyCarousel } from "@/components/monthly-daily/monthly-carousel";
import { DailyCarousel } from "@/components/monthly-daily/daily-carousel";
import { useEntries } from "@/hooks/use-entries";

export default function MonthlyDailyLogPage() {
  const [currentDay, setCurrentDay] = useState(() => new Date());
  const entries = useEntries();

  return (
    <main className="flex flex-1 flex-col overflow-hidden">
      <ContentHeader title="Monthly/Daily Log" />
      <div className="flex flex-1 overflow-hidden">
        <MonthlyCarousel
          selectedDay={currentDay}
          onSelectDay={setCurrentDay}
          getEntriesForDate={entries.getEntriesForDate}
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

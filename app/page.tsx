"use client";

import { useState } from "react";
import { ContentHeader } from "@/components/content-header";
import { MonthlyCarousel } from "@/components/monthly-daily/monthly-carousel";
import { DailyCarousel } from "@/components/monthly-daily/daily-carousel";

export default function MonthlyDailyLogPage() {
  const [currentDay, setCurrentDay] = useState(() => new Date());

  return (
    <main className="flex flex-1 flex-col overflow-hidden">
      <ContentHeader title="Monthly/Daily Log" />
      <div className="flex flex-1 overflow-hidden">
        <MonthlyCarousel selectedDay={currentDay} onSelectDay={setCurrentDay} />
        <DailyCarousel currentDay={currentDay} onChangeDay={setCurrentDay} />
      </div>
    </main>
  );
}

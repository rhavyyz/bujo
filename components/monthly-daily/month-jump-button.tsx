"use client";

import { useState } from "react";
import { Calendar } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { MonthPicker } from "@/components/monthly-daily/month-picker";

interface MonthJumpButtonProps {
  currentMonth: Date;
  onSelectMonth: (date: Date) => void;
}

export function MonthJumpButton({ currentMonth, onSelectMonth }: MonthJumpButtonProps) {
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" aria-label="Jump to month">
          <Calendar className="size-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start">
        <MonthPicker
          currentMonth={currentMonth}
          onSelectMonth={(date) => {
            onSelectMonth(date);
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

"use client";

import { useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { MiniCalendar } from "@/components/monthly-daily/mini-calendar";
import type { Entry } from "@/lib/entries";

interface EntryRowActionsProps {
  date: Date;
  entry: Entry;
  onMigrate: (id: string, toDate: Date) => void;
  onDelete: (id: string) => void;
}

export function EntryRowActions({ date, entry, onMigrate, onDelete }: EntryRowActionsProps) {
  const [migrateOpen, setMigrateOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const canMigrate = entry.type === "task" && entry.status !== "migrated";

  return (
    <span className="absolute right-1 flex items-center gap-1 opacity-0 group-hover:opacity-100">
      {canMigrate && (
        <Popover open={migrateOpen} onOpenChange={setMigrateOpen}>
          <PopoverTrigger asChild>
            <Button type="button" variant="ghost" size="icon-xs" aria-label="Migrate entry">
              ↗
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end">
            <MiniCalendar
              initialMonth={date}
              onSelectDate={(toDate) => {
                onMigrate(entry.id, toDate);
                setMigrateOpen(false);
              }}
            />
          </PopoverContent>
        </Popover>
      )}
      <Popover open={deleteOpen} onOpenChange={setDeleteOpen}>
        <PopoverTrigger asChild>
          <Button type="button" variant="ghost" size="icon-xs" aria-label="Delete entry">
            ×
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-48">
          <p className="mb-2">Delete this entry?</p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setDeleteOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="font-bold"
              onClick={() => {
                onDelete(entry.id);
                setDeleteOpen(false);
              }}
            >
              Delete
            </Button>
          </div>
        </PopoverContent>
      </Popover>
    </span>
  );
}

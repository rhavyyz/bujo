import { addDays, toISODate } from "@/lib/date";

export type EntryType = "task" | "event" | "note";
export type EntryStatus = "open" | "done" | "migrated";

export interface Entry {
  id: string;
  type: EntryType;
  status?: EntryStatus;
  text: string;
}

export function buildPlaceholderEntries(today: Date = new Date()): Record<string, Entry[]> {
  const entries: Record<string, Entry[]> = {};

  entries[toISODate(addDays(today, -1))] = [
    { id: "1", type: "note", text: "Idea: weekly review page" },
  ];
  entries[toISODate(today)] = [
    { id: "2", type: "task", text: "Finish design spec" },
    { id: "3", type: "task", status: "done", text: "Buy notebook" },
  ];
  entries[toISODate(addDays(today, 1))] = [
    { id: "4", type: "event", text: "Dentist @ 3pm" },
  ];
  entries[toISODate(addDays(today, 3))] = [
    { id: "5", type: "task", status: "migrated", text: "Call accountant" },
  ];

  return entries;
}

export const entriesByDate: Record<string, Entry[]> = buildPlaceholderEntries();

export function getEntriesForDate(date: Date): Entry[] {
  return entriesByDate[toISODate(date)] ?? [];
}

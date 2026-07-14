import { toISODate } from "@/lib/date";

export type EntryType = "task" | "event" | "note";
export type EntryStatus = "open" | "done" | "migrated";

export interface Entry {
  id: string;
  type: EntryType;
  status?: EntryStatus;
  text: string;
  time?: string;
  jumpCount?: number;
  migratedToId?: string;
  migratedToDate?: string;
}

export type EntriesByDate = Record<string, Entry[]>;

export interface NewEntryInput {
  type: EntryType;
  text: string;
  time?: string;
}

export function getEntriesForDate(data: EntriesByDate, date: Date): Entry[] {
  return data[toISODate(date)] ?? [];
}

export function addEntry(data: EntriesByDate, date: Date, input: NewEntryInput): EntriesByDate {
  const key = toISODate(date);
  const entry: Entry = {
    id: crypto.randomUUID(),
    type: input.type,
    text: input.text,
    ...(input.time ? { time: input.time } : {}),
    ...(input.type === "task" ? { status: "open" as const } : {}),
  };
  const existing = data[key] ?? [];
  return { ...data, [key]: [...existing, entry] };
}

function updateEntryInDate(
  data: EntriesByDate,
  date: Date,
  id: string,
  update: (entry: Entry) => Entry
): EntriesByDate {
  const key = toISODate(date);
  const existing = data[key];
  if (!existing) return data;
  return {
    ...data,
    [key]: existing.map((entry) => (entry.id === id ? update(entry) : entry)),
  };
}

export function updateEntryText(
  data: EntriesByDate,
  date: Date,
  id: string,
  text: string
): EntriesByDate {
  return updateEntryInDate(data, date, id, (entry) => ({ ...entry, text }));
}

export function updateEntryTime(
  data: EntriesByDate,
  date: Date,
  id: string,
  time: string | undefined
): EntriesByDate {
  return updateEntryInDate(data, date, id, (entry) => {
    const next = { ...entry };
    if (time) {
      next.time = time;
    } else {
      delete next.time;
    }
    return next;
  });
}

export function toggleDone(data: EntriesByDate, date: Date, id: string): EntriesByDate {
  return updateEntryInDate(data, date, id, (entry) => {
    if (entry.type !== "task" || entry.status === "migrated") return entry;
    return { ...entry, status: entry.status === "done" ? "open" : "done" };
  });
}

export function migrateEntry(
  data: EntriesByDate,
  fromDate: Date,
  id: string,
  toDate: Date
): EntriesByDate {
  const fromKey = toISODate(fromDate);
  const source = data[fromKey];
  const original = source?.find((entry) => entry.id === id);
  if (!original || original.type !== "task" || original.status === "migrated") {
    return data;
  }

  const toKey = toISODate(toDate);
  const copy: Entry = {
    ...original,
    id: crypto.randomUUID(),
    status: "open",
    jumpCount: (original.jumpCount ?? 0) + 1,
  };

  const migratedOriginal: Entry = {
    ...original,
    status: "migrated",
    migratedToId: copy.id,
    migratedToDate: toKey,
  };
  const afterFrom: EntriesByDate = {
    ...data,
    [fromKey]: source.map((entry) => (entry.id === id ? migratedOriginal : entry)),
  };

  const existingTarget = afterFrom[toKey] ?? [];
  return { ...afterFrom, [toKey]: [...existingTarget, copy] };
}

export function deleteEntry(data: EntriesByDate, date: Date, id: string): EntriesByDate {
  const key = toISODate(date);
  const existing = data[key];
  if (!existing) return data;
  return { ...data, [key]: existing.filter((entry) => entry.id !== id) };
}

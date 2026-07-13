import type { EntriesByDate } from "@/lib/entries";

const STORAGE_KEY = "bujo:entries";

export function loadEntries(): EntriesByDate {
  if (typeof window === "undefined") return {};
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) return {};
  try {
    return JSON.parse(raw) as EntriesByDate;
  } catch {
    return {};
  }
}

export function saveEntries(data: EntriesByDate): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

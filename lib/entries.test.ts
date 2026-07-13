import { describe, expect, it } from "vitest";
import { addDays, toISODate } from "./date";
import { buildPlaceholderEntries, getEntriesForDate } from "./entries";

describe("buildPlaceholderEntries", () => {
  const fixedToday = new Date(2026, 6, 12);

  it("places an open task and a done task on today", () => {
    const entries = buildPlaceholderEntries(fixedToday);
    expect(entries[toISODate(fixedToday)]).toEqual([
      { id: "2", type: "task", text: "Finish design spec" },
      { id: "3", type: "task", status: "done", text: "Buy notebook" },
    ]);
  });

  it("places a note the day before today", () => {
    const entries = buildPlaceholderEntries(fixedToday);
    expect(entries[toISODate(addDays(fixedToday, -1))]).toEqual([
      { id: "1", type: "note", text: "Idea: weekly review page" },
    ]);
  });

  it("places an event the day after today", () => {
    const entries = buildPlaceholderEntries(fixedToday);
    expect(entries[toISODate(addDays(fixedToday, 1))]).toEqual([
      { id: "4", type: "event", text: "Dentist @ 3pm" },
    ]);
  });

  it("places a migrated task three days after today", () => {
    const entries = buildPlaceholderEntries(fixedToday);
    expect(entries[toISODate(addDays(fixedToday, 3))]).toEqual([
      { id: "5", type: "task", status: "migrated", text: "Call accountant" },
    ]);
  });

  it("has no entry for a day far outside the placeholder range", () => {
    const entries = buildPlaceholderEntries(fixedToday);
    expect(entries[toISODate(addDays(fixedToday, 8))]).toBeUndefined();
  });
});

describe("getEntriesForDate", () => {
  it("returns an empty array for a date with no placeholder entries", () => {
    const farDate = addDays(new Date(), 100);
    expect(getEntriesForDate(farDate)).toEqual([]);
  });
});

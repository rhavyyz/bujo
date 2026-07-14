import { describe, expect, it } from "vitest";
import {
  addEntry,
  deleteEntry,
  getEntriesForDate,
  migrateEntry,
  toggleDone,
  updateEntryText,
  updateEntryTime,
  type EntriesByDate,
} from "./entries";

const day = new Date(2026, 6, 12);
const otherDay = new Date(2026, 6, 13);

describe("getEntriesForDate", () => {
  it("returns an empty array when there is no data for the date", () => {
    expect(getEntriesForDate({}, day)).toEqual([]);
  });

  it("returns the entries stored under the date's ISO key", () => {
    const data: EntriesByDate = { "2026-07-12": [{ id: "1", type: "note", text: "hi" }] };
    expect(getEntriesForDate(data, day)).toEqual([{ id: "1", type: "note", text: "hi" }]);
  });
});

describe("addEntry", () => {
  it("appends a new task with status 'open' and a generated id", () => {
    const result = addEntry({}, day, { type: "task", text: "Buy milk" });
    const entries = getEntriesForDate(result, day);
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ type: "task", status: "open", text: "Buy milk" });
    expect(entries[0].id).toBeTruthy();
  });

  it("does not set a status on events or notes", () => {
    const result = addEntry({}, day, { type: "note", text: "Idea" });
    expect(getEntriesForDate(result, day)[0].status).toBeUndefined();
  });

  it("includes an optional time when provided", () => {
    const result = addEntry({}, day, { type: "event", text: "Dentist", time: "15:00" });
    expect(getEntriesForDate(result, day)[0].time).toBe("15:00");
  });

  it("appends to existing entries on the same date without touching other dates", () => {
    const withFirst = addEntry({}, day, { type: "note", text: "First" });
    const withSecond = addEntry(withFirst, day, { type: "note", text: "Second" });
    expect(getEntriesForDate(withSecond, day)).toHaveLength(2);
  });
});

describe("updateEntryText", () => {
  it("replaces the text of the matching entry", () => {
    const data = addEntry({}, day, { type: "note", text: "Old" });
    const id = getEntriesForDate(data, day)[0].id;
    const updated = updateEntryText(data, day, id, "New");
    expect(getEntriesForDate(updated, day)[0].text).toBe("New");
  });
});

describe("updateEntryTime", () => {
  it("sets the time on the matching entry", () => {
    const data = addEntry({}, day, { type: "event", text: "Call" });
    const id = getEntriesForDate(data, day)[0].id;
    const updated = updateEntryTime(data, day, id, "09:30");
    expect(getEntriesForDate(updated, day)[0].time).toBe("09:30");
  });

  it("clears the time when given undefined", () => {
    const data = addEntry({}, day, { type: "event", text: "Call", time: "09:30" });
    const id = getEntriesForDate(data, day)[0].id;
    const updated = updateEntryTime(data, day, id, undefined);
    expect(getEntriesForDate(updated, day)[0].time).toBeUndefined();
  });
});

describe("toggleDone", () => {
  it("flips an open task to done", () => {
    const data = addEntry({}, day, { type: "task", text: "Task" });
    const id = getEntriesForDate(data, day)[0].id;
    const toggled = toggleDone(data, day, id);
    expect(getEntriesForDate(toggled, day)[0].status).toBe("done");
  });

  it("flips a done task back to open", () => {
    const data = addEntry({}, day, { type: "task", text: "Task" });
    const id = getEntriesForDate(data, day)[0].id;
    const done = toggleDone(data, day, id);
    const reopened = toggleDone(done, day, id);
    expect(getEntriesForDate(reopened, day)[0].status).toBe("open");
  });

  it("is a no-op on non-task entries", () => {
    const data = addEntry({}, day, { type: "note", text: "Note" });
    const id = getEntriesForDate(data, day)[0].id;
    const result = toggleDone(data, day, id);
    expect(getEntriesForDate(result, day)[0].status).toBeUndefined();
  });

  it("is a no-op on already-migrated tasks", () => {
    const added = addEntry({}, day, { type: "task", text: "Task" });
    const id = getEntriesForDate(added, day)[0].id;
    const migrated = migrateEntry(added, day, id, otherDay);
    const result = toggleDone(migrated, day, id);
    expect(getEntriesForDate(result, day)[0].status).toBe("migrated");
  });
});

describe("migrateEntry", () => {
  it("marks the original entry as migrated in place", () => {
    const data = addEntry({}, day, { type: "task", text: "Call accountant" });
    const id = getEntriesForDate(data, day)[0].id;
    const result = migrateEntry(data, day, id, otherDay);
    expect(getEntriesForDate(result, day)[0]).toMatchObject({ id, status: "migrated" });
  });

  it("creates a fresh open copy on the target date", () => {
    const data = addEntry({}, day, { type: "task", text: "Call accountant", time: "10:00" });
    const id = getEntriesForDate(data, day)[0].id;
    const result = migrateEntry(data, day, id, otherDay);
    const target = getEntriesForDate(result, otherDay);
    expect(target).toHaveLength(1);
    expect(target[0]).toMatchObject({
      type: "task",
      status: "open",
      text: "Call accountant",
      time: "10:00",
    });
    expect(target[0].id).not.toBe(id);
  });

  it("is a no-op on non-task entries", () => {
    const data = addEntry({}, day, { type: "note", text: "Note" });
    const id = getEntriesForDate(data, day)[0].id;
    const result = migrateEntry(data, day, id, otherDay);
    expect(result).toBe(data);
  });

  it("is a no-op when the entry is already migrated", () => {
    const data = addEntry({}, day, { type: "task", text: "Task" });
    const id = getEntriesForDate(data, day)[0].id;
    const onceMigrated = migrateEntry(data, day, id, otherDay);
    const result = migrateEntry(onceMigrated, day, id, otherDay);
    expect(getEntriesForDate(result, otherDay)).toHaveLength(1);
  });

  it("sets jumpCount to 1 on the copy when migrating an entry with no prior jumps", () => {
    const data = addEntry({}, day, { type: "task", text: "Task" });
    const id = getEntriesForDate(data, day)[0].id;
    const result = migrateEntry(data, day, id, otherDay);
    expect(getEntriesForDate(result, otherDay)[0].jumpCount).toBe(1);
  });

  it("carries the jump count forward across repeated migrations", () => {
    const thirdDay = new Date(2026, 6, 14);
    const data = addEntry({}, day, { type: "task", text: "Task" });
    const id = getEntriesForDate(data, day)[0].id;
    const onceMigrated = migrateEntry(data, day, id, otherDay);
    const copyId = getEntriesForDate(onceMigrated, otherDay)[0].id;
    const twiceMigrated = migrateEntry(onceMigrated, otherDay, copyId, thirdDay);
    expect(getEntriesForDate(twiceMigrated, thirdDay)[0].jumpCount).toBe(2);
  });

  it("sets migratedToId and migratedToDate on the original when migrated", () => {
    const data = addEntry({}, day, { type: "task", text: "Task" });
    const id = getEntriesForDate(data, day)[0].id;
    const result = migrateEntry(data, day, id, otherDay);
    const original = getEntriesForDate(result, day)[0];
    const copy = getEntriesForDate(result, otherDay)[0];
    expect(original.migratedToId).toBe(copy.id);
    expect(original.migratedToDate).toBe("2026-07-13");
  });
});

describe("deleteEntry", () => {
  it("removes the matching entry", () => {
    const data = addEntry({}, day, { type: "note", text: "Note" });
    const id = getEntriesForDate(data, day)[0].id;
    const result = deleteEntry(data, day, id);
    expect(getEntriesForDate(result, day)).toEqual([]);
  });

  it("leaves other entries on the same date untouched", () => {
    const withFirst = addEntry({}, day, { type: "note", text: "First" });
    const withSecond = addEntry(withFirst, day, { type: "note", text: "Second" });
    const id = getEntriesForDate(withSecond, day)[0].id;
    const result = deleteEntry(withSecond, day, id);
    expect(getEntriesForDate(result, day)).toHaveLength(1);
    expect(getEntriesForDate(result, day)[0].text).toBe("Second");
  });
});

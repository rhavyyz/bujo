export type EntryType = "task" | "event" | "note";
export type EntryStatus = "open" | "done" | "migrated";

export interface Entry {
  id: string;
  type: EntryType;
  status?: EntryStatus;
  text: string;
}

export const todayEntries: Entry[] = [
  { id: "1", type: "task", text: "Finish design spec" },
  { id: "2", type: "task", status: "done", text: "Buy notebook" },
  { id: "3", type: "event", text: "Dentist @ 3pm" },
  { id: "4", type: "note", text: "Idea: weekly review page" },
  { id: "5", type: "task", status: "migrated", text: "Call accountant" },
];

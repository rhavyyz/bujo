"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  addEntry,
  deleteEntry,
  getEntriesForDate,
  migrateEntry,
  toggleDone,
  updateEntryText,
  updateEntryTime,
  type Entry,
  type EntriesByDate,
  type NewEntryInput,
} from "@/lib/entries";
import { loadEntries, saveEntries } from "@/lib/storage";

export function useEntries() {
  const [data, setData] = useState<EntriesByDate>({});
  const loaded = useRef(false);

  // Load after mount rather than via useState's lazy initializer — the
  // server always renders {} (no localStorage there), so loading here
  // avoids an SSR/client hydration mismatch.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setData(loadEntries());
    loaded.current = true;
  }, []);

  useEffect(() => {
    if (!loaded.current) return;
    saveEntries(data);
  }, [data]);

  const getForDate = useCallback((date: Date): Entry[] => getEntriesForDate(data, date), [data]);

  const add = useCallback((date: Date, input: NewEntryInput) => {
    setData((current) => addEntry(current, date, input));
  }, []);

  const updateText = useCallback((date: Date, id: string, text: string) => {
    setData((current) => updateEntryText(current, date, id, text));
  }, []);

  const updateTime = useCallback((date: Date, id: string, time: string | undefined) => {
    setData((current) => updateEntryTime(current, date, id, time));
  }, []);

  const toggle = useCallback((date: Date, id: string) => {
    setData((current) => toggleDone(current, date, id));
  }, []);

  const migrate = useCallback((date: Date, id: string, toDate: Date) => {
    setData((current) => migrateEntry(current, date, id, toDate));
  }, []);

  const remove = useCallback((date: Date, id: string) => {
    setData((current) => deleteEntry(current, date, id));
  }, []);

  return {
    data,
    replaceAll: setData,
    getEntriesForDate: getForDate,
    addEntry: add,
    updateEntryText: updateText,
    updateEntryTime: updateTime,
    toggleDone: toggle,
    migrateEntry: migrate,
    deleteEntry: remove,
  };
}

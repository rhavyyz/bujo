"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toMonthKey } from "@/lib/date";
import {
  loadCollectionNotes,
  saveCollectionNotes,
  type CollectionNotes,
} from "@/lib/collections-storage";

export function useCollectionNotes() {
  const [data, setData] = useState<CollectionNotes>({});
  const loaded = useRef(false);

  // Load after mount rather than via useState's lazy initializer — the
  // server always renders {} (no localStorage there), so loading here
  // avoids an SSR/client hydration mismatch.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setData(loadCollectionNotes());
    loaded.current = true;
  }, []);

  useEffect(() => {
    if (!loaded.current) return;
    saveCollectionNotes(data);
  }, [data]);

  const getNotesForMonth = useCallback(
    (month: Date) => data[toMonthKey(month)] ?? "",
    [data]
  );

  const setNotesForMonth = useCallback((month: Date, text: string) => {
    setData((current) => ({ ...current, [toMonthKey(month)]: text }));
  }, []);

  return { data, replaceAll: setData, getNotesForMonth, setNotesForMonth };
}

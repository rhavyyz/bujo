"use client";

import { useCallback } from "react";
import {
  extractFileId,
  getAccessToken,
  loadMemoryFile,
  saveMemoryFile,
  type MemorySnapshot,
} from "@/lib/google-drive";
import type { EntriesByDate } from "@/lib/entries";
import type { CollectionNotes } from "@/lib/collections-storage";

interface UseMemorySyncParams {
  entriesData: EntriesByDate;
  collectionsData: CollectionNotes;
  replaceEntries: (data: EntriesByDate) => void;
  replaceCollections: (data: CollectionNotes) => void;
}

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";
const GENERIC_ERROR_MESSAGE = "Something went wrong. Check the console for details.";

export function useMemorySync({
  entriesData,
  collectionsData,
  replaceEntries,
  replaceCollections,
}: UseMemorySyncParams) {
  const loadMemory = useCallback(
    async (url: string) => {
      const fileId = extractFileId(url);
      let snapshot: MemorySnapshot;
      try {
        const token = await getAccessToken(GOOGLE_CLIENT_ID);
        snapshot = await loadMemoryFile(fileId, token);
      } catch (error) {
        console.error(error);
        throw new Error(GENERIC_ERROR_MESSAGE);
      }
      replaceEntries(snapshot.entries);
      replaceCollections(snapshot.collections);
    },
    [replaceEntries, replaceCollections]
  );

  const saveMemory = useCallback(
    async (url: string) => {
      const fileId = extractFileId(url);
      try {
        const token = await getAccessToken(GOOGLE_CLIENT_ID);
        const snapshot: MemorySnapshot = { version: 1, entries: entriesData, collections: collectionsData };
        await saveMemoryFile(fileId, token, snapshot);
      } catch (error) {
        console.error(error);
        throw new Error(GENERIC_ERROR_MESSAGE);
      }
    },
    [entriesData, collectionsData]
  );

  return { loadMemory, saveMemory };
}

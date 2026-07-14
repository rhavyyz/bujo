const STORAGE_KEY = "bujo:collections";

export type CollectionNotes = Record<string, string>;

export function loadCollectionNotes(): CollectionNotes {
  if (typeof window === "undefined") return {};
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      return {};
    }
    return parsed as CollectionNotes;
  } catch {
    return {};
  }
}

export function saveCollectionNotes(data: CollectionNotes): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

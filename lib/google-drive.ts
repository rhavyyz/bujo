const FILE_ID_PATTERNS = [/\/file\/d\/([-\w]{10,})/, /[?&]id=([-\w]{10,})/, /\/d\/([-\w]{10,})/];
const BARE_ID_PATTERN = /^[-\w]{10,}$/;

export function extractFileId(input: string): string {
  const trimmed = input.trim();
  for (const pattern of FILE_ID_PATTERNS) {
    const match = trimmed.match(pattern);
    if (match) return match[1];
  }
  if (BARE_ID_PATTERN.test(trimmed)) return trimmed;
  throw new Error("That doesn't look like a valid Drive link or file ID.");
}

import type { EntriesByDate } from "@/lib/entries";
import type { CollectionNotes } from "@/lib/collections-storage";

export interface MemorySnapshot {
  version: 1;
  entries: EntriesByDate;
  collections: CollectionNotes;
}

function isMemorySnapshot(value: unknown): value is MemorySnapshot {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    candidate.version === 1 &&
    typeof candidate.entries === "object" &&
    candidate.entries !== null &&
    typeof candidate.collections === "object" &&
    candidate.collections !== null
  );
}

declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (response: { access_token?: string; expires_in?: number; error?: string }) => void;
          }) => { requestAccessToken: () => void };
        };
      };
    };
  }
}

const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive";
const GIS_SCRIPT_URL = "https://accounts.google.com/gsi/client";

let cachedToken: string | null = null;
let cachedTokenExpiry = 0;
let gisLoadPromise: Promise<void> | null = null;

function loadGisScript(): Promise<void> {
  if (gisLoadPromise) return gisLoadPromise;
  gisLoadPromise = new Promise((resolve, reject) => {
    if (typeof window === "undefined") {
      reject(new Error("Google sign-in is only available in the browser."));
      return;
    }
    if (window.google?.accounts?.oauth2) {
      resolve();
      return;
    }
    const script = document.createElement("script");
    script.src = GIS_SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gisLoadPromise = null;
      reject(new Error("Failed to load Google sign-in script."));
    };
    document.head.appendChild(script);
  });
  return gisLoadPromise;
}

export async function getAccessToken(clientId: string): Promise<string> {
  if (cachedToken && Date.now() < cachedTokenExpiry) return cachedToken;
  await loadGisScript();
  return new Promise((resolve, reject) => {
    if (!window.google) {
      reject(new Error("Google sign-in script did not initialize."));
      return;
    }
    const tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: DRIVE_SCOPE,
      callback: (response) => {
        if (response.error || !response.access_token) {
          reject(new Error(response.error ?? "Google sign-in failed."));
          return;
        }
        cachedToken = response.access_token;
        cachedTokenExpiry = Date.now() + ((response.expires_in ?? 3600) - 60) * 1000;
        resolve(response.access_token);
      },
    });
    tokenClient.requestAccessToken();
  });
}

export async function loadMemoryFile(fileId: string, token: string): Promise<MemorySnapshot> {
  const response = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    throw new Error(`Drive read failed: ${response.status} ${response.statusText}`);
  }
  const data: unknown = await response.json();
  if (!isMemorySnapshot(data)) {
    throw new Error("The file doesn't contain a valid memory snapshot.");
  }
  return data;
}

export async function saveMemoryFile(fileId: string, token: string, snapshot: MemorySnapshot): Promise<void> {
  const response = await fetch(
    `https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=media`,
    {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(snapshot),
    }
  );
  if (!response.ok) {
    throw new Error(`Drive write failed: ${response.status} ${response.statusText}`);
  }
}

# Google Drive Memory Sync Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add "Load Memory" / "Save Memory" buttons that sync the app's entire data (entries + collection notes) to/from a JSON file on Google Drive, authenticated via a secret-free browser OAuth flow.

**Architecture:** A pure `lib/google-drive.ts` module handles Drive-specific concerns (file-ID parsing, browser OAuth via Google Identity Services, read/write REST calls). A `useMemorySync` hook glues that module to the app's existing `useEntries`/`useCollectionNotes` state. A generic `MemorySyncModal` (built on a new shadcn-style Dialog primitive) drives the confirm/loading/error UI for both directions, and a `MemorySyncButton` wraps it with the success-cue animation, rendered twice (load/save) in the header.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript, Tailwind v4, `radix-ui` (already a dependency, used the same way as the existing `Popover`), `motion` (already used for the header title/pane slide animations), Vitest for the one pure-logic unit test, Playwright (via the `playwright` npm package, available in this environment though not a project dependency — see prior tasks in this repo's `.superpowers/sdd/` history for the established pattern) with network/global stubbing for the OAuth+Drive integration test.

## Global Constraints

- OAuth scope must be exactly `https://www.googleapis.com/auth/drive` (the full scope — the narrower `drive.file` scope cannot access a pre-existing file identified only by a pasted URL/ID).
- No client secret anywhere in this codebase — only a public OAuth Client ID, read from `process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID`.
- Error-state red must be exactly `#b91c1c` (reusing the jump-counter feature's established alert red, not a new color).
- Success-state green must be exactly `#16a34a`.
- The URL input always starts blank — never pre-filled or remembered across modal opens.
- A failed Load must never mutate existing local data — only replace it after a fully successful fetch + shape validation.
- Creating a new Drive file is out of scope — both operations target a file that already exists.
- The success/error cue is exactly as specified: 3000ms green checkmark on the trigger button for success (not shown in the modal), in-modal red styling for error. No toasts, no persistent sync history.

---

## Task 1: `extractFileId` — pure URL/ID parsing

**Files:**
- Create: `lib/google-drive.ts`
- Test: `lib/google-drive.test.ts`

**Interfaces:**
- Produces: `extractFileId(input: string): string` — throws `Error("That doesn't look like a valid Drive link or file ID.")` on no match. Consumed directly by `useMemorySync` in Task 5 (uncaught/unwrapped — its error message reaches the modal verbatim).

- [ ] **Step 1: Write the failing tests**

Create `lib/google-drive.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { extractFileId } from "./google-drive";

const FAKE_ID = "1AbCdEfGhIjKlMnOpQrStUvWxYz1234567890";

describe("extractFileId", () => {
  it("extracts the ID from a /file/d/ID/view share link", () => {
    expect(extractFileId(`https://drive.google.com/file/d/${FAKE_ID}/view?usp=sharing`)).toBe(FAKE_ID);
  });

  it("extracts the ID from an ?id= query param link", () => {
    expect(extractFileId(`https://drive.google.com/open?id=${FAKE_ID}`)).toBe(FAKE_ID);
  });

  it("extracts the ID from a /d/ID form link", () => {
    expect(extractFileId(`https://drive.google.com/d/${FAKE_ID}`)).toBe(FAKE_ID);
  });

  it("accepts a bare file ID with no URL around it", () => {
    expect(extractFileId(FAKE_ID)).toBe(FAKE_ID);
  });

  it("trims surrounding whitespace before matching", () => {
    expect(extractFileId(`  ${FAKE_ID}  `)).toBe(FAKE_ID);
  });

  it("throws on empty input", () => {
    expect(() => extractFileId("")).toThrow("That doesn't look like a valid Drive link or file ID.");
  });

  it("throws on input that isn't a Drive link or ID", () => {
    expect(() => extractFileId("not a url")).toThrow("That doesn't look like a valid Drive link or file ID.");
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `yarn test`
Expected: FAIL — `lib/google-drive.test.ts` fails to even import (`extractFileId` doesn't exist yet, since `lib/google-drive.ts` doesn't exist).

- [ ] **Step 3: Implement `extractFileId`**

Create `lib/google-drive.ts`:

```ts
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
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `yarn test`
Expected: all tests pass, including the 7 new ones in `lib/google-drive.test.ts`.

- [ ] **Step 5: Commit**

```bash
git add lib/google-drive.ts lib/google-drive.test.ts
git commit -m "Add extractFileId for parsing Drive share links and file IDs"
```

---

## Task 2: Drive auth + read/write functions

**Files:**
- Modify: `lib/google-drive.ts` (continues Task 1's file)

**Interfaces:**
- Consumes: nothing from other tasks.
- Produces: `MemorySnapshot` type; `getAccessToken(clientId: string): Promise<string>`; `loadMemoryFile(fileId: string, token: string): Promise<MemorySnapshot>`; `saveMemoryFile(fileId: string, token: string, snapshot: MemorySnapshot): Promise<void>`. All consumed by `useMemorySync` in Task 5.

This task has no automated test — these functions depend on `window.google` (injected by an external script) and real network calls, neither of which this project's Vitest setup (`environment: "node"`, no DOM/fetch mocking infra) can exercise meaningfully. They're verified indirectly: Task 5's Playwright script stubs `window.google` and the Drive REST endpoints at the browser/network level and drives these functions through the real UI, and you'll do one real manual end-to-end pass yourself (a real Google account, a real Drive file — this is called out explicitly in the spec as something no automated test can cover).

- [ ] **Step 1: One-time setup — register a Google Cloud OAuth Client ID**

This is a manual step outside the codebase, needed before Task 5's manual verification (not needed for Task 2's own automated checks, which are just `tsc`/`eslint`):

1. Go to https://console.cloud.google.com/apis/credentials (create a project first if you don't have one).
2. Click "Create Credentials" → "OAuth client ID".
3. If prompted, configure the OAuth consent screen first (External user type is fine for personal use; you don't need to submit it for verification since you'll be the only one testing).
4. Application type: "Web application".
5. Under "Authorized JavaScript origins", add `http://localhost:3000`.
6. Create it, then copy the generated Client ID (looks like `123456789-abc...apps.googleusercontent.com`). This is safe to expose publicly — do not confuse it with a "client secret," which this flow never uses.
7. Also enable the Drive API for the project: https://console.cloud.google.com/apis/library/drive.googleapis.com → "Enable".
8. Create `.env.local` in the project root (already covered by the `.env*` pattern in `.gitignore`, so it won't be committed):

```
NEXT_PUBLIC_GOOGLE_CLIENT_ID=your-client-id-here.apps.googleusercontent.com
```

- [ ] **Step 2: Add the `MemorySnapshot` type and shape validator**

Add to `lib/google-drive.ts` (below the existing `extractFileId` code):

```ts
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
```

- [ ] **Step 3: Add the ambient `window.google` type and the auth function**

Add to `lib/google-drive.ts`:

```ts
declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (response: { access_token?: string; error?: string }) => void;
          }) => { requestAccessToken: () => void };
        };
      };
    };
  }
}

const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive";
const GIS_SCRIPT_URL = "https://accounts.google.com/gsi/client";

let cachedToken: string | null = null;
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
    script.onerror = () => reject(new Error("Failed to load Google sign-in script."));
    document.head.appendChild(script);
  });
  return gisLoadPromise;
}

export async function getAccessToken(clientId: string): Promise<string> {
  if (cachedToken) return cachedToken;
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
        resolve(response.access_token);
      },
    });
    tokenClient.requestAccessToken();
  });
}
```

- [ ] **Step 4: Add the read and write functions**

Add to `lib/google-drive.ts`:

```ts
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
```

- [ ] **Step 5: Verify types and lint**

Run: `yarn tsc --noEmit`
Expected: no errors.

Run: `npx eslint lib/google-drive.ts`
Expected: no errors or warnings.

Run: `yarn test`
Expected: still all passing (Task 1's tests untouched, `extractFileId` behavior unchanged).

- [ ] **Step 6: Commit**

```bash
git add lib/google-drive.ts
git commit -m "Add Drive OAuth, read, and write functions"
```

---

## Task 3: Hook additions — `replaceAll` and raw `data`

**Files:**
- Modify: `hooks/use-entries.ts`
- Modify: `hooks/use-collection-notes.ts`

**Interfaces:**
- Produces: `useEntries()` return value gains `data: EntriesByDate` and `replaceAll: (data: EntriesByDate) => void`. `useCollectionNotes()` return value gains `data: CollectionNotes` and `replaceAll: (data: CollectionNotes) => void`. Both consumed by `useMemorySync` in Task 5.

No automated test for this task — these hooks have no existing unit tests (this project has no component/hook-testing infrastructure), and the addition is a one-line mechanical exposure of state already managed by existing, tested logic (`lib/entries.ts`, `lib/storage.ts`). Verified by `tsc` here; exercised for real in Task 5's Playwright script (which seeds and reads back `localStorage` through the full Load flow).

- [ ] **Step 1: Expose `data` and `replaceAll` from `useEntries`**

In `hooks/use-entries.ts`, change the final `return` statement from:

```ts
  return {
    getEntriesForDate: getForDate,
    addEntry: add,
    updateEntryText: updateText,
    updateEntryTime: updateTime,
    toggleDone: toggle,
    migrateEntry: migrate,
    deleteEntry: remove,
  };
```

to:

```ts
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
```

- [ ] **Step 2: Expose `data` and `replaceAll` from `useCollectionNotes`**

In `hooks/use-collection-notes.ts`, change the final `return` statement from:

```ts
  return { getNotesForMonth, setNotesForMonth };
```

to:

```ts
  return { data, replaceAll: setData, getNotesForMonth, setNotesForMonth };
```

- [ ] **Step 3: Verify types**

Run: `yarn tsc --noEmit`
Expected: no errors.

Run: `npx eslint hooks/use-entries.ts hooks/use-collection-notes.ts`
Expected: no errors or warnings.

- [ ] **Step 4: Commit**

```bash
git add hooks/use-entries.ts hooks/use-collection-notes.ts
git commit -m "Expose raw data and a bulk replaceAll setter from the entries/collections hooks"
```

---

## Task 4: Dialog primitive, MemorySyncModal, MemorySyncButton

**Files:**
- Create: `components/ui/dialog.tsx`
- Create: `components/memory-sync-modal.tsx`
- Create: `components/memory-sync-button.tsx`

**Interfaces:**
- Consumes: nothing from other tasks (these components take a caller-supplied `onConfirm` function, not the Drive/hook code directly).
- Produces: `MemorySyncModal({ mode: "load" | "save", open: boolean, onOpenChange: (open: boolean) => void, onConfirm: (url: string) => Promise<void> })`. `MemorySyncButton({ mode: "load" | "save", label: string, onConfirm: (url: string) => Promise<void> })` — renders the trigger button and owns a `MemorySyncModal` internally. Both consumed by `app/page.tsx` in Task 5.

No automated test in this task — these components aren't reachable in the running app until Task 5 wires them into the header, so there's nothing for Playwright to click yet. Task 5's Playwright script is where their actual behavior (state transitions, animations, styling) gets exercised end-to-end. This task is verified statically: `tsc`, `eslint`, and checking the code against the spec's exact state-machine description below.

- [ ] **Step 1: Add the Dialog primitive**

Create `components/ui/dialog.tsx`, mirroring the existing `components/ui/popover.tsx`'s structure and tokens:

```tsx
"use client"

import * as React from "react"
import { Dialog as DialogPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"

function Dialog({ ...props }: React.ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />
}

function DialogPortal({ ...props }: React.ComponentProps<typeof DialogPrimitive.Portal>) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />
}

function DialogOverlay({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      data-slot="dialog-overlay"
      className={cn("fixed inset-0 z-50 bg-black/50", className)}
      {...props}
    />
  )
}

function DialogContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content>) {
  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Content
        data-slot="dialog-content"
        className={cn(
          "fixed top-1/2 left-1/2 z-50 w-full max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-md border border-border bg-popover p-4 text-popover-foreground outline-none",
          className
        )}
        {...props}
      >
        {children}
      </DialogPrimitive.Content>
    </DialogPortal>
  )
}

function DialogTitle({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn("mb-2 font-bold text-foreground", className)}
      {...props}
    />
  )
}

export { Dialog, DialogPortal, DialogOverlay, DialogContent, DialogTitle }
```

- [ ] **Step 2: Add `MemorySyncModal`**

Create `components/memory-sync-modal.tsx`:

```tsx
"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type SyncState = { status: "idle" } | { status: "loading" } | { status: "error"; message: string };

interface MemorySyncModalProps {
  mode: "load" | "save";
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (url: string) => Promise<void>;
}

const TITLES: Record<MemorySyncModalProps["mode"], string> = {
  load: "Load Memory",
  save: "Save Memory",
};

export function MemorySyncModal({ mode, open, onOpenChange, onConfirm }: MemorySyncModalProps) {
  const [url, setUrl] = useState("");
  const [state, setState] = useState<SyncState>({ status: "idle" });

  function reset() {
    setUrl("");
    setState({ status: "idle" });
  }

  function handleOpenChange(next: boolean) {
    if (!next && state.status === "loading") return;
    if (!next) reset();
    onOpenChange(next);
  }

  async function handleConfirm() {
    setState({ status: "loading" });
    try {
      await onConfirm(url);
      reset();
      onOpenChange(false);
    } catch (error) {
      setState({ status: "error", message: (error as Error).message });
    }
  }

  const isLoading = state.status === "loading";
  const isError = state.status === "error";

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        onEscapeKeyDown={(event) => {
          if (isLoading) event.preventDefault();
        }}
        onPointerDownOutside={(event) => {
          if (isLoading) event.preventDefault();
        }}
      >
        <DialogTitle>{TITLES[mode]}</DialogTitle>
        <input
          type="text"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          disabled={isLoading}
          placeholder="Google Drive file URL or ID"
          className={cn(
            "mb-3 w-full rounded-md border bg-transparent px-2 py-1.5 text-sm outline-none",
            isError ? "border-[#b91c1c]" : "border-border"
          )}
        />
        {isError && <p className="mb-3 text-sm text-[#b91c1c]">{state.message}</p>}
        <Button
          type="button"
          variant="ghost"
          onClick={handleConfirm}
          disabled={url.trim().length === 0 || isLoading}
          className={cn("w-full font-bold", isError && "text-[#b91c1c] hover:text-[#b91c1c]")}
        >
          {isLoading ? (
            <span className="flex items-center justify-center gap-2">
              <Loader2 className="size-4 animate-spin" /> Loading...
            </span>
          ) : (
            "Confirm"
          )}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
```

- [ ] **Step 3: Add `MemorySyncButton`**

Create `components/memory-sync-button.tsx`:

```tsx
"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MemorySyncModal } from "@/components/memory-sync-modal";
import { cn } from "@/lib/utils";

type ButtonStatus = "idle" | "success";

interface MemorySyncButtonProps {
  mode: "load" | "save";
  label: string;
  onConfirm: (url: string) => Promise<void>;
}

const contentSlideVariants = {
  enter: { y: 12, opacity: 0 },
  center: { y: 0, opacity: 1 },
  exit: { y: -12, opacity: 0 },
};

export function MemorySyncButton({ mode, label, onConfirm }: MemorySyncButtonProps) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<ButtonStatus>("idle");

  async function handleConfirm(url: string) {
    await onConfirm(url);
    setStatus("success");
    window.setTimeout(() => setStatus("idle"), 3000);
  }

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => setOpen(true)}
        className={cn(
          "overflow-hidden",
          status === "success" && "bg-[#16a34a] text-white hover:bg-[#16a34a]"
        )}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          {status === "success" ? (
            <motion.span
              key="success"
              variants={contentSlideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.2 }}
              className="inline-flex items-center"
            >
              <Check className="size-4" />
            </motion.span>
          ) : (
            <motion.span
              key="idle"
              variants={contentSlideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.2 }}
              className="inline-block"
            >
              {label}
            </motion.span>
          )}
        </AnimatePresence>
      </Button>
      <MemorySyncModal mode={mode} open={open} onOpenChange={setOpen} onConfirm={handleConfirm} />
    </>
  );
}
```

- [ ] **Step 4: Verify types and lint**

Run: `yarn tsc --noEmit`
Expected: no errors.

Run: `npx eslint components/ui/dialog.tsx components/memory-sync-modal.tsx components/memory-sync-button.tsx`
Expected: no errors or warnings.

- [ ] **Step 5: Commit**

```bash
git add components/ui/dialog.tsx components/memory-sync-modal.tsx components/memory-sync-button.tsx
git commit -m "Add Dialog primitive, MemorySyncModal, and MemorySyncButton"
```

---

## Task 5: `useMemorySync` hook and header wiring

**Files:**
- Create: `hooks/use-memory-sync.ts`
- Modify: `app/page.tsx`

**Interfaces:**
- Consumes: `extractFileId`, `getAccessToken`, `loadMemoryFile`, `saveMemoryFile`, `MemorySnapshot` (Task 2); `useEntries().data`/`.replaceAll`, `useCollectionNotes().data`/`.replaceAll` (Task 3); `MemorySyncButton` (Task 4).
- Produces: `useMemorySync(params): { loadMemory: (url: string) => Promise<void>; saveMemory: (url: string) => Promise<void> }`.

This is where the feature becomes reachable in the running app, so this is also where the full behavioral verification happens — Task 4's static-only verification is completed here.

- [ ] **Step 1: Add `useMemorySync`**

Create `hooks/use-memory-sync.ts`:

```ts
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
```

- [ ] **Step 2: Wire it into `app/page.tsx`**

Add these imports to `app/page.tsx`, alongside the existing `useEntries`/`useCollectionNotes` imports:

```ts
import { MemorySyncButton } from "@/components/memory-sync-button";
import { useMemorySync } from "@/hooks/use-memory-sync";
```

Inside `MonthlyDailyLogPage`, right after the existing `const collectionNotes = useCollectionNotes();` line, add:

```ts
  const memorySync = useMemorySync({
    entriesData: entries.data,
    collectionsData: collectionNotes.data,
    replaceEntries: entries.replaceAll,
    replaceCollections: collectionNotes.replaceAll,
  });
```

Add an `actions` prop to the existing `<ContentHeader>` call (it currently has none — the calendar button was moved out of it earlier):

```tsx
      <ContentHeader
        title={
          <span className="inline-flex overflow-hidden">
            <AnimatePresence initial={false} custom={viewDirection} mode="popLayout">
              <motion.span
                key={view}
                custom={viewDirection}
                variants={titleSlideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.2 }}
                className="inline-block"
              >
                {VIEW_TITLES[view]}
              </motion.span>
            </AnimatePresence>
            /Daily Log
          </span>
        }
        actions={
          <div className="flex items-center gap-2">
            <MemorySyncButton mode="load" label="Load Memory" onConfirm={memorySync.loadMemory} />
            <MemorySyncButton mode="save" label="Save Memory" onConfirm={memorySync.saveMemory} />
          </div>
        }
      />
```

- [ ] **Step 3: Verify types, lint, and existing tests**

Run: `yarn tsc --noEmit`
Expected: no errors.

Run: `npx eslint app/page.tsx hooks/use-memory-sync.ts`
Expected: no errors or warnings.

Run: `yarn test`
Expected: all existing tests still pass (this task adds no new pure-logic tests — `useMemorySync` is glue code exercised by the Playwright script below).

- [ ] **Step 4: Start the dev server**

Run in the background:
```bash
yarn dev
```
Expected: "Ready" log, serving on `http://localhost:3000`. If a server for this exact project is already running on port 3000, reuse it instead of starting a second one.

- [ ] **Step 5: Write the Playwright verification script**

This stubs Google Identity Services and the Drive REST endpoints entirely (at the browser/network level, via `page.addInitScript` and `page.route`) so the whole flow runs deterministically with no real Google account involved — see the plan's Tech Stack note on why this project's testing approach doesn't use module-level mocking.

Create `/tmp/bujo-verify-memory-sync.mjs`:

```js
import { chromium } from "playwright";

const FAKE_TOKEN = "fake-access-token";

function toISODate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const browser = await chromium.launch();
const page = await browser.newPage();

// Stub Google Identity Services entirely: auth always "succeeds" instantly with a fake token,
// with no real popup or network call involved.
await page.addInitScript((token) => {
  window.google = {
    accounts: {
      oauth2: {
        initTokenClient: (config) => ({
          requestAccessToken: () => {
            config.callback({ access_token: token });
          },
        }),
      },
    },
  };
}, FAKE_TOKEN);

// Prevent the real GIS script from ever loading, so the stub above isn't overwritten.
await page.route("https://accounts.google.com/gsi/client", (route) =>
  route.fulfill({ status: 200, contentType: "application/javascript", body: "" })
);

let driveResponseMode = "success"; // flipped to "error" later in this script
const REMOTE_SNAPSHOT = {
  version: 1,
  entries: { "2026-01-01": [{ id: "remote1", type: "note", text: "loaded note" }] },
  collections: {},
};

await page.route("https://www.googleapis.com/drive/v3/files/**", async (route) => {
  await new Promise((resolve) => setTimeout(resolve, 400)); // keeps the loading state observable
  if (driveResponseMode === "error") {
    await route.fulfill({ status: 500, body: "Simulated Drive read failure" });
    return;
  }
  await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(REMOTE_SNAPSHOT) });
});

await page.route("https://www.googleapis.com/upload/drive/v3/files/**", async (route) => {
  await new Promise((resolve) => setTimeout(resolve, 400));
  if (driveResponseMode === "error") {
    await route.fulfill({ status: 500, body: "Simulated Drive write failure" });
    return;
  }
  await route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
});

const seedKey = toISODate(new Date());
const FAKE_URL = "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz1234567890/view";

await page.goto("http://localhost:3000");
await page.evaluate(
  (data) => window.localStorage.setItem("bujo:entries", JSON.stringify(data)),
  { [seedKey]: [{ id: "original1", type: "note", text: "original local note" }] }
);
await page.reload();
await page.waitForTimeout(300);

// --- 1. Idle state: Confirm disabled until a URL is typed ---
await page.locator('button:has-text("Load Memory")').click();
const confirmBtn = page.locator('button:has-text("Confirm")');
await confirmBtn.waitFor();
if (!(await confirmBtn.isDisabled())) {
  throw new Error("FAIL: Confirm should be disabled with an empty URL");
}
const input = page.locator('input[placeholder="Google Drive file URL or ID"]');
await input.fill(FAKE_URL);
if (await confirmBtn.isDisabled()) {
  throw new Error("FAIL: Confirm should enable once a URL is typed");
}

// --- 2. Success path: loading -> auto-close -> green checkmark -> reverts after 3s ---
driveResponseMode = "success";
await confirmBtn.click();
await page.waitForTimeout(150);
if ((await page.locator("text=Loading...").count()) === 0) {
  throw new Error("FAIL: loading state not shown right after confirm");
}

await page.waitForTimeout(500); // let the stubbed 400ms delay resolve
if ((await page.locator('input[placeholder="Google Drive file URL or ID"]').count()) !== 0) {
  throw new Error("FAIL: modal should auto-close on success");
}

const loadButton = page.locator("header button").first();
const bgRightAfterSuccess = await loadButton.evaluate((el) => getComputedStyle(el).backgroundColor);
console.log("button bg right after success:", bgRightAfterSuccess);
if (bgRightAfterSuccess !== "rgb(22, 163, 74)") {
  throw new Error(`FAIL: button should be green (#16a34a) after success, got ${bgRightAfterSuccess}`);
}
if ((await loadButton.locator("svg").count()) === 0) {
  throw new Error("FAIL: no checkmark icon shown after success");
}

const entriesAfterLoad = await page.evaluate(() => JSON.parse(window.localStorage.getItem("bujo:entries")));
if (!entriesAfterLoad["2026-01-01"]) {
  throw new Error("FAIL: the loaded snapshot's data isn't present in localStorage after a successful load");
}

await page.waitForTimeout(3000);
const bgAfterRevert = await loadButton.evaluate((el) => getComputedStyle(el).backgroundColor);
if (bgAfterRevert === "rgb(22, 163, 74)") {
  throw new Error("FAIL: button did not revert to normal 3 seconds after success");
}

console.log("PASS: success path (loading, auto-close, green checkmark, 3s revert, data replaced)");

// --- 3. Error path: a failed load must not touch existing local data ---
await page.evaluate(
  (data) => window.localStorage.setItem("bujo:entries", JSON.stringify(data)),
  { [seedKey]: [{ id: "before-error", type: "note", text: "should survive a failed load" }] }
);
await page.reload();
await page.waitForTimeout(300);

driveResponseMode = "error";
await page.locator('button:has-text("Load Memory")').click();
await page.locator('input[placeholder="Google Drive file URL or ID"]').fill(FAKE_URL);
await page.locator('button:has-text("Confirm")').click();
await page.waitForTimeout(150);
if ((await page.locator("text=Loading...").count()) === 0) {
  throw new Error("FAIL: loading state not shown before the simulated error resolves");
}

await page.waitForTimeout(600);
if ((await page.locator("text=Something went wrong").count()) === 0) {
  throw new Error("FAIL: generic error message not shown");
}
const borderColor = await page
  .locator('input[placeholder="Google Drive file URL or ID"]')
  .evaluate((el) => getComputedStyle(el).borderColor);
if (borderColor !== "rgb(185, 28, 28)") {
  throw new Error(`FAIL: input border should be red (#b91c1c) on error, got ${borderColor}`);
}
const confirmTextColor = await page
  .locator('button:has-text("Confirm")')
  .evaluate((el) => getComputedStyle(el).color);
if (confirmTextColor !== "rgb(185, 28, 28)") {
  throw new Error(`FAIL: Confirm button text should be red (#b91c1c) on error, got ${confirmTextColor}`);
}

const entriesAfterFailedLoad = await page.evaluate(() =>
  JSON.parse(window.localStorage.getItem("bujo:entries"))
);
if (!entriesAfterFailedLoad[seedKey]?.some((entry) => entry.id === "before-error")) {
  throw new Error("FAIL: local data was mutated despite the load failing");
}

console.log("PASS: error path (loading shown, red styling, generic message, local data untouched)");
await browser.close();
```

- [ ] **Step 6: Run the verification script**

Run: `node /tmp/bujo-verify-memory-sync.mjs`
Expected: both `PASS:` lines printed, exit code 0. If Playwright complains about missing browsers, run `npx playwright install chromium` once and retry.

- [ ] **Step 7: Run the full check suite**

Run: `yarn lint && yarn test && yarn build`
Expected: all clean. (If `yarn lint` with no args reports errors from a `.claude/worktrees/**` path unrelated to this feature, that's a pre-existing environmental issue documented in this repo's `.superpowers/sdd/progress.md` — confirm with a scoped `npx eslint` on just this task's files instead.)

- [ ] **Step 8: Commit**

```bash
git add hooks/use-memory-sync.ts app/page.tsx
git commit -m "Wire Load/Save Memory buttons into the header"
```

- [ ] **Step 9: Manual end-to-end verification (cannot be automated)**

With `NEXT_PUBLIC_GOOGLE_CLIENT_ID` set in `.env.local` (Task 2, Step 1) and the dev server restarted so it picks up the new env var:

1. In Google Drive, create a small JSON file (e.g. `{"version":1,"entries":{},"collections":{}}`) and set its sharing to "Anyone with the link" → Editor.
2. Copy its share link.
3. Click "Save Memory" in the app, paste the link, click Confirm. Expect a real Google sign-in popup (first time only), then the button briefly turning green with a checkmark.
4. Open the file in Drive directly and confirm its contents now match the app's current data.
5. Change something in the app (add an entry), then click "Load Memory" with the same link. Confirm the app's data reverts to what was saved in step 3/4, discarding the change from this step.
6. Try Load or Save with an obviously-invalid URL (e.g. `not-a-link`) and confirm the modal shows the red state with "That doesn't look like a valid Drive link or file ID." — no popup, no console error.
7. Try Save against a file ID that doesn't exist or that your account can't edit, and confirm the modal shows the red state with the generic message, and the real Drive API error appears in the browser console.

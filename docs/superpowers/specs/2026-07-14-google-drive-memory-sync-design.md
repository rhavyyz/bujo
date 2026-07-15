# Google Drive memory sync — design

## Context

All of this app's data lives in two `localStorage` keys (`bujo:entries`, `bujo:collections`) with no way to move it between devices or back it up. This adds "Load Memory" and "Save Memory" buttons that sync the whole app's data to/from a JSON file hosted on Google Drive, so a file can be shared (e.g. via a Drive link set to "anyone with the link can edit") and used as a portable snapshot of the app's state.

Google Drive has no anonymous "public write" API — writing a file always requires a request authenticated as a Google account with edit access to it. Given the app's future plan to be hosted as a static site (GitHub Pages, no backend), the traditional OAuth "web server" flow is out (it needs a client secret, which can't be safely shipped in a public static site). Instead this uses Google Identity Services' browser-only token flow: a public OAuth Client ID (no secret involved at any point) that pops a Google sign-in/consent dialog directly in the browser and hands back an access token for direct `fetch()` calls to the Drive REST API. The trade-off, made deliberately: every person who uses Load/Save Memory needs their own Google account with edit access to the target file — this isn't a truly anonymous "paste any link, no login" flow, but it's the only option that doesn't involve either a client secret or a custom backend.

## Scope

- Two buttons in the app header: "Load Memory" (replace local data with a Drive file's contents) and "Save Memory" (overwrite a Drive file with the app's current data).
- Both target an *existing* Drive file the user already created and shared — creating a new file isn't part of this feature.
- Registering the Google Cloud OAuth Client ID is a one-time setup step outside this codebase (documented, not automated). Configuring the eventual GitHub Pages origin for that Client ID is future work, out of scope here — this only needs to work for local development (`http://localhost:3000`) for now.

## Data schema

```ts
interface MemorySnapshot {
  version: 1;
  entries: EntriesByDate;
  collections: CollectionNotes;
}
```

Save writes this whole object as the target Drive file's content. Load fetches it, does the same defensive shape check `lib/storage.ts`/`lib/collections-storage.ts` already use for `localStorage` (rejects if not an object, or missing `entries`/`collections`/`version`), and only on a fully successful, valid fetch does it commit the result locally — a failed or malformed load never touches existing local data.

`useEntries` and `useCollectionNotes` each gain a `replaceAll(data)` setter alongside their existing granular mutators (`addEntry`, `toggleDone`, etc.). It overwrites the whole in-memory blob in one call, which flows through each hook's existing "save on every change" effect — no new persistence code needed.

## Google Drive integration (`lib/google-drive.ts`)

- **Auth:** `getAccessToken()` lazily injects Google Identity Services' script (`accounts.google.com/gsi/client`) the first time it's called (not on every page load), then wraps `google.accounts.oauth2.initTokenClient` requesting the full Drive scope (`https://www.googleapis.com/auth/drive` — required because the narrower `drive.file` scope only covers files the app created or that went through Google's Picker widget, neither of which fits a pasted arbitrary file link). Returns a Promise resolving with an access token (reusing one already granted this session if still valid) or rejecting if the user cancels/denies.
- **File ID parsing:** `extractFileId(input: string): string` accepts a raw Drive file ID or a full share URL (`/file/d/ID/view`, `?id=ID`, etc.) via regex and returns the ID. If nothing matches, it throws synchronously *before* any network call — this is a client-side validation error, not a Drive API error, so it does not go through `console.error` (there's no real API error to log); the modal shows "That doesn't look like a valid Drive link or file ID."
- **Read:** `loadMemoryFile(fileId, token): Promise<MemorySnapshot>` — `GET https://www.googleapis.com/drive/v3/files/{fileId}?alt=media`, parses and shape-checks the JSON.
- **Write:** `saveMemoryFile(fileId, token, snapshot): Promise<void>` — `PATCH https://www.googleapis.com/upload/drive/v3/files/{fileId}?uploadType=media`, body = `JSON.stringify(snapshot)`, `Content-Type: application/json`.
- Any non-OK HTTP response or thrown error from either call rejects with the real error attached, for the modal to catch, log via `console.error(error)`, and show its generic message for.

## The modal (`MemorySyncModal`)

One reusable component (not two), props: `{ mode: "load" | "save"; open: boolean; onOpenChange: (open: boolean) => void; onConfirm: (url: string) => Promise<void> }`. Built on a proper Dialog primitive (adding shadcn's `dialog` — nothing accessible/focus-trapped exists in this codebase yet; `Popover` isn't appropriate for a blocking modal).

States:
- **Idle:** blank URL input (never pre-filled — always starts empty, even if you just used it) + a Confirm button, disabled while the input is empty.
- **Loading:** entered on Confirm. Input and button disabled, a spinner + "Loading..." text shown. The dialog cannot be dismissed (no ESC, no overlay-click-to-close) in this state — there's no clean way to cancel an in-flight `fetch`.
- **Error:** the Confirm button and the input's border both switch to this app's existing alert red (`#b91c1c`, reusing the jump-counter feature's color instead of introducing a new one), regardless of what caused the error. The message text underneath depends on the cause: a synchronous `extractFileId` validation failure shows "That doesn't look like a valid Drive link or file ID." with nothing sent to `console.error` (there's no real API error to log); any other failure (auth, network, Drive API) shows the generic "Something went wrong. Check the console for details." and the real error is logged via `console.error(error)`. Input and Confirm re-enable either way, so the URL can be corrected and retried in the same dialog.
- **Success:** no in-modal state — the dialog closes immediately. The result cue is the calling button's job, not the modal's.

`onConfirm` (owned by each trigger button, not the modal) does the real work: trigger sign-in via `getAccessToken()` if needed → `extractFileId` → `loadMemoryFile`/`saveMemoryFile` → for Load, call the relevant hook's `replaceAll(...)` only after the fetch fully succeeds.

## Trigger buttons & success cue

"Load Memory" and "Save Memory" render in `ContentHeader`'s `actions` slot (freed up when the calendar/month-jump button moved into each pane's own label row). Each button owns local state `status: "idle" | "success"` and renders its own `MemorySyncModal` configured for its mode.

On success, `status` becomes `"success"` for 3000ms (`setTimeout`), then reverts to `"idle"`. While in that state: the button's background turns green (`#16a34a` — a new literal color, since the app has no existing success token; a deliberate one-off exception to the monochrome palette, same precedent as the jump-counter's red/purple), and its icon+label content swaps to a checkmark using the same `AnimatePresence` + vertical-slide-variant pattern already used for the header's Monthly/Collections title swap (`titleSlideVariants` in `app/page.tsx`) — the checkmark slides in as the old content slides out, and the reverse on revert, rather than an instant snap or a plain fade.

Error gets no button-level cue — the modal's own red state already communicates that, and it stays open for retry, so there's nothing left to show once it closes.

## Files

**New:**
- `lib/google-drive.ts` — auth, file ID parsing, read/write functions.
- `components/memory-sync-modal.tsx` — the reusable modal.
- `components/ui/dialog.tsx` — shadcn Dialog primitive (added via `npx shadcn@latest add dialog`).

**Modified:**
- `hooks/use-entries.ts` — add `replaceAll(data: EntriesByDate)`.
- `hooks/use-collection-notes.ts` — add `replaceAll(data: CollectionNotes)`.
- `app/page.tsx` — render the two trigger buttons (with their success-cue state/animation) in `ContentHeader`'s `actions` slot, wired to `entries.replaceAll` / `collectionNotes.replaceAll` and the current in-memory snapshot for Save.

## Testing

- `extractFileId` is pure — unit-tested with vitest across share-link formats, a raw ID, and invalid input (throws).
- The modal's state machine (idle → loading → error → retry; disabled states; red styling) is verified with Playwright, but by mocking `lib/google-drive.ts`'s exported functions to force a success or failure deterministically — not by hitting real Google APIs.
- The real end-to-end path (actual Google sign-in popup, an actual Drive file, a real save/load round-trip) cannot be scripted or automated — it requires real OAuth consent with a real Google account. This is manual verification the user will do themselves, not covered by any automated test in this plan.

## Out of scope

- Creating a new Drive file — both operations target a file that already exists.
- Any GitHub Pages / static-export deployment configuration, or registering that eventual origin with the OAuth Client ID.
- Remembering/persisting the last-used URL — the input is always blank.
- Any success or error cue beyond the specified 3-second green checkmark (success) and in-modal red state (error) — e.g. no toast notifications, no persistent history/log of past syncs.
- Sign-out / disconnecting the Google account from within the app.

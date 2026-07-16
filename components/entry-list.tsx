"use client";

import { useState, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";
import { formatDayLabel, formatTime, fromISODate } from "@/lib/date";
import type { Entry } from "@/lib/entries";
import { EntryGlyph } from "@/components/entry-glyph";
import { EntryRowActions } from "@/components/monthly-daily/entry-row-actions";

interface EntryListProps {
  date: Date;
  entries: Entry[];
  onToggleDone: (id: string) => void;
  onUpdateText: (id: string, text: string) => void;
  onUpdateTime: (id: string, time: string | undefined) => void;
  onMigrate: (id: string, toDate: Date) => void;
  onDelete: (id: string) => void;
  onJumpToEntry: (date: Date) => void;
}

export function EntryList({
  date,
  entries,
  onToggleDone,
  onUpdateText,
  onUpdateTime,
  onMigrate,
  onDelete,
  onJumpToEntry,
}: EntryListProps) {
  return (
    <ul className="flex flex-col gap-1">
      {entries.map((entry) => (
        <EntryRow
          key={entry.id}
          date={date}
          entry={entry}
          onToggleDone={() => onToggleDone(entry.id)}
          onUpdateText={(text) => onUpdateText(entry.id, text)}
          onUpdateTime={(time) => onUpdateTime(entry.id, time)}
          onMigrate={onMigrate}
          onDelete={onDelete}
          onJumpToEntry={onJumpToEntry}
        />
      ))}
    </ul>
  );
}

interface EntryRowProps {
  date: Date;
  entry: Entry;
  onToggleDone: () => void;
  onUpdateText: (text: string) => void;
  onUpdateTime: (time: string | undefined) => void;
  onMigrate: (id: string, toDate: Date) => void;
  onDelete: (id: string) => void;
  onJumpToEntry: (date: Date) => void;
}

function EntryRow({
  date,
  entry,
  onToggleDone,
  onUpdateText,
  onUpdateTime,
  onMigrate,
  onDelete,
  onJumpToEntry,
}: EntryRowProps) {
  const [editing, setEditing] = useState(false);
  const [draftText, setDraftText] = useState(entry.text);
  const [draftTime, setDraftTime] = useState(entry.time ?? "");
  const editable = entry.status !== "migrated";
  const jumpCount = entry.status === "migrated" ? 0 : (entry.jumpCount ?? 0);
  const alert = jumpCount >= 4;
  const migratedToDate = entry.migratedToDate;

  function commit() {
    const trimmed = draftText.trim();
    if (trimmed) onUpdateText(trimmed);
    onUpdateTime(draftTime || undefined);
    setEditing(false);
  }

  function cancel() {
    setDraftText(entry.text);
    setDraftTime(entry.time ?? "");
    setEditing(false);
  }

  function handleFieldKeyDown(event: KeyboardEvent) {
    if (event.key === "Enter" && event.ctrlKey) {
      event.preventDefault();
      commit();
    }
    if (event.key === "Escape") {
      cancel();
    }
  }

  return (
    <li
      className={cn(
        "group relative flex items-center gap-2 rounded-md px-1 py-0.5",
        alert && "bg-[#b91c1c]"
      )}
    >
      <EntryGlyph entry={entry} onToggleDone={onToggleDone} />
      {editing ? (
        <span
          className="flex min-w-0 flex-1 items-center gap-2 pr-[60px]"
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node)) {
              commit();
            }
          }}
        >
          <textarea
            autoFocus
            rows={1}
            value={draftText}
            onChange={(event) => setDraftText(event.target.value)}
            onKeyDown={handleFieldKeyDown}
            className="max-w-full min-w-0 resize-none border-none bg-transparent outline-none [field-sizing:content]"
          />
          <input
            type="time"
            value={draftTime}
            onChange={(event) => setDraftTime(event.target.value)}
            onKeyDown={handleFieldKeyDown}
            className={cn(
              "shrink-0 rounded-md border border-border bg-transparent px-1 py-0.5 text-[11px] text-text-tertiary",
              alert && "border-white text-white"
            )}
          />
        </span>
      ) : (
        <span
          role="button"
          tabIndex={editable ? 0 : -1}
          onDoubleClick={() => {
            if (!editable) return;
            setDraftText(entry.text);
            setDraftTime(entry.time ?? "");
            setEditing(true);
          }}
          className={cn(
            "min-w-0 flex-1 whitespace-pre-wrap break-words",
            entry.status === "done" && "text-muted-foreground line-through",
            editable && "cursor-text",
            alert && "text-white"
          )}
        >
          {entry.text}
          {entry.time && (
            <span className={cn("ml-2 text-text-tertiary", alert && "text-white")}>
              {formatTime(entry.time)}
            </span>
          )}
        </span>
      )}
      {entry.status === "migrated" && (
        migratedToDate ? (
          <button
            type="button"
            onClick={() => onJumpToEntry(fromISODate(migratedToDate))}
            className="text-text-tertiary underline decoration-dotted hover:text-foreground"
          >
            (migrated → {formatDayLabel(fromISODate(migratedToDate))})
          </button>
        ) : (
          <span className="text-text-tertiary">(migrated)</span>
        )
      )}
      {jumpCount > 0 && (
        <span
          aria-label={`Migrated ${jumpCount} time${jumpCount === 1 ? "" : "s"}`}
          className={cn(
            "flex size-[17px] shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white transition-transform group-hover:-translate-x-[60px]",
            alert ? "bg-[#a855f7]" : "bg-[#b91c1c]"
          )}
        >
          {jumpCount}
        </span>
      )}
      <EntryRowActions date={date} entry={entry} onMigrate={onMigrate} onDelete={onDelete} />
    </li>
  );
}

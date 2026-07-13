"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import type { EntryType, NewEntryInput } from "@/lib/entries";

interface AddEntryRowProps {
  onAdd: (input: NewEntryInput) => void;
}

const TYPE_OPTIONS: { type: EntryType; glyph: string; label: string }[] = [
  { type: "task", glyph: "•", label: "Task" },
  { type: "event", glyph: "○", label: "Event" },
  { type: "note", glyph: "—", label: "Note" },
];

export function AddEntryRow({ onAdd }: AddEntryRowProps) {
  const [expanded, setExpanded] = useState(false);
  const [type, setType] = useState<EntryType>("task");
  const [text, setText] = useState("");
  const [time, setTime] = useState("");

  function reset() {
    setExpanded(false);
    setType("task");
    setText("");
    setTime("");
  }

  function submit() {
    const trimmed = text.trim();
    if (!trimmed) {
      reset();
      return;
    }
    onAdd({ type, text: trimmed, time: time || undefined });
    reset();
  }

  if (!expanded) {
    return (
      <button
        type="button"
        onClick={() => setExpanded(true)}
        className="px-1 py-1 text-left text-text-tertiary hover:text-foreground"
      >
        + add entry
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-2 rounded-md border border-border p-2">
      <div className="flex gap-1">
        {TYPE_OPTIONS.map((option) => (
          <button
            key={option.type}
            type="button"
            onClick={() => setType(option.type)}
            aria-label={option.label}
            className={cn(
              "w-6 rounded-md py-0.5 text-center text-text-tertiary hover:bg-accent",
              type === option.type && "bg-accent font-bold text-foreground"
            )}
          >
            {option.glyph}
          </button>
        ))}
      </div>
      <textarea
        autoFocus
        rows={1}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            submit();
          }
          if (event.key === "Escape") {
            reset();
          }
        }}
        placeholder="Entry text"
        className="w-full resize-none border-none bg-transparent outline-none placeholder:text-text-tertiary"
      />
      <div className="flex items-center justify-between">
        <input
          type="time"
          value={time}
          onChange={(event) => setTime(event.target.value)}
          className="rounded-md border border-border bg-transparent px-1 py-0.5 text-text-tertiary"
        />
        <div className="flex gap-2">
          <button type="button" onClick={reset} className="text-text-tertiary hover:text-foreground">
            Cancel
          </button>
          <button type="button" onClick={submit} className="font-bold hover:text-foreground">
            Add
          </button>
        </div>
      </div>
    </div>
  );
}

import type { Entry } from "@/lib/entries";

function glyphFor(entry: Entry): string {
  if (entry.type === "task") {
    if (entry.status === "done") return "✕";
    if (entry.status === "migrated") return ">";
    return "•";
  }
  if (entry.type === "event") return "○";
  return "—";
}

interface EntryGlyphProps {
  entry: Entry;
  onToggleDone?: () => void;
}

export function EntryGlyph({ entry, onToggleDone }: EntryGlyphProps) {
  const clickable = entry.type === "task" && entry.status !== "migrated" && onToggleDone;

  if (clickable) {
    return (
      <button
        type="button"
        onClick={onToggleDone}
        aria-label={entry.status === "done" ? "Mark as open" : "Mark as done"}
        className="inline-block w-4 shrink-0 text-center text-text-tertiary hover:text-foreground"
      >
        {glyphFor(entry)}
      </button>
    );
  }

  return (
    <span aria-hidden className="inline-block w-4 shrink-0 text-center text-text-tertiary">
      {glyphFor(entry)}
    </span>
  );
}

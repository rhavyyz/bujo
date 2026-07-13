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

export function EntryGlyph({ entry }: { entry: Entry }) {
  return (
    <span aria-hidden className="inline-block w-4 shrink-0 text-center text-text-tertiary">
      {glyphFor(entry)}
    </span>
  );
}

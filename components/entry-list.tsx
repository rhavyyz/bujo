import { cn } from "@/lib/utils";
import type { Entry } from "@/lib/entries";
import { EntryGlyph } from "@/components/entry-glyph";

export function EntryList({ entries }: { entries: Entry[] }) {
  return (
    <ul className="flex flex-col gap-1">
      {entries.map((entry) => (
        <li key={entry.id} className="flex items-baseline gap-2 px-1 py-0.5">
          <EntryGlyph entry={entry} />
          <span className={cn(entry.status === "done" && "text-muted-foreground line-through")}>
            {entry.text}
          </span>
          {entry.status === "migrated" && (
            <span className="text-text-tertiary">(migrated)</span>
          )}
        </li>
      ))}
    </ul>
  );
}

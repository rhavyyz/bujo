import { cn } from "@/lib/utils";
import { formatWeekday, toISODate } from "@/lib/date";
import type { Entry } from "@/lib/entries";
import { EntryGlyph } from "@/components/entry-glyph";

interface MonthDayRowProps {
  date: Date;
  entries: Entry[];
  active: boolean;
  onSelect: (date: Date) => void;
}

function isLowPriority(entry: Entry): boolean {
  return entry.status === "done" || entry.status === "migrated";
}

export function MonthDayRow({ date, entries, active, onSelect }: MonthDayRowProps) {
  const displayEntry = entries.find((entry) => !isLowPriority(entry)) ?? entries[0];
  const allLowPriority = displayEntry ? isLowPriority(displayEntry) : false;
  const moreCount = entries.length > 0 ? entries.length - 1 : 0;

  return (
    <button
      type="button"
      data-day={toISODate(date)}
      onClick={() => onSelect(date)}
      className={cn(
        "flex w-full items-center gap-2 rounded-md border-l-2 border-transparent px-2 py-1 text-left text-[12px] hover:bg-accent",
        active && "border-l-foreground bg-accent font-bold"
      )}
    >
      <span className="w-11 shrink-0 text-text-tertiary">
        {date.getDate()} {formatWeekday(date)}
      </span>
      {displayEntry ? (
        <span className="flex min-w-0 items-center gap-1">
          <EntryGlyph entry={displayEntry} />
          <span className={cn("truncate", allLowPriority && "text-text-tertiary")}>
            {displayEntry.text}
          </span>
          {moreCount > 0 && (
            <span className="shrink-0 text-text-tertiary">+{moreCount} more</span>
          )}
        </span>
      ) : (
        <span className="text-text-tertiary">no entries</span>
      )}
    </button>
  );
}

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

export function MonthDayRow({ date, entries, active, onSelect }: MonthDayRowProps) {
  const [firstEntry, ...rest] = entries;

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
      {firstEntry ? (
        <span className="flex min-w-0 items-center gap-1">
          <EntryGlyph entry={firstEntry} />
          <span className="truncate">{firstEntry.text}</span>
          {rest.length > 0 && (
            <span className="shrink-0 text-text-tertiary">+{rest.length} more</span>
          )}
        </span>
      ) : (
        <span className="text-text-tertiary">no entries</span>
      )}
    </button>
  );
}

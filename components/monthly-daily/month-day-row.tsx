import { cn } from "@/lib/utils";
import { formatWeekday, toISODate } from "@/lib/date";
import type { Entry } from "@/lib/entries";
import { EntryGlyph } from "@/components/entry-glyph";

interface MonthDayRowProps {
  date: Date;
  entries: Entry[];
  active: boolean;
  isToday: boolean;
  onSelect: (date: Date) => void;
}

function isLowPriority(entry: Entry): boolean {
  return entry.status === "done" || entry.status === "migrated";
}

function pickDisplayEntry(entries: Entry[]): Entry | undefined {
  const candidates = entries.filter((entry) => !isLowPriority(entry));
  const pool = candidates.length > 0 ? candidates : entries;
  return pool.reduce<Entry | undefined>((best, entry) => {
    if (!best) return entry;
    return (entry.jumpCount ?? 0) > (best.jumpCount ?? 0) ? entry : best;
  }, undefined);
}

export function MonthDayRow({ date, entries, active, isToday, onSelect }: MonthDayRowProps) {
  const displayEntry = pickDisplayEntry(entries);
  const allLowPriority = displayEntry ? isLowPriority(displayEntry) : false;
  const jumpCount = displayEntry && !allLowPriority ? (displayEntry.jumpCount ?? 0) : 0;
  const alert = jumpCount >= 4;
  const moreCount = entries.length > 0 ? entries.length - 1 : 0;

  return (
    <button
      type="button"
      data-day={toISODate(date)}
      onClick={() => onSelect(date)}
      className={cn(
        "flex w-full items-center gap-2 rounded-md border-l-2 border-transparent px-2 py-1 text-left text-[12px] hover:bg-accent",
        active && "border-l-foreground bg-accent font-bold",
        alert && "bg-[#b91c1c]"
      )}
    >
      <span className={cn("w-11 shrink-0 text-text-tertiary", alert && "text-white")}>
        {date.getDate()}
        <br />
        {formatWeekday(date)}
      </span>
      {displayEntry ? (
        <span className="flex min-w-0 items-center gap-1">
          <EntryGlyph entry={displayEntry} />
          <span
            className={cn(
              "truncate",
              allLowPriority && "text-text-tertiary",
              alert && "text-white"
            )}
          >
            {displayEntry.text}
          </span>
          {jumpCount > 0 && (
            <span
              aria-label={`Migrated ${jumpCount} time${jumpCount === 1 ? "" : "s"}`}
              className={cn(
                "flex size-[17px] shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white",
                alert ? "bg-[#a855f7]" : "bg-[#b91c1c]"
              )}
            >
              {jumpCount}
            </span>
          )}
          {moreCount > 0 && (
            <span className={cn("shrink-0 text-text-tertiary", alert && "text-white")}>
              +{moreCount} more
            </span>
          )}
        </span>
      ) : (
        <span className="text-text-tertiary">no entries</span>
      )}
      {isToday && <span className="ml-auto shrink-0 text-foreground">Today</span>}
    </button>
  );
}

import { ContentHeader } from "@/components/content-header";
import { EntryList } from "@/components/entry-list";
import { todayEntries } from "@/lib/entries";

export default function TodayPage() {
  return (
    <main className="flex flex-1 flex-col overflow-hidden">
      <ContentHeader title="Today" subtitle="Fri, Jul 12" />
      <div className="flex-1 overflow-y-auto px-6 py-4">
        <EntryList entries={todayEntries} />
      </div>
    </main>
  );
}

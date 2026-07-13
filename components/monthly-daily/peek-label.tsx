import { cn } from "@/lib/utils";

interface PeekLabelProps {
  label: string;
  position: "top" | "bottom";
  onClick: () => void;
}

export function PeekLabel({ label, position, onClick }: PeekLabelProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "shrink-0 py-2 text-center text-[11px] text-text-tertiary hover:text-foreground",
        position === "top"
          ? "border-b border-dashed border-border"
          : "border-t border-dashed border-border"
      )}
    >
      {label}
    </button>
  );
}

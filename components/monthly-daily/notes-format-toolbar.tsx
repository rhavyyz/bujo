"use client";

import { Bold, Strikethrough } from "lucide-react";
import { Button } from "@/components/ui/button";

interface NotesFormatToolbarProps {
  disabled: boolean;
  onToggleBold: () => void;
  onToggleStrikethrough: () => void;
}

export function NotesFormatToolbar({
  disabled,
  onToggleBold,
  onToggleStrikethrough,
}: NotesFormatToolbarProps) {
  return (
    <div className="mb-2 flex items-center gap-1">
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label="Bold"
        disabled={disabled}
        onClick={onToggleBold}
      >
        <Bold className="size-4" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label="Strikethrough"
        disabled={disabled}
        onClick={onToggleStrikethrough}
      >
        <Strikethrough className="size-4" />
      </Button>
    </div>
  );
}

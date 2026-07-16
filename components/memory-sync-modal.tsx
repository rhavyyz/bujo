"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type SyncState = { status: "idle" } | { status: "loading" } | { status: "error"; message: string };

interface MemorySyncModalProps {
  mode: "load" | "save";
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (url: string) => Promise<void>;
}

const TITLES: Record<MemorySyncModalProps["mode"], string> = {
  load: "Load Memory",
  save: "Save Memory",
};

export function MemorySyncModal({ mode, open, onOpenChange, onConfirm }: MemorySyncModalProps) {
  const [url, setUrl] = useState("");
  const [state, setState] = useState<SyncState>({ status: "idle" });

  function reset() {
    setUrl("");
    setState({ status: "idle" });
  }

  function handleOpenChange(next: boolean) {
    if (!next && state.status === "loading") return;
    if (!next) reset();
    onOpenChange(next);
  }

  async function handleConfirm() {
    setState({ status: "loading" });
    try {
      await onConfirm(url);
      reset();
      onOpenChange(false);
    } catch (error) {
      setState({ status: "error", message: (error as Error).message });
    }
  }

  const isLoading = state.status === "loading";
  const isError = state.status === "error";

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        onEscapeKeyDown={(event) => {
          if (isLoading) event.preventDefault();
        }}
        onPointerDownOutside={(event) => {
          if (isLoading) event.preventDefault();
        }}
      >
        <DialogTitle>{TITLES[mode]}</DialogTitle>
        <input
          type="text"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          disabled={isLoading}
          placeholder="Google Drive file URL or ID"
          className={cn(
            "mb-3 w-full rounded-md border bg-transparent px-2 py-1.5 text-sm outline-none",
            isError ? "border-[#b91c1c]" : "border-border"
          )}
        />
        {isError && <p className="mb-3 text-sm text-[#b91c1c]">{state.message}</p>}
        <Button
          type="button"
          variant="ghost"
          onClick={handleConfirm}
          disabled={url.trim().length === 0 || isLoading}
          className={cn(
            "w-full cursor-pointer font-bold bg-white text-black hover:bg-white hover:text-black dark:hover:bg-white",
            isError && "text-[#b91c1c] hover:text-[#b91c1c]"
          )}
        >
          {isLoading ? (
            <span className="flex items-center justify-center gap-2">
              <Loader2 className="size-4 animate-spin" /> Loading...
            </span>
          ) : (
            "Confirm"
          )}
        </Button>
      </DialogContent>
    </Dialog>
  );
}

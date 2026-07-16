"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MemorySyncModal } from "@/components/memory-sync-modal";
import { cn } from "@/lib/utils";

type ButtonStatus = "idle" | "success";

interface MemorySyncButtonProps {
  mode: "load" | "save";
  label: string;
  onConfirm: (url: string) => Promise<void>;
}

const contentSlideVariants = {
  enter: { y: 12, opacity: 0 },
  center: { y: 0, opacity: 1 },
  exit: { y: -12, opacity: 0 },
};

export function MemorySyncButton({ mode, label, onConfirm }: MemorySyncButtonProps) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<ButtonStatus>("idle");

  async function handleConfirm(url: string) {
    await onConfirm(url);
    setStatus("success");
    window.setTimeout(() => setStatus("idle"), 3000);
  }

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => setOpen(true)}
        className={cn(
          "min-w-28 cursor-pointer overflow-hidden bg-white text-black hover:bg-white hover:text-black dark:hover:bg-white",
          status === "success" &&
            "bg-[#16a34a] text-white hover:bg-[#16a34a] hover:text-white dark:hover:bg-[#16a34a]"
        )}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          {status === "success" ? (
            <motion.span
              key="success"
              variants={contentSlideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.4 }}
              className="inline-flex items-center"
            >
              <Check className="size-4" />
            </motion.span>
          ) : (
            <motion.span
              key="idle"
              variants={contentSlideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.4 }}
              className="inline-block"
            >
              {label}
            </motion.span>
          )}
        </AnimatePresence>
      </Button>
      <MemorySyncModal mode={mode} open={open} onOpenChange={setOpen} onConfirm={handleConfirm} />
    </>
  );
}

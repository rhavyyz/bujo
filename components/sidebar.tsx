"use client";

import { useState } from "react";
import Link from "next/link";
import {
  BookMarked,
  CalendarDays,
  CalendarRange,
  Layers,
  PanelLeft,
  SunDim,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Index", href: "#", icon: BookMarked },
  { label: "Future Log", href: "#", icon: CalendarRange },
  { label: "Monthly Log", href: "#", icon: CalendarDays },
  { label: "Today", href: "/", icon: SunDim },
  { label: "Collections", href: "#", icon: Layers },
];

export function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside
      className={cn(
        "flex h-screen shrink-0 flex-col border-r border-sidebar-border bg-sidebar transition-[width] duration-150",
        collapsed ? "w-14" : "w-56"
      )}
    >
      <div className={cn("flex h-12 items-center px-3", collapsed && "justify-center px-0")}>
        {!collapsed && <span className="font-bold text-sidebar-foreground">Bujo</span>}
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={() => setCollapsed((value) => !value)}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className={cn(
                "flex size-7 items-center justify-center rounded-md text-text-tertiary hover:bg-sidebar-accent hover:text-sidebar-foreground",
                !collapsed && "ml-auto"
              )}
            >
              <PanelLeft className="size-4" />
            </button>
          </TooltipTrigger>
          <TooltipContent side="right">{collapsed ? "Expand" : "Collapse"}</TooltipContent>
        </Tooltip>
      </div>

      <Separator className="bg-sidebar-border" />

      <ScrollArea className="flex-1">
        <nav className="flex flex-col gap-0.5 p-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = item.label === "Today";
            return (
              <Tooltip key={item.label}>
                <TooltipTrigger asChild>
                  <Link
                    href={item.href}
                    className={cn(
                      "flex items-center gap-2 rounded-md border-l-2 border-transparent px-2 py-1.5 text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground",
                      active && "border-l-sidebar-foreground bg-sidebar-accent font-bold text-sidebar-foreground",
                      collapsed && "justify-center px-0"
                    )}
                  >
                    <Icon className="size-4 shrink-0" />
                    {!collapsed && <span>{item.label}</span>}
                  </Link>
                </TooltipTrigger>
                <TooltipContent side="right">{item.label}</TooltipContent>
              </Tooltip>
            );
          })}
        </nav>
      </ScrollArea>
    </aside>
  );
}

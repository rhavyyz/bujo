"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { addMonths, formatMonthLabel, toISODate } from "@/lib/date";
import { PeekLabel } from "@/components/monthly-daily/peek-label";

interface ScrollRequest {
  token: number;
  selector: string;
}

interface MonthCarouselShellProps {
  currentMonth: Date;
  onChangeMonth: (date: Date) => void;
  children: (month: Date) => ReactNode;
  scrollRequest?: ScrollRequest;
}

const slideVariants = {
  enter: (direction: number) => ({ y: direction >= 0 ? 24 : -24, opacity: 0 }),
  center: { y: 0, opacity: 1 },
  exit: (direction: number) => ({ y: direction >= 0 ? -24 : 24, opacity: 0 }),
};

function monthIndex(date: Date): number {
  return date.getFullYear() * 12 + date.getMonth();
}

export function MonthCarouselShell({
  currentMonth,
  onChangeMonth,
  children,
  scrollRequest,
}: MonthCarouselShellProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const lockedRef = useRef(false);
  const [direction, setDirection] = useState(0);
  const [trackedMonth, setTrackedMonth] = useState(currentMonth);
  const lastHandledTokenRef = useRef(scrollRequest?.token);

  // Derive the slide direction from how currentMonth actually changed, computed
  // during render (not in an effect) so it's correct in the very same render
  // that mounts the new month's content — reading it a render late (via an
  // effect) would reintroduce the stale-direction animation bug this app hit
  // once before. A ±1 month change (this component's own scroll/peek
  // navigation, via goTo below) animates as a slide; any other change (a
  // header-triggered jump to an arbitrary month) computes direction 0, which
  // this component treats as "snap, no slide, scroll to top" — see the
  // useLayoutEffect below.
  if (monthIndex(trackedMonth) !== monthIndex(currentMonth)) {
    const diff = monthIndex(currentMonth) - monthIndex(trackedMonth);
    setDirection(diff === 1 ? 1 : diff === -1 ? -1 : 0);
    setTrackedMonth(currentMonth);
  }

  const previousMonth = addMonths(currentMonth, -1);
  const nextMonth = addMonths(currentMonth, 1);

  // Land at the far edge of the new month so scrolling feels continuous:
  // arriving from the next month (scrolled down into it) starts at its top,
  // arriving from the previous month (scrolled up into it) starts at its
  // bottom. A header-triggered jump (direction 0) also resets to the top.
  // Deliberately depends only on [currentMonth, direction] — NOT on
  // scrollRequest. scrollRequest is a fresh object every render once any
  // jump-to-day has ever fired (its selector embeds the daily log's current
  // day, which changes on every daily-pane navigation), so depending on the
  // object itself here would reset this pane's scroll to the top on every
  // unrelated daily-pane update.
  useLayoutEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    if (direction < 0) {
      el.scrollTop = el.scrollHeight - el.clientHeight;
    } else {
      el.scrollTop = 0;
    }
  }, [currentMonth, direction]);

  // Scrolls to a specific element (e.g. the day shown in the daily log) when
  // a *fresh* scrollRequest token arrives. Separate from the effect above so
  // a scrollRequest object that's merely a new reference (same token, e.g.
  // because its selector's embedded day changed) is a no-op here instead of
  // also re-triggering a month-change scroll reset.
  useLayoutEffect(() => {
    const el = contentRef.current;
    if (!el || !scrollRequest || scrollRequest.token === lastHandledTokenRef.current) return;
    lastHandledTokenRef.current = scrollRequest.token;
    const target = el.querySelector(scrollRequest.selector);
    target?.scrollIntoView({ block: "center" });
  }, [scrollRequest]);

  function goTo(delta: -1 | 1) {
    if (lockedRef.current) return;
    lockedRef.current = true;
    onChangeMonth(addMonths(currentMonth, delta));
    window.setTimeout(() => {
      lockedRef.current = false;
    }, 400);
  }

  function handleWheel(event: React.WheelEvent<HTMLDivElement>) {
    const el = contentRef.current;
    if (!el || lockedRef.current) return;

    const atTop = el.scrollTop <= 0;
    const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 1;

    if (event.deltaY < 0 && atTop) {
      event.preventDefault();
      goTo(-1);
    } else if (event.deltaY > 0 && atBottom) {
      event.preventDefault();
      goTo(1);
    }
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden border-r border-border">
      <PeekLabel
        position="top"
        label={`↑ ${formatMonthLabel(previousMonth)}`}
        onClick={() => goTo(-1)}
      />
      <div ref={contentRef} onWheel={handleWheel} className="flex-1 overflow-y-auto px-4 py-3">
        <AnimatePresence initial={false} custom={direction} mode="popLayout">
          <motion.div
            key={toISODate(currentMonth)}
            custom={direction}
            variants={slideVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.2 }}
            className="flex h-full flex-col"
          >
            {children(currentMonth)}
          </motion.div>
        </AnimatePresence>
      </div>
      <PeekLabel
        position="bottom"
        label={`↓ ${formatMonthLabel(nextMonth)}`}
        onClick={() => goTo(1)}
      />
    </div>
  );
}

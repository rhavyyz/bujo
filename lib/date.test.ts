import { describe, expect, it } from "vitest";
import {
  addDays,
  addMonths,
  formatDayLabel,
  formatMonthLabel,
  formatTime,
  formatWeekday,
  getCalendarWeeks,
  getMonthDays,
  isSameDay,
  toISODate,
  toMonthKey,
} from "./date";

describe("toISODate", () => {
  it("formats a date as YYYY-MM-DD with zero-padding", () => {
    expect(toISODate(new Date(2026, 0, 5))).toBe("2026-01-05");
  });

  it("pads single-digit months and days", () => {
    expect(toISODate(new Date(2026, 6, 12))).toBe("2026-07-12");
  });
});

describe("addDays", () => {
  it("adds positive days within the same month", () => {
    expect(toISODate(addDays(new Date(2026, 6, 12), 3))).toBe("2026-07-15");
  });

  it("subtracts days crossing a month boundary", () => {
    expect(toISODate(addDays(new Date(2026, 6, 1), -1))).toBe("2026-06-30");
  });
});

describe("addMonths", () => {
  it("returns the first day of the target month regardless of the input day", () => {
    expect(toISODate(addMonths(new Date(2026, 0, 31), 1))).toBe("2026-02-01");
  });

  it("wraps across a year boundary", () => {
    expect(toISODate(addMonths(new Date(2026, 11, 15), 1))).toBe("2027-01-01");
  });
});

describe("getMonthDays", () => {
  it("returns 31 days for July", () => {
    expect(getMonthDays(2026, 6)).toHaveLength(31);
  });

  it("returns 28 days for February in a non-leap year", () => {
    expect(getMonthDays(2026, 1)).toHaveLength(28);
  });

  it("returns 29 days for February in a leap year", () => {
    expect(getMonthDays(2024, 1)).toHaveLength(29);
  });
});

describe("isSameDay", () => {
  it("is true for the same calendar day at different times", () => {
    expect(isSameDay(new Date(2026, 6, 12, 1), new Date(2026, 6, 12, 23))).toBe(true);
  });

  it("is false for different calendar days", () => {
    expect(isSameDay(new Date(2026, 6, 12), new Date(2026, 6, 13))).toBe(false);
  });
});

describe("formatWeekday", () => {
  it("formats the short weekday name", () => {
    expect(formatWeekday(new Date(2026, 6, 12))).toBe("Sun");
  });
});

describe("formatDayLabel", () => {
  it("formats as 'Weekday, Mon D'", () => {
    expect(formatDayLabel(new Date(2026, 6, 12))).toBe("Sun, Jul 12");
  });
});

describe("formatMonthLabel", () => {
  it("formats as 'Month YYYY'", () => {
    expect(formatMonthLabel(new Date(2026, 6, 1))).toBe("July 2026");
  });
});

describe("getCalendarWeeks", () => {
  it("pads the first week with leading nulls up to the month's starting weekday", () => {
    const weeks = getCalendarWeeks(2026, 6); // July 2026 starts on a Wednesday
    expect(weeks[0]).toEqual([
      null,
      null,
      null,
      new Date(2026, 6, 1),
      new Date(2026, 6, 2),
      new Date(2026, 6, 3),
      new Date(2026, 6, 4),
    ]);
  });

  it("pads the last week with trailing nulls after the month's last day", () => {
    const weeks = getCalendarWeeks(2026, 6);
    const lastWeek = weeks[weeks.length - 1];
    expect(lastWeek).toEqual([
      new Date(2026, 6, 26),
      new Date(2026, 6, 27),
      new Date(2026, 6, 28),
      new Date(2026, 6, 29),
      new Date(2026, 6, 30),
      new Date(2026, 6, 31),
      null,
    ]);
  });

  it("every week has exactly 7 cells", () => {
    const weeks = getCalendarWeeks(2026, 6);
    expect(weeks.every((week) => week.length === 7)).toBe(true);
  });

  it("contains every day of the month exactly once", () => {
    const weeks = getCalendarWeeks(2026, 6);
    const flat = weeks.flat().filter((cell): cell is Date => cell !== null);
    expect(flat).toHaveLength(31);
  });
});

describe("formatTime", () => {
  it("formats a morning time", () => {
    expect(formatTime("09:05")).toBe("9:05 AM");
  });

  it("formats midnight as 12 AM", () => {
    expect(formatTime("00:00")).toBe("12:00 AM");
  });

  it("formats noon as 12 PM", () => {
    expect(formatTime("12:00")).toBe("12:00 PM");
  });

  it("formats an afternoon time", () => {
    expect(formatTime("13:30")).toBe("1:30 PM");
  });

  it("formats a time just before midnight", () => {
    expect(formatTime("23:59")).toBe("11:59 PM");
  });
});

describe("toMonthKey", () => {
  it("formats a date as YYYY-MM with zero-padding", () => {
    expect(toMonthKey(new Date(2026, 0, 15))).toBe("2026-01");
  });

  it("pads single-digit months", () => {
    expect(toMonthKey(new Date(2026, 6, 1))).toBe("2026-07");
  });

  it("ignores the day of month", () => {
    expect(toMonthKey(new Date(2026, 6, 1))).toBe(toMonthKey(new Date(2026, 6, 31)));
  });
});

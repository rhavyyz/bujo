import { describe, expect, it } from "vitest";
import {
  addDays,
  addMonths,
  formatDayLabel,
  formatMonthLabel,
  formatWeekday,
  getMonthDays,
  isSameDay,
  toISODate,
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

import { describe, expect, it } from "vitest";

import {
  calendarMonthKey,
  createCalendarMonthRange,
  createDateRange,
  isInDateRange,
} from "./dates";

describe("deterministic periods", () => {
  it("creates half-open month ranges across a year boundary", () => {
    const range = createCalendarMonthRange(2026, 12, "UTC");
    expect(range.start).toBe("2026-12-01T00:00:00.000Z");
    expect(range.end).toBe("2027-01-01T00:00:00.000Z");
    expect(calendarMonthKey(2026, 12)).toBe("2026-12");
  });

  it("honors daylight-saving offset changes", () => {
    const spring = createCalendarMonthRange(2026, 3, "America/Chicago");
    const autumn = createCalendarMonthRange(2026, 11, "America/Chicago");
    expect((Date.parse(spring.end) - Date.parse(spring.start)) / 3_600_000).toBe(743);
    expect((Date.parse(autumn.end) - Date.parse(autumn.start)) / 3_600_000).toBe(721);
  });

  it("treats the end boundary as exclusive", () => {
    const range = createDateRange("2026-01-01T00:00:00.000Z", "2026-02-01T00:00:00.000Z", "UTC");
    expect(isInDateRange("2026-01-01T00:00:00.000Z", range)).toBe(true);
    expect(isInDateRange("2026-02-01T00:00:00.000Z", range)).toBe(false);
  });

  it("rejects malformed dates, reversed ranges, months, and time zones", () => {
    expect(() => createDateRange("2026-01-01", "2026-02-01T00:00:00.000Z", "UTC")).toThrow(
      /UTC instant/,
    );
    expect(() =>
      createDateRange("2026-02-01T00:00:00.000Z", "2026-01-01T00:00:00.000Z", "UTC"),
    ).toThrow(/after start/);
    expect(() => createCalendarMonthRange(2026, 13, "UTC")).toThrow(/Month/);
    expect(() => createCalendarMonthRange(2026, 1, "Not/AZone")).toThrow(/time zone/);
  });
});

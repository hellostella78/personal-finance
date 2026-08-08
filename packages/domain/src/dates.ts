import type { DateRange, UtcInstant } from "./types";

function parseUtcInstant(value: string): number {
  if (!value.endsWith("Z")) {
    throw new RangeError("Expected a UTC instant ending in Z");
  }
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString() !== value) {
    throw new RangeError(`Invalid UTC instant: ${value}`);
  }
  return timestamp;
}

export function assertIanaTimeZone(timeZone: string): void {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone }).format(0);
  } catch {
    throw new RangeError(`Invalid IANA time zone: ${timeZone}`);
  }
}

export function createDateRange(start: UtcInstant, end: UtcInstant, timeZone: string): DateRange {
  assertIanaTimeZone(timeZone);
  if (parseUtcInstant(start) >= parseUtcInstant(end)) {
    throw new RangeError("Date range end must be after start");
  }
  return Object.freeze({ start, end, timeZone });
}

function zonedParts(timestamp: number, timeZone: string): readonly number[] {
  const formatter = new Intl.DateTimeFormat("en-US-u-ca-gregory-nu-latn", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const values = new Map(formatter.formatToParts(timestamp).map((part) => [part.type, part.value]));
  const keys = ["year", "month", "day", "hour", "minute", "second"] as const;
  return keys.map((key) => {
    const value = values.get(key);
    if (value === undefined) {
      throw new RangeError(`Could not resolve ${key} in ${timeZone}`);
    }
    return Number(value);
  });
}

function localMidnightToUtc(year: number, month: number, day: number, timeZone: string): string {
  const desired = Date.UTC(year, month - 1, day, 0, 0, 0);
  let candidate = desired;
  for (let iteration = 0; iteration < 4; iteration += 1) {
    const [actualYear, actualMonth, actualDay, hour, minute, second] = zonedParts(
      candidate,
      timeZone,
    );
    if (
      actualYear === undefined ||
      actualMonth === undefined ||
      actualDay === undefined ||
      hour === undefined ||
      minute === undefined ||
      second === undefined
    ) {
      throw new RangeError(`Could not resolve local midnight in ${timeZone}`);
    }
    const represented = Date.UTC(actualYear, actualMonth - 1, actualDay, hour, minute, second);
    const adjustment = desired - represented;
    candidate += adjustment;
    if (adjustment === 0) {
      return new Date(candidate).toISOString();
    }
  }
  throw new RangeError(`Local midnight is not representable in ${timeZone}`);
}

/** Create a calendar-month range while honoring offset changes and DST. */
export function createCalendarMonthRange(year: number, month: number, timeZone: string): DateRange {
  if (!Number.isInteger(year) || year < 1 || year > 9999) {
    throw new RangeError("Year must be an integer between 1 and 9999");
  }
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new RangeError("Month must be an integer between 1 and 12");
  }
  assertIanaTimeZone(timeZone);
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  return createDateRange(
    localMidnightToUtc(year, month, 1, timeZone),
    localMidnightToUtc(nextYear, nextMonth, 1, timeZone),
    timeZone,
  );
}

export function isInDateRange(instant: UtcInstant, range: DateRange): boolean {
  const timestamp = parseUtcInstant(instant);
  return timestamp >= parseUtcInstant(range.start) && timestamp < parseUtcInstant(range.end);
}

export function calendarMonthKey(year: number, month: number): string {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    throw new RangeError("Invalid calendar month");
  }
  return `${year.toString().padStart(4, "0")}-${month.toString().padStart(2, "0")}`;
}

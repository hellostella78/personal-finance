import { describe, expect, it } from "vitest";

import {
  absoluteMoney,
  addMoney,
  assertCurrency,
  divideAndRound,
  parseDecimalMoney,
  parseMinorUnits,
  ratioBasisPoints,
  serializeMoney,
  subtractMoney,
} from "./money";

describe("exact money", () => {
  it("parses decimal text directly into integer minor units", () => {
    expect(parseDecimalMoney("12345678901234567.89", "USD").minorUnits).toBe(
      1_234_567_890_123_456_789n,
    );
    expect(parseDecimalMoney("0.5", "USD").minorUnits).toBe(50n);
    expect(parseDecimalMoney("-1.25", "USD").minorUnits).toBe(-125n);
  });

  it("rejects unsupported precision and noncanonical values instead of rounding silently", () => {
    expect(() => parseDecimalMoney("1.001", "USD")).toThrow(/at most 2/);
    expect(() => parseDecimalMoney("01.00", "USD")).toThrow(/canonical/);
    expect(() => parseMinorUnits("-0", "USD")).toThrow(/canonical/);
    expect(() => parseMinorUnits("-1", "USD", true)).toThrow(/canonical|non-negative/);
    expect(() => absoluteMoney("USD", -1n)).toThrow(/negative/);
  });

  it("rejects unsupported currencies", () => {
    expect(() => assertCurrency("EUR")).toThrow(/Unsupported currency/);
  });

  it("adds and subtracts large values without binary floating point", () => {
    const left = absoluteMoney("USD", 9_007_199_254_740_993n);
    const right = absoluteMoney("USD", 17n);
    expect(addMoney(left, right).minorUnits).toBe(9_007_199_254_741_010n);
    expect(subtractMoney(left, right).minorUnits).toBe(9_007_199_254_740_976n);
    expect(serializeMoney(left)).toEqual({ currency: "USD", minorUnits: "9007199254740993" });
  });

  it("uses explicit half-away-from-zero rounding for ratios", () => {
    expect(divideAndRound(5n, 2n)).toBe(3n);
    expect(divideAndRound(-5n, 2n)).toBe(-3n);
    expect(ratioBasisPoints(1n, 3n)).toBe(3_333n);
    expect(ratioBasisPoints(1n, 0n)).toBeNull();
    expect(() => divideAndRound(1n, 0n)).toThrow(/zero/);
  });
});

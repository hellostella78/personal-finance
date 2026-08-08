import {
  buildCalculationContext,
  buildTransaction,
  calculateSpendingSummary,
  serializeMoney,
} from "@personal-finance/domain";
import { describe, expect, it } from "vitest";

describe("web domain consumer", () => {
  it("produces the shared synthetic spending result", () => {
    const result = calculateSpendingSummary([buildTransaction()], buildCalculationContext());
    expect(serializeMoney(result.netSpending)).toEqual({ currency: "USD", minorUnits: "2500" });
  });
});

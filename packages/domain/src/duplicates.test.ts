import { describe, expect, it } from "vitest";

import { findDuplicateTransactionCandidates } from "./duplicates";
import { buildTransaction } from "./fixtures";
import { absoluteMoney } from "./money";

describe("duplicate transaction candidates", () => {
  it("scores exact source identifiers and normalized stable fields", () => {
    const candidates = findDuplicateTransactionCandidates(
      [
        buildTransaction({ id: "a", sourceTransactionId: "provider-1" }),
        buildTransaction({
          id: "b",
          source: "plaid",
          sourceTransactionId: "provider-1",
          status: "pending",
          postedAt: null,
          occurredAt: "2026-01-16T18:00:00.000Z",
        }),
      ],
      { maximumDayDifference: 2 },
    );
    expect(candidates).toHaveLength(1);
    expect(candidates[0]?.score).toBe(200);
    expect(candidates[0]?.reasons).toEqual([
      "amount",
      "source_id",
      "date",
      "description",
      "merchant",
    ]);
  });

  it("does not flag different amounts, accounts, owners, or deleted records", () => {
    const original = buildTransaction({ id: "original" });
    const candidates = findDuplicateTransactionCandidates(
      [
        original,
        buildTransaction({ id: "amount", amount: absoluteMoney("USD", 2_501n) }),
        buildTransaction({ id: "account", accountId: "another-account" }),
        buildTransaction({ id: "owner", userId: "another-user" }),
        buildTransaction({ id: "deleted", deletedAt: "2026-01-20T00:00:00.000Z" }),
      ],
      { maximumDayDifference: 2 },
    );
    expect(candidates).toEqual([]);
  });

  it("requires explicit, valid thresholds", () => {
    expect(() => findDuplicateTransactionCandidates([], { maximumDayDifference: -1 })).toThrow(
      /non-negative/,
    );
  });
});

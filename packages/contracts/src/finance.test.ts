import { describe, expect, it } from "vitest";

import {
  budgetSchema,
  dateRangeSchema,
  financialAccountSchema,
  paginationRequestSchema,
  transactionSchema,
} from "./finance";

const absoluteMoney = { currency: "USD", minorUnits: "2500" } as const;

const transaction = {
  id: "transaction-1",
  userId: "user-1",
  accountId: "account-1",
  amount: absoluteMoney,
  direction: "debit",
  status: "posted",
  kind: "standard",
  source: "manual",
  occurredAt: "2026-01-15T18:00:00.000Z",
  postedAt: "2026-01-16T18:00:00.000Z",
  deletedAt: null,
  categoryId: "category-1",
  merchantId: "merchant-1",
  originalDescription: "SYNTHETIC MARKET",
  normalizedDescription: "synthetic market",
  transferPairId: null,
  refundOfTransactionId: null,
  sourceTransactionId: null,
} as const;

describe("financial transport contracts", () => {
  it("accepts canonical transaction, account, and budget DTOs", () => {
    expect(transactionSchema.parse(transaction)).toEqual(transaction);
    expect(
      financialAccountSchema.parse({
        id: "account-1",
        userId: "user-1",
        name: "Synthetic Checking",
        type: "checking",
        balanceKind: "asset",
        source: "manual",
        currency: "USD",
        openingBalance: absoluteMoney,
        openingBalanceAsOf: "2026-01-01T06:00:00.000Z",
        status: "active",
        createdAt: "2026-01-01T00:00:00.000Z",
      }),
    ).toBeDefined();
    expect(
      budgetSchema.parse({
        id: "budget-1",
        userId: "user-1",
        categoryId: "category-1",
        month: "2026-01",
        amount: absoluteMoney,
      }),
    ).toBeDefined();
  });

  it("rejects negative absolute amounts, unsupported currency, and invalid direction", () => {
    expect(
      transactionSchema.safeParse({ ...transaction, amount: { currency: "USD", minorUnits: "-1" } })
        .success,
    ).toBe(false);
    expect(
      transactionSchema.safeParse({ ...transaction, amount: { currency: "EUR", minorUnits: "1" } })
        .success,
    ).toBe(false);
    expect(transactionSchema.safeParse({ ...transaction, direction: "outflow" }).success).toBe(
      false,
    );
  });

  it("requires explicit transfer and refund relationships", () => {
    expect(transactionSchema.safeParse({ ...transaction, kind: "transfer" }).success).toBe(false);
    expect(
      transactionSchema.safeParse({ ...transaction, kind: "refund", direction: "credit" }).success,
    ).toBe(false);
  });

  it("rejects malformed or reversed periods and bounds pagination", () => {
    expect(
      dateRangeSchema.safeParse({
        start: "2026-02-01T00:00:00.000Z",
        end: "2026-01-01T00:00:00.000Z",
        timeZone: "UTC",
      }).success,
    ).toBe(false);
    expect(
      dateRangeSchema.safeParse({
        start: "not-a-date",
        end: "2026-02-01T00:00:00.000Z",
        timeZone: "UTC",
      }).success,
    ).toBe(false);
    expect(paginationRequestSchema.parse({}).limit).toBe(25);
    expect(paginationRequestSchema.safeParse({ limit: 101 }).success).toBe(false);
    expect(
      dateRangeSchema.safeParse({
        start: "2026-01-01T00:00:00.000Z",
        end: "2026-02-01T00:00:00.000Z",
        timeZone: "Not/AZone",
      }).success,
    ).toBe(false);
  });
});

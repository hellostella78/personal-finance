import { describe, expect, it } from "vitest";

import {
  calculateAccountBalance,
  calculateBudgetStatus,
  calculateCategoryTotals,
  calculateMerchantTotals,
  calculateNetWorth,
  calculateSpendingSummary,
  compareCalendarMonths,
} from "./calculations";
import {
  buildAccount,
  buildBudget,
  buildCalculationContext,
  buildTransaction,
  SYNTHETIC_CATEGORY_ID,
  SYNTHETIC_MERCHANT_ID,
} from "./fixtures";
import { absoluteMoney } from "./money";
import { classifyTransaction, normalizeTransactionAmount } from "./transactions";
import type { Transaction } from "./types";

function scenario(): readonly Transaction[] {
  return [
    buildTransaction(),
    buildTransaction({
      id: "income",
      amount: absoluteMoney("USD", 100_000n),
      direction: "credit",
      categoryId: "category-income",
      merchantId: null,
      occurredAt: "2026-01-05T18:00:00.000Z",
    }),
    buildTransaction({
      id: "pending-expense",
      amount: absoluteMoney("USD", 1_000n),
      status: "pending",
      postedAt: null,
    }),
    buildTransaction({
      id: "transfer-debit",
      amount: absoluteMoney("USD", 5_000n),
      kind: "transfer",
      transferPairId: "transfer-credit",
      categoryId: null,
      merchantId: null,
    }),
    buildTransaction({
      id: "transfer-credit",
      accountId: "account-synthetic-savings",
      amount: absoluteMoney("USD", 5_000n),
      direction: "credit",
      kind: "transfer",
      transferPairId: "transfer-debit",
      categoryId: null,
      merchantId: null,
    }),
    buildTransaction({
      id: "refund",
      amount: absoluteMoney("USD", 500n),
      direction: "credit",
      kind: "refund",
      refundOfTransactionId: "transaction-synthetic-001",
    }),
    buildTransaction({
      id: "deleted",
      amount: absoluteMoney("USD", 999n),
      deletedAt: "2026-01-20T00:00:00.000Z",
    }),
    buildTransaction({
      id: "outside",
      amount: absoluteMoney("USD", 100n),
      occurredAt: "2026-02-01T06:00:00.000Z",
    }),
  ];
}

describe("transaction normalization and classification", () => {
  it("uses explicit debit and credit conventions", () => {
    expect(classifyTransaction(buildTransaction({ direction: "debit" }))).toBe("expense");
    expect(classifyTransaction(buildTransaction({ direction: "credit" }))).toBe("income");
    expect(
      normalizeTransactionAmount({ amount: "12.34", currency: "USD", direction: "debit" })
        .minorUnits,
    ).toBe(1_234n);
    expect(() =>
      normalizeTransactionAmount({ amount: "-12.34", currency: "USD", direction: "debit" }),
    ).toThrow(/non-negative/);
  });

  it("rejects malformed refund, transfer, and posted states", () => {
    expect(() => classifyTransaction(buildTransaction({ kind: "transfer" }))).toThrow(/paired/);
    expect(() => classifyTransaction(buildTransaction({ kind: "refund" }))).toThrow(/credit/);
    expect(() => classifyTransaction(buildTransaction({ postedAt: null }))).toThrow(/postedAt/);
  });

  it("rejects missing or inconsistent transfer pairs", () => {
    const transfer = buildTransaction({
      id: "transfer-a",
      kind: "transfer",
      transferPairId: "transfer-b",
    });
    expect(() => calculateSpendingSummary([transfer], buildCalculationContext())).toThrow(
      /Missing transfer pair/,
    );
    const invalidPair = buildTransaction({
      id: "transfer-b",
      kind: "transfer",
      transferPairId: "transfer-a",
      direction: "debit",
    });
    expect(() =>
      calculateSpendingSummary([transfer, invalidPair], buildCalculationContext()),
    ).toThrow(/Invalid transfer pair/);
  });
});

describe("spending, income, and cash flow", () => {
  it("deliberately handles refunds, transfers, pending, deleted, and outside-period items", () => {
    const result = calculateSpendingSummary(scenario(), buildCalculationContext());
    expect(result.spending.minorUnits).toBe(2_500n);
    expect(result.refunds.minorUnits).toBe(500n);
    expect(result.netSpending.minorUnits).toBe(2_000n);
    expect(result.income.minorUnits).toBe(100_000n);
    expect(result.netCashFlow.minorUnits).toBe(98_000n);
    expect(result.trace.excluded).toEqual({
      deleted: 1,
      outsidePeriod: 1,
      pending: 1,
      transfer: 2,
      unrelatedRefund: 0,
    });
  });

  it("includes pending items only under an explicit include policy", () => {
    const result = calculateSpendingSummary(
      scenario(),
      buildCalculationContext({ pendingPolicy: "include" }),
    );
    expect(result.netSpending.minorUnits).toBe(3_000n);
    expect(result.trace.excluded.pending).toBe(0);
  });

  it("returns exact zeros for an empty dataset", () => {
    const result = calculateSpendingSummary([], buildCalculationContext());
    expect(result.netSpending.minorUnits).toBe(0n);
    expect(result.income.minorUnits).toBe(0n);
    expect(result.trace.includedTransactionIds).toEqual([]);
  });
});

describe("aggregations and invariants", () => {
  it("aggregates category and merchant spending net of refunds", () => {
    const categories = calculateCategoryTotals(scenario(), buildCalculationContext());
    const merchants = calculateMerchantTotals(scenario(), buildCalculationContext());
    expect(categories.totals).toEqual([
      expect.objectContaining({
        key: SYNTHETIC_CATEGORY_ID,
        amount: expect.objectContaining({ minorUnits: 2_000n }),
      }),
    ]);
    expect(merchants.totals).toEqual([
      expect.objectContaining({
        key: SYNTHETIC_MERCHANT_ID,
        amount: expect.objectContaining({ minorUnits: 2_000n }),
      }),
    ]);
  });

  it("attributes a linked refund to the original category and merchant", () => {
    const original = buildTransaction({
      id: "original-expense",
      categoryId: "original-category",
      merchantId: "original-merchant",
    });
    const refund = buildTransaction({
      id: "linked-refund",
      amount: absoluteMoney("USD", 500n),
      direction: "credit",
      kind: "refund",
      refundOfTransactionId: original.id,
      categoryId: "different-category",
      merchantId: "different-merchant",
    });
    expect(
      calculateCategoryTotals([original, refund], buildCalculationContext()).totals[0]?.key,
    ).toBe("original-category");
    expect(
      calculateMerchantTotals([original, refund], buildCalculationContext()).totals[0]?.key,
    ).toBe("original-merchant");
  });

  it("reconciles category totals to spending for varied synthetic inputs", () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const transactions = Array.from({ length: 12 }, (_, index) =>
        buildTransaction({
          id: `invariant-${seed}-${index}`,
          amount: absoluteMoney("USD", BigInt(seed * 100 + index)),
          categoryId: `category-${index % 3}`,
          merchantId: `merchant-${index % 4}`,
        }),
      );
      const summary = calculateSpendingSummary(transactions, buildCalculationContext());
      const categories = calculateCategoryTotals(transactions, buildCalculationContext());
      const reconciled = categories.totals.reduce(
        (total, group) => total + group.amount.minorUnits,
        0n,
      );
      expect(reconciled).toBe(summary.netSpending.minorUnits);
    }
  });

  it("proves transfer pairs do not change spending totals", () => {
    const transferPair = scenario().filter(({ kind }) => kind === "transfer");
    expect(
      calculateSpendingSummary(transferPair, buildCalculationContext()).netSpending.minorUnits,
    ).toBe(0n);
  });
});

describe("balances and net worth", () => {
  it("applies debits and credits according to asset and liability balance kind", () => {
    const asset = calculateAccountBalance(buildAccount(), scenario(), buildCalculationContext());
    expect(asset.balance.minorUnits).toBe(193_000n);

    const liabilityAccount = buildAccount({
      id: "liability",
      type: "credit_card",
      balanceKind: "liability",
      openingBalance: absoluteMoney("USD", 50_000n),
    });
    const liabilityTransactions = [
      buildTransaction({
        id: "purchase",
        accountId: "liability",
        amount: absoluteMoney("USD", 2_000n),
      }),
      buildTransaction({
        id: "payment",
        accountId: "liability",
        amount: absoluteMoney("USD", 1_000n),
        direction: "credit",
      }),
    ];
    expect(
      calculateAccountBalance(liabilityAccount, liabilityTransactions, buildCalculationContext())
        .balance.minorUnits,
    ).toBe(51_000n);
    const netWorth = calculateNetWorth(
      [buildAccount(), liabilityAccount],
      [...scenario(), ...liabilityTransactions],
      buildCalculationContext(),
    );
    expect(netWorth.assets.minorUnits).toBe(193_000n);
    expect(netWorth.liabilities.minorUnits).toBe(51_000n);
    expect(netWorth.netWorth.minorUnits).toBe(142_000n);
  });

  it("rejects an opening balance applied to the wrong period", () => {
    expect(() =>
      calculateAccountBalance(
        buildAccount({ openingBalanceAsOf: "2025-12-01T06:00:00.000Z" }),
        [],
        buildCalculationContext(),
      ),
    ).toThrow(/period start/);
  });
});

describe("budgets and period comparisons", () => {
  it("calculates actual, remaining, variance, and utilization", () => {
    const status = calculateBudgetStatus(
      buildBudget({ amount: absoluteMoney("USD", 5_000n) }),
      scenario(),
      buildCalculationContext(),
    );
    expect(status.actual.minorUnits).toBe(2_000n);
    expect(status.remaining.minorUnits).toBe(3_000n);
    expect(status.variance.minorUnits).toBe(-3_000n);
    expect(status.utilizationBasisPoints).toBe(4_000n);
    expect(status.state).toBe("on_track");
  });

  it("represents zero budgets explicitly and supports over-budget results", () => {
    const zero = calculateBudgetStatus(
      buildBudget({ amount: absoluteMoney("USD", 0n) }),
      scenario(),
      buildCalculationContext(),
    );
    expect(zero.utilizationBasisPoints).toBeNull();
    expect(zero.state).toBe("no_budget");
    const over = calculateBudgetStatus(
      buildBudget({ amount: absoluteMoney("USD", 1_000n) }),
      scenario(),
      buildCalculationContext(),
    );
    expect(over.state).toBe("over_budget");
    expect(over.utilizationBasisPoints).toBe(20_000n);
  });

  it("compares calendar months with explicit periods and version metadata", () => {
    const transactions = [
      buildTransaction({
        id: "december",
        amount: absoluteMoney("USD", 1_000n),
        occurredAt: "2025-12-15T18:00:00.000Z",
      }),
      buildTransaction({
        id: "january",
        amount: absoluteMoney("USD", 2_000n),
        occurredAt: "2026-01-15T18:00:00.000Z",
      }),
    ];
    const comparison = compareCalendarMonths(transactions, {
      currentYear: 2026,
      currentMonth: 1,
      previousYear: 2025,
      previousMonth: 12,
      timeZone: "America/Chicago",
      currency: "USD",
      pendingPolicy: "exclude",
      calculatorVersion: "finance-core-v1",
    });
    expect(comparison.spendingChange.minorUnits).toBe(1_000n);
    expect(comparison.spendingChangeBasisPoints).toBe(10_000n);
    expect(comparison.current.trace.period.timeZone).toBe("America/Chicago");
  });
});

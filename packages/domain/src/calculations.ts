import { createCalendarMonthRange, createDateRange } from "./dates";
import {
  addMoney,
  assertCurrency,
  money,
  ratioBasisPoints,
  subtractMoney,
  zeroMoney,
} from "./money";
import { classifyTransaction, normalizeTransaction } from "./transactions";
import type {
  AccountBalanceResult,
  AggregationResult,
  Budget,
  BudgetStatus,
  CalculationContext,
  CalculationTrace,
  Currency,
  DateRange,
  EntityId,
  ExclusionCounts,
  FinancialAccount,
  GroupTotal,
  Money,
  NetWorthResult,
  PeriodComparison,
  SpendingSummary,
  Transaction,
  TransactionClassification,
} from "./types";

interface IncludedTransaction {
  readonly transaction: Transaction;
  readonly classification: TransactionClassification;
}

interface AnalyzedTransactions {
  readonly included: readonly IncludedTransaction[];
  readonly trace: CalculationTrace;
}

function assertCalculationContext(context: CalculationContext): void {
  assertCurrency(context.currency);
  createDateRange(context.period.start, context.period.end, context.period.timeZone);
  if (context.pendingPolicy !== "exclude" && context.pendingPolicy !== "include") {
    throw new RangeError("Invalid pending policy");
  }
  if (context.calculatorVersion.trim() === "") {
    throw new RangeError("Calculator version is required");
  }
}

function emptyExclusions(): ExclusionCounts {
  return { deleted: 0, outsidePeriod: 0, pending: 0, transfer: 0, unrelatedRefund: 0 };
}

function increment(counts: ExclusionCounts, key: keyof ExclusionCounts): ExclusionCounts {
  return { ...counts, [key]: counts[key] + 1 };
}

function assertTransactionRelationships(transactions: readonly Transaction[]): void {
  const byId = new Map<string, Transaction>();
  for (const transaction of transactions) {
    if (byId.has(transaction.id)) {
      throw new RangeError(`Duplicate transaction identifier: ${transaction.id}`);
    }
    byId.set(transaction.id, transaction);
  }
  for (const transaction of transactions) {
    if (transaction.kind === "transfer" && transaction.transferPairId !== null) {
      const pair = byId.get(transaction.transferPairId);
      if (pair === undefined) {
        throw new RangeError(`Missing transfer pair: ${transaction.transferPairId}`);
      }
      if (
        pair.kind !== "transfer" ||
        pair.transferPairId !== transaction.id ||
        pair.userId !== transaction.userId ||
        pair.amount.currency !== transaction.amount.currency ||
        pair.amount.minorUnits !== transaction.amount.minorUnits ||
        pair.direction === transaction.direction
      ) {
        throw new RangeError(`Invalid transfer pair: ${transaction.id}`);
      }
    }
    if (transaction.kind === "refund" && transaction.refundOfTransactionId !== null) {
      const original = byId.get(transaction.refundOfTransactionId);
      if (
        original !== undefined &&
        (original.userId !== transaction.userId ||
          original.amount.currency !== transaction.amount.currency ||
          original.kind !== "standard" ||
          original.direction !== "debit")
      ) {
        throw new RangeError(`Invalid refund relationship: ${transaction.id}`);
      }
    }
  }
}

function traceFrom(
  context: CalculationContext,
  includedTransactionIds: readonly EntityId[],
  excluded: ExclusionCounts,
): CalculationTrace {
  assertCalculationContext(context);
  return Object.freeze({
    calculatorVersion: context.calculatorVersion,
    currency: context.currency,
    period: context.period,
    pendingPolicy: context.pendingPolicy,
    includedTransactionIds: Object.freeze([...includedTransactionIds].sort()),
    excluded: Object.freeze(excluded),
  });
}

function analyzeForIncomeAndSpending(
  transactions: readonly Transaction[],
  context: CalculationContext,
): AnalyzedTransactions {
  assertCalculationContext(context);
  assertTransactionRelationships(transactions);
  const included: IncludedTransaction[] = [];
  let excluded = emptyExclusions();
  for (const transaction of transactions) {
    const normalized = normalizeTransaction(transaction, context);
    if (normalized.deleted) {
      excluded = increment(excluded, "deleted");
      continue;
    }
    if (!normalized.inPeriod) {
      excluded = increment(excluded, "outsidePeriod");
      continue;
    }
    if (normalized.status === "pending" && context.pendingPolicy === "exclude") {
      excluded = increment(excluded, "pending");
      continue;
    }
    const classification = classifyTransaction(transaction);
    if (classification === "transfer") {
      excluded = increment(excluded, "transfer");
      continue;
    }
    if (classification === "refund" && transaction.refundOfTransactionId === null) {
      excluded = increment(excluded, "unrelatedRefund");
      continue;
    }
    included.push({ transaction, classification });
  }
  return {
    included,
    trace: traceFrom(
      context,
      included.map(({ transaction }) => transaction.id),
      excluded,
    ),
  };
}

/** Calculate gross spending, refunds, income, net spending, and net cash flow. */
export function calculateSpendingSummary(
  transactions: readonly Transaction[],
  context: CalculationContext,
): SpendingSummary {
  const analysis = analyzeForIncomeAndSpending(transactions, context);
  let spending = zeroMoney(context.currency);
  let refunds = zeroMoney(context.currency);
  let income = zeroMoney(context.currency);
  for (const item of analysis.included) {
    if (item.classification === "expense") {
      spending = addMoney(spending, item.transaction.amount);
    } else if (item.classification === "refund") {
      refunds = addMoney(refunds, item.transaction.amount);
    } else if (item.classification === "income") {
      income = addMoney(income, item.transaction.amount);
    }
  }
  const netSpending = subtractMoney(spending, refunds);
  return Object.freeze({
    spending,
    refunds,
    netSpending,
    income,
    netCashFlow: subtractMoney(income, netSpending),
    trace: analysis.trace,
  });
}

export const calculateSpendingTotals = calculateSpendingSummary;
export const calculateCashFlow = calculateSpendingSummary;

function aggregateSpending(
  transactions: readonly Transaction[],
  context: CalculationContext,
  keyOf: (transaction: Transaction) => EntityId | "uncategorized" | "unknown_merchant",
): AggregationResult {
  const analysis = analyzeForIncomeAndSpending(transactions, context);
  const transactionsById = new Map(
    transactions.map((transaction) => [transaction.id, transaction]),
  );
  const groups = new Map<string, { amount: Money; transactionIds: EntityId[] }>();
  for (const item of analysis.included) {
    if (item.classification === "income") continue;
    const originalTransaction =
      item.classification === "refund" && item.transaction.refundOfTransactionId !== null
        ? transactionsById.get(item.transaction.refundOfTransactionId)
        : undefined;
    const key = keyOf(originalTransaction ?? item.transaction);
    const existing = groups.get(key) ?? { amount: zeroMoney(context.currency), transactionIds: [] };
    const amount =
      item.classification === "refund"
        ? subtractMoney(existing.amount, item.transaction.amount)
        : addMoney(existing.amount, item.transaction.amount);
    groups.set(key, { amount, transactionIds: [...existing.transactionIds, item.transaction.id] });
  }
  const totals: GroupTotal[] = [...groups.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, value]) => ({
      key,
      amount: value.amount,
      transactionIds: Object.freeze([...value.transactionIds].sort()),
    }));
  return Object.freeze({ totals: Object.freeze(totals), trace: analysis.trace });
}

export function calculateCategoryTotals(
  transactions: readonly Transaction[],
  context: CalculationContext,
): AggregationResult {
  return aggregateSpending(
    transactions,
    context,
    (transaction) => transaction.categoryId ?? "uncategorized",
  );
}

export function calculateMerchantTotals(
  transactions: readonly Transaction[],
  context: CalculationContext,
): AggregationResult {
  return aggregateSpending(
    transactions,
    context,
    (transaction) => transaction.merchantId ?? "unknown_merchant",
  );
}

function analyzeForBalance(
  transactions: readonly Transaction[],
  context: CalculationContext,
): { readonly transactions: readonly Transaction[]; readonly trace: CalculationTrace } {
  assertCalculationContext(context);
  const included: Transaction[] = [];
  let excluded = emptyExclusions();
  for (const transaction of transactions) {
    const normalized = normalizeTransaction(transaction, context);
    if (normalized.deleted) {
      excluded = increment(excluded, "deleted");
    } else if (!normalized.inPeriod) {
      excluded = increment(excluded, "outsidePeriod");
    } else if (normalized.status === "pending" && context.pendingPolicy === "exclude") {
      excluded = increment(excluded, "pending");
    } else {
      included.push(transaction);
    }
  }
  return {
    transactions: included,
    trace: traceFrom(
      context,
      included.map((transaction) => transaction.id),
      excluded,
    ),
  };
}

/**
 * Calculate an account balance from an explicit opening balance. Debits reduce
 * assets and increase liabilities; credits do the inverse.
 */
export function calculateAccountBalance(
  account: FinancialAccount,
  transactions: readonly Transaction[],
  context: CalculationContext,
): AccountBalanceResult {
  if (
    account.currency !== context.currency ||
    account.openingBalance.currency !== context.currency
  ) {
    throw new RangeError("Cross-currency calculations are not supported");
  }
  if (account.openingBalanceAsOf !== context.period.start) {
    throw new RangeError(
      "Account opening balance must be effective at the calculation period start",
    );
  }
  const relevant = transactions.filter((transaction) => transaction.accountId === account.id);
  const analysis = analyzeForBalance(relevant, context);
  let balance = money(account.currency, account.openingBalance.minorUnits);
  for (const transaction of analysis.transactions) {
    const debitDelta =
      account.balanceKind === "asset"
        ? -transaction.amount.minorUnits
        : transaction.amount.minorUnits;
    const delta = transaction.direction === "debit" ? debitDelta : -debitDelta;
    balance = money(account.currency, balance.minorUnits + delta);
  }
  return Object.freeze({ accountId: account.id, balance, trace: analysis.trace });
}

export function calculateNetWorth(
  accounts: readonly FinancialAccount[],
  transactions: readonly Transaction[],
  context: CalculationContext,
): NetWorthResult {
  const accountBalances = accounts.map((account) =>
    calculateAccountBalance(account, transactions, context),
  );
  let assets = zeroMoney(context.currency);
  let liabilities = zeroMoney(context.currency);
  for (const result of accountBalances) {
    const account = accounts.find(({ id }) => id === result.accountId);
    if (account?.balanceKind === "asset") assets = addMoney(assets, result.balance);
    else liabilities = addMoney(liabilities, result.balance);
  }
  return Object.freeze({
    assets,
    liabilities,
    netWorth: subtractMoney(assets, liabilities),
    accountBalances: Object.freeze(accountBalances),
  });
}

export function calculateBudgetStatus(
  budget: Budget,
  transactions: readonly Transaction[],
  context: CalculationContext,
): BudgetStatus {
  if (budget.amount.currency !== context.currency) {
    throw new RangeError("Cross-currency calculations are not supported");
  }
  if (budget.amount.minorUnits < 0n) {
    throw new RangeError("Budget amount cannot be negative");
  }
  const [yearText, monthText] = budget.month.split("-");
  const year = Number(yearText);
  const month = Number(monthText);
  const expectedPeriod = createCalendarMonthRange(year, month, context.period.timeZone);
  if (expectedPeriod.start !== context.period.start || expectedPeriod.end !== context.period.end) {
    throw new RangeError("Budget context must match its calendar month");
  }
  const categoryResult = calculateCategoryTotals(transactions, context);
  const actual =
    categoryResult.totals.find(({ key }) => key === budget.categoryId)?.amount ??
    zeroMoney(context.currency);
  const remaining = subtractMoney(budget.amount, actual);
  const variance = subtractMoney(actual, budget.amount);
  const utilizationBasisPoints = ratioBasisPoints(actual.minorUnits, budget.amount.minorUnits);
  return Object.freeze({
    budgetId: budget.id,
    categoryId: budget.categoryId,
    budget: budget.amount,
    actual,
    remaining,
    variance,
    utilizationBasisPoints,
    state:
      budget.amount.minorUnits === 0n
        ? "no_budget"
        : actual.minorUnits > budget.amount.minorUnits
          ? "over_budget"
          : "on_track",
    trace: categoryResult.trace,
  });
}

export function comparePeriods(
  transactions: readonly Transaction[],
  currentContext: CalculationContext,
  previousContext: CalculationContext,
): PeriodComparison {
  if (currentContext.currency !== previousContext.currency) {
    throw new RangeError("Period comparisons require the same currency");
  }
  const current = calculateSpendingSummary(transactions, currentContext);
  const previous = calculateSpendingSummary(transactions, previousContext);
  return Object.freeze({
    current,
    previous,
    spendingChange: subtractMoney(current.netSpending, previous.netSpending),
    spendingChangeBasisPoints: ratioBasisPoints(
      current.netSpending.minorUnits - previous.netSpending.minorUnits,
      previous.netSpending.minorUnits,
    ),
  });
}

export function compareCalendarMonths(
  transactions: readonly Transaction[],
  input: {
    readonly currentYear: number;
    readonly currentMonth: number;
    readonly previousYear: number;
    readonly previousMonth: number;
    readonly timeZone: string;
    readonly currency: Currency;
    readonly pendingPolicy: CalculationContext["pendingPolicy"];
    readonly calculatorVersion: string;
  },
): PeriodComparison {
  const context = (period: DateRange): CalculationContext => ({
    currency: input.currency,
    period,
    pendingPolicy: input.pendingPolicy,
    calculatorVersion: input.calculatorVersion,
  });
  return comparePeriods(
    transactions,
    context(createCalendarMonthRange(input.currentYear, input.currentMonth, input.timeZone)),
    context(createCalendarMonthRange(input.previousYear, input.previousMonth, input.timeZone)),
  );
}

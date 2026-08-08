import { isInDateRange } from "./dates";
import { absoluteMoney, assertCurrency, money, parseDecimalMoney } from "./money";
import type {
  CalculationContext,
  Money,
  Transaction,
  TransactionClassification,
  TransactionDirection,
  TransactionKind,
  TransactionStatus,
} from "./types";

export interface NormalizeTransactionAmountInput {
  readonly amount: string;
  readonly currency: string;
  readonly direction: TransactionDirection;
}

/** Normalize external decimal text into an absolute, explicitly directed amount. */
export function normalizeTransactionAmount(input: NormalizeTransactionAmountInput): Money {
  assertCurrency(input.currency);
  const parsed = parseDecimalMoney(input.amount, input.currency);
  if (parsed.minorUnits < 0n) {
    throw new RangeError("Transaction amount must be non-negative; use direction for its sign");
  }
  return absoluteMoney(parsed.currency, parsed.minorUnits);
}

export function assertTransaction(transaction: Transaction): void {
  if (transaction.amount.minorUnits < 0n) {
    throw new RangeError("Transaction amounts cannot be negative");
  }
  if (transaction.kind === "transfer" && transaction.transferPairId === null) {
    throw new RangeError("Transfers require a paired transaction identifier");
  }
  if (transaction.kind === "refund") {
    if (transaction.direction !== "credit") {
      throw new RangeError("Refunds must use credit direction");
    }
    if (transaction.refundOfTransactionId === null) {
      throw new RangeError("Refunds require the original transaction identifier");
    }
  }
  if (transaction.status === "posted" && transaction.postedAt === null) {
    throw new RangeError("Posted transactions require postedAt");
  }
}

export function classifyTransaction(transaction: Transaction): TransactionClassification {
  assertTransaction(transaction);
  if (transaction.kind === "transfer") return "transfer";
  if (transaction.kind === "refund") return "refund";
  return transaction.direction === "debit" ? "expense" : "income";
}

export interface NormalizedTransactionFields {
  readonly amount: Money;
  readonly direction: TransactionDirection;
  readonly status: TransactionStatus;
  readonly kind: TransactionKind;
  readonly deleted: boolean;
  readonly inPeriod: boolean;
}

export function normalizeTransaction(
  transaction: Transaction,
  context: CalculationContext,
): NormalizedTransactionFields {
  assertTransaction(transaction);
  if (transaction.amount.currency !== context.currency) {
    throw new RangeError("Cross-currency calculations are not supported");
  }
  return Object.freeze({
    amount: money(transaction.amount.currency, transaction.amount.minorUnits),
    direction: transaction.direction,
    status: transaction.status,
    kind: transaction.kind,
    deleted: transaction.deletedAt !== null,
    inPeriod: isInDateRange(transaction.occurredAt, context.period),
  });
}

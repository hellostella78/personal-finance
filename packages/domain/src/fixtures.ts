import { absoluteMoney } from "./money";
import type {
  Budget,
  CalculationContext,
  FinancialAccount,
  Merchant,
  RecurringTransaction,
  Transaction,
  TransactionCategory,
  User,
} from "./types";

export const SYNTHETIC_USER_ID = "user-synthetic-001";
export const SYNTHETIC_ACCOUNT_ID = "account-synthetic-checking";
export const SYNTHETIC_CATEGORY_ID = "category-synthetic-groceries";
export const SYNTHETIC_MERCHANT_ID = "merchant-synthetic-market";

export function buildUser(overrides: Partial<User> = {}): User {
  return {
    id: SYNTHETIC_USER_ID,
    authSubject: "synthetic-auth-subject",
    timeZone: "America/Chicago",
    status: "active",
    createdAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

export function buildAccount(overrides: Partial<FinancialAccount> = {}): FinancialAccount {
  return {
    id: SYNTHETIC_ACCOUNT_ID,
    userId: SYNTHETIC_USER_ID,
    name: "Synthetic Checking",
    type: "checking",
    balanceKind: "asset",
    source: "manual",
    currency: "USD",
    openingBalance: absoluteMoney("USD", 100_000n),
    openingBalanceAsOf: "2026-01-01T06:00:00.000Z",
    status: "active",
    createdAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

export function buildCategory(overrides: Partial<TransactionCategory> = {}): TransactionCategory {
  return {
    id: SYNTHETIC_CATEGORY_ID,
    userId: SYNTHETIC_USER_ID,
    name: "Synthetic Groceries",
    kind: "expense",
    systemKey: null,
    status: "active",
    ...overrides,
  };
}

export function buildMerchant(overrides: Partial<Merchant> = {}): Merchant {
  return {
    id: SYNTHETIC_MERCHANT_ID,
    userId: SYNTHETIC_USER_ID,
    name: "Synthetic Market",
    normalizedName: "synthetic market",
    ...overrides,
  };
}

export function buildTransaction(overrides: Partial<Transaction> = {}): Transaction {
  return {
    id: "transaction-synthetic-001",
    userId: SYNTHETIC_USER_ID,
    accountId: SYNTHETIC_ACCOUNT_ID,
    amount: absoluteMoney("USD", 2_500n),
    direction: "debit",
    status: "posted",
    kind: "standard",
    source: "manual",
    occurredAt: "2026-01-15T18:00:00.000Z",
    postedAt: "2026-01-16T18:00:00.000Z",
    deletedAt: null,
    categoryId: SYNTHETIC_CATEGORY_ID,
    merchantId: SYNTHETIC_MERCHANT_ID,
    originalDescription: "SYNTHETIC MARKET 001",
    normalizedDescription: "synthetic market",
    transferPairId: null,
    refundOfTransactionId: null,
    sourceTransactionId: null,
    ...overrides,
  };
}

export function buildBudget(overrides: Partial<Budget> = {}): Budget {
  return {
    id: "budget-synthetic-2026-01",
    userId: SYNTHETIC_USER_ID,
    categoryId: SYNTHETIC_CATEGORY_ID,
    month: "2026-01",
    amount: absoluteMoney("USD", 50_000n),
    ...overrides,
  };
}

export function buildRecurringTransaction(
  overrides: Partial<RecurringTransaction> = {},
): RecurringTransaction {
  return {
    id: "recurring-synthetic-001",
    userId: SYNTHETIC_USER_ID,
    accountId: SYNTHETIC_ACCOUNT_ID,
    merchantId: SYNTHETIC_MERCHANT_ID,
    categoryId: SYNTHETIC_CATEGORY_ID,
    expectedAmount: absoluteMoney("USD", 2_500n),
    amountTolerance: absoluteMoney("USD", 250n),
    cadence: "monthly",
    nextExpectedDate: "2026-02-15",
    status: "suggested",
    supportingTransactionIds: ["transaction-synthetic-001", "transaction-synthetic-002"],
    ...overrides,
  };
}

export function buildCalculationContext(
  overrides: Partial<CalculationContext> = {},
): CalculationContext {
  return {
    currency: "USD",
    period: {
      start: "2026-01-01T06:00:00.000Z",
      end: "2026-02-01T06:00:00.000Z",
      timeZone: "America/Chicago",
    },
    pendingPolicy: "exclude",
    calculatorVersion: "finance-core-v1",
    ...overrides,
  };
}

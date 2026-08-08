/** Currency codes currently supported by authoritative calculations. */
export type Currency = "USD";

/** Exact money represented in the currency's smallest supported unit. */
export interface Money {
  readonly currency: Currency;
  readonly minorUnits: bigint;
}

export type AbsoluteMoney = Money & { readonly minorUnits: bigint };
export type EntityId = string;
export type UtcInstant = string;

export interface User {
  readonly id: EntityId;
  readonly authSubject: string;
  readonly timeZone: string;
  readonly status: "active" | "disabled" | "deleted";
  readonly createdAt: UtcInstant;
}

export type AccountType = "checking" | "savings" | "credit_card" | "cash" | "loan" | "investment";

export interface FinancialAccount {
  readonly id: EntityId;
  readonly userId: EntityId;
  readonly name: string;
  readonly type: AccountType;
  readonly balanceKind: "asset" | "liability";
  readonly source: "manual" | "plaid";
  readonly currency: Currency;
  readonly openingBalance: Money;
  readonly openingBalanceAsOf: UtcInstant;
  readonly status: "active" | "archived";
  readonly createdAt: UtcInstant;
}

export interface TransactionCategory {
  readonly id: EntityId;
  readonly userId: EntityId | null;
  readonly name: string;
  readonly kind: "expense" | "income" | "transfer";
  readonly systemKey: string | null;
  readonly status: "active" | "archived";
}

export interface Merchant {
  readonly id: EntityId;
  readonly userId: EntityId;
  readonly name: string;
  readonly normalizedName: string;
}

export type TransactionDirection = "debit" | "credit";
export type TransactionStatus = "pending" | "posted";
export type TransactionKind = "standard" | "transfer" | "refund";

/**
 * Transaction amounts are always absolute. A debit is an outflow and a credit
 * is an inflow. Transfers are paired and excluded from spending and income.
 */
export interface Transaction {
  readonly id: EntityId;
  readonly userId: EntityId;
  readonly accountId: EntityId;
  readonly amount: Money;
  readonly direction: TransactionDirection;
  readonly status: TransactionStatus;
  readonly kind: TransactionKind;
  readonly source: "manual" | "csv" | "statement" | "plaid";
  readonly occurredAt: UtcInstant;
  readonly postedAt: UtcInstant | null;
  readonly deletedAt: UtcInstant | null;
  readonly categoryId: EntityId | null;
  readonly merchantId: EntityId | null;
  readonly originalDescription: string;
  readonly normalizedDescription: string | null;
  readonly transferPairId: EntityId | null;
  readonly refundOfTransactionId: EntityId | null;
  readonly sourceTransactionId: string | null;
}

export interface Budget {
  readonly id: EntityId;
  readonly userId: EntityId;
  readonly categoryId: EntityId;
  readonly month: string;
  readonly amount: Money;
}

export interface RecurringTransaction {
  readonly id: EntityId;
  readonly userId: EntityId;
  readonly accountId: EntityId;
  readonly merchantId: EntityId | null;
  readonly categoryId: EntityId | null;
  readonly expectedAmount: Money;
  readonly amountTolerance: Money;
  readonly cadence: "weekly" | "biweekly" | "monthly" | "quarterly" | "yearly";
  readonly nextExpectedDate: string;
  readonly status: "suggested" | "confirmed" | "rejected" | "inactive";
  readonly supportingTransactionIds: readonly EntityId[];
}

/** A half-open interval [start, end), with both boundaries expressed in UTC. */
export interface DateRange {
  readonly start: UtcInstant;
  readonly end: UtcInstant;
  readonly timeZone: string;
}

export interface PaginationRequest {
  readonly cursor?: string;
  readonly limit: number;
}

export interface PaginationResult<T> {
  readonly items: readonly T[];
  readonly nextCursor: string | null;
  readonly hasMore: boolean;
}

export type PendingPolicy = "exclude" | "include";

export interface CalculationContext {
  readonly currency: Currency;
  readonly period: DateRange;
  readonly pendingPolicy: PendingPolicy;
  readonly calculatorVersion: string;
}

export interface ExclusionCounts {
  readonly deleted: number;
  readonly outsidePeriod: number;
  readonly pending: number;
  readonly transfer: number;
  readonly unrelatedRefund: number;
}

export interface CalculationTrace {
  readonly calculatorVersion: string;
  readonly currency: Currency;
  readonly period: DateRange;
  readonly pendingPolicy: PendingPolicy;
  readonly includedTransactionIds: readonly EntityId[];
  readonly excluded: ExclusionCounts;
}

export interface SpendingSummary {
  readonly spending: Money;
  readonly refunds: Money;
  readonly netSpending: Money;
  readonly income: Money;
  readonly netCashFlow: Money;
  readonly trace: CalculationTrace;
}

export interface GroupTotal {
  readonly key: EntityId | "uncategorized" | "unknown_merchant";
  readonly amount: Money;
  readonly transactionIds: readonly EntityId[];
}

export interface AggregationResult {
  readonly totals: readonly GroupTotal[];
  readonly trace: CalculationTrace;
}

export interface AccountBalanceResult {
  readonly accountId: EntityId;
  readonly balance: Money;
  readonly trace: CalculationTrace;
}

export interface NetWorthResult {
  readonly assets: Money;
  readonly liabilities: Money;
  readonly netWorth: Money;
  readonly accountBalances: readonly AccountBalanceResult[];
}

export interface BudgetStatus {
  readonly budgetId: EntityId;
  readonly categoryId: EntityId;
  readonly budget: Money;
  readonly actual: Money;
  readonly remaining: Money;
  readonly variance: Money;
  /** 10,000 basis points equals 100%; null represents a zero budget. */
  readonly utilizationBasisPoints: bigint | null;
  readonly state: "no_budget" | "on_track" | "over_budget";
  readonly trace: CalculationTrace;
}

export interface PeriodComparison {
  readonly current: SpendingSummary;
  readonly previous: SpendingSummary;
  readonly spendingChange: Money;
  /** Percentage change in basis points; null when the previous value is zero. */
  readonly spendingChangeBasisPoints: bigint | null;
}

export type TransactionClassification = "expense" | "income" | "refund" | "transfer";

export interface DuplicateCandidate {
  readonly firstTransactionId: EntityId;
  readonly secondTransactionId: EntityId;
  readonly score: number;
  readonly reasons: readonly ("source_id" | "amount" | "date" | "description" | "merchant")[];
}

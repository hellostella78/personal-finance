import { z } from "zod";

export const entityIdSchema = z.string().trim().min(1).max(128);
export const currencySchema = z.literal("USD");
export const utcInstantSchema = z.iso
  .datetime({ offset: true })
  .refine((value) => value.endsWith("Z"), {
    message: "Expected a UTC instant ending in Z",
  });
export const calendarDateSchema = z.iso.date();
export const calendarMonthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
export const timeZoneSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .refine(
    (value) => {
      try {
        new Intl.DateTimeFormat("en-US", { timeZone: value }).format(0);
        return true;
      } catch {
        return false;
      }
    },
    { message: "Expected an IANA time zone" },
  );

const signedMinorUnitsSchema = z.string().regex(/^(0|-?[1-9]\d*)$/, {
  message: "Expected canonical integer minor units",
});
const absoluteMinorUnitsSchema = z.string().regex(/^(0|[1-9]\d*)$/, {
  message: "Expected non-negative canonical integer minor units",
});

export const moneySchema = z.object({
  currency: currencySchema,
  minorUnits: signedMinorUnitsSchema,
});

export const absoluteMoneySchema = z.object({
  currency: currencySchema,
  minorUnits: absoluteMinorUnitsSchema,
});

export const dateRangeSchema = z
  .object({
    start: utcInstantSchema,
    end: utcInstantSchema,
    timeZone: timeZoneSchema,
  })
  .superRefine((range, context) => {
    if (Date.parse(range.start) >= Date.parse(range.end)) {
      context.addIssue({
        code: "custom",
        message: "Date range end must be after start",
        path: ["end"],
      });
    }
  });

export const userSchema = z.object({
  id: entityIdSchema,
  authSubject: z.string().trim().min(1).max(256),
  timeZone: timeZoneSchema,
  status: z.enum(["active", "disabled", "deleted"]),
  createdAt: utcInstantSchema,
});

export const financialAccountSchema = z.object({
  id: entityIdSchema,
  userId: entityIdSchema,
  name: z.string().trim().min(1).max(120),
  type: z.enum(["checking", "savings", "credit_card", "cash", "loan", "investment"]),
  balanceKind: z.enum(["asset", "liability"]),
  source: z.enum(["manual", "plaid"]),
  currency: currencySchema,
  openingBalance: absoluteMoneySchema,
  openingBalanceAsOf: utcInstantSchema,
  status: z.enum(["active", "archived"]),
  createdAt: utcInstantSchema,
});

export const transactionCategorySchema = z.object({
  id: entityIdSchema,
  userId: entityIdSchema.nullable(),
  name: z.string().trim().min(1).max(80),
  kind: z.enum(["expense", "income", "transfer"]),
  systemKey: z.string().trim().min(1).max(80).nullable(),
  status: z.enum(["active", "archived"]),
});

export const merchantSchema = z.object({
  id: entityIdSchema,
  userId: entityIdSchema,
  name: z.string().trim().min(1).max(160),
  normalizedName: z.string().trim().min(1).max(160),
});

export const transactionSchema = z
  .object({
    id: entityIdSchema,
    userId: entityIdSchema,
    accountId: entityIdSchema,
    amount: absoluteMoneySchema,
    direction: z.enum(["debit", "credit"]),
    status: z.enum(["pending", "posted"]),
    kind: z.enum(["standard", "transfer", "refund"]),
    source: z.enum(["manual", "csv", "statement", "plaid"]),
    occurredAt: utcInstantSchema,
    postedAt: utcInstantSchema.nullable(),
    deletedAt: utcInstantSchema.nullable(),
    categoryId: entityIdSchema.nullable(),
    merchantId: entityIdSchema.nullable(),
    originalDescription: z.string().trim().min(1).max(512),
    normalizedDescription: z.string().trim().min(1).max(512).nullable(),
    transferPairId: entityIdSchema.nullable(),
    refundOfTransactionId: entityIdSchema.nullable(),
    sourceTransactionId: z.string().trim().min(1).max(256).nullable(),
  })
  .superRefine((transaction, context) => {
    if (transaction.status === "posted" && transaction.postedAt === null) {
      context.addIssue({
        code: "custom",
        message: "Posted transactions require a posted instant",
        path: ["postedAt"],
      });
    }
    if (transaction.kind === "transfer" && transaction.transferPairId === null) {
      context.addIssue({
        code: "custom",
        message: "Transfer transactions require a transfer pair identifier",
        path: ["transferPairId"],
      });
    }
    if (transaction.kind === "refund" && transaction.refundOfTransactionId === null) {
      context.addIssue({
        code: "custom",
        message: "Refund transactions require the original transaction identifier",
        path: ["refundOfTransactionId"],
      });
    }
    if (transaction.kind === "refund" && transaction.direction !== "credit") {
      context.addIssue({
        code: "custom",
        message: "Refund transactions require credit direction",
        path: ["direction"],
      });
    }
  });

export const budgetSchema = z.object({
  id: entityIdSchema,
  userId: entityIdSchema,
  categoryId: entityIdSchema,
  month: calendarMonthSchema,
  amount: absoluteMoneySchema,
});

export const recurringTransactionSchema = z.object({
  id: entityIdSchema,
  userId: entityIdSchema,
  accountId: entityIdSchema,
  merchantId: entityIdSchema.nullable(),
  categoryId: entityIdSchema.nullable(),
  expectedAmount: absoluteMoneySchema,
  amountTolerance: absoluteMoneySchema,
  cadence: z.enum(["weekly", "biweekly", "monthly", "quarterly", "yearly"]),
  nextExpectedDate: calendarDateSchema,
  status: z.enum(["suggested", "confirmed", "rejected", "inactive"]),
  supportingTransactionIds: z.array(entityIdSchema).min(2),
});

export const paginationRequestSchema = z.object({
  cursor: z.string().trim().min(1).max(512).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

export const paginationMetadataSchema = z.object({
  nextCursor: z.string().min(1).nullable(),
  hasMore: z.boolean(),
});

export const calculationTraceSchema = z.object({
  calculatorVersion: z.string().trim().min(1).max(64),
  currency: currencySchema,
  period: dateRangeSchema,
  pendingPolicy: z.enum(["exclude", "include"]),
  includedTransactionIds: z.array(entityIdSchema),
  excluded: z.object({
    deleted: z.number().int().nonnegative(),
    outsidePeriod: z.number().int().nonnegative(),
    pending: z.number().int().nonnegative(),
    transfer: z.number().int().nonnegative(),
    unrelatedRefund: z.number().int().nonnegative(),
  }),
});

export const spendingSummarySchema = z.object({
  spending: moneySchema,
  refunds: moneySchema,
  netSpending: moneySchema,
  income: moneySchema,
  netCashFlow: moneySchema,
  trace: calculationTraceSchema,
});

export type AbsoluteMoneyDto = z.infer<typeof absoluteMoneySchema>;
export type BudgetDto = z.infer<typeof budgetSchema>;
export type CalculationTraceDto = z.infer<typeof calculationTraceSchema>;
export type CurrencyDto = z.infer<typeof currencySchema>;
export type DateRangeDto = z.infer<typeof dateRangeSchema>;
export type FinancialAccountDto = z.infer<typeof financialAccountSchema>;
export type MerchantDto = z.infer<typeof merchantSchema>;
export type MoneyDto = z.infer<typeof moneySchema>;
export type PaginationMetadataDto = z.infer<typeof paginationMetadataSchema>;
export type PaginationRequestDto = z.infer<typeof paginationRequestSchema>;
export type RecurringTransactionDto = z.infer<typeof recurringTransactionSchema>;
export type SpendingSummaryDto = z.infer<typeof spendingSummarySchema>;
export type TransactionCategoryDto = z.infer<typeof transactionCategorySchema>;
export type TransactionDto = z.infer<typeof transactionSchema>;
export type UserDto = z.infer<typeof userSchema>;

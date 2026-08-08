# Financial Domain Rules

This document defines the deterministic rules implemented by `packages/domain` and the transport shapes in `packages/contracts`. Product policy remains authoritative in [product-spec.md](product-spec.md), while [architecture.md](architecture.md) defines package boundaries.

## Money and currency

- Domain money uses `bigint` integer minor units. No authoritative calculation converts money through a JavaScript `number`.
- Transport contracts serialize minor units as canonical decimal integer strings because JSON does not support `bigint`.
- USD is the only calculation currency in the MVP and has two decimal places. The schema shape preserves an explicit currency for future expansion.
- Transaction and budget inputs reject unsupported precision rather than rounding silently.
- Division used for ratios has an explicit half-away-from-zero rounding rule. Percentages are returned as basis points, where `10_000` means 100%.
- Cross-currency arithmetic is rejected. Exchange rates and cross-currency totals are outside Milestone 2.

## Transaction signs and lifecycle

- Stored transaction amounts are absolute and non-negative.
- `debit` means money flowing out; `credit` means money flowing in.
- Standard debits are expenses and standard credits are income.
- A refund is a credit linked to its original transaction. It reduces net spending and uses the original transaction's category or merchant for aggregation when that transaction is available.
- Transfers require a paired transaction identifier. They affect account balances but never spending or income.
- Deleted transactions never participate in calculations.
- Posted transactions drive settled results. Pending transactions are excluded unless the caller explicitly selects `pendingPolicy: "include"`.
- A posted transaction requires a `postedAt` instant. A refund requires `refundOfTransactionId` and a transfer requires `transferPairId`.

## Periods and time zones

- All instants are canonical UTC strings ending in `Z`.
- Calculation periods are half-open intervals `[start, end)`, preventing a boundary transaction from appearing in two periods.
- Calendar months require an explicit IANA time zone. Month boundaries are converted to UTC while honoring daylight-saving offset changes.
- Analytics use `occurredAt` for period membership. A later provider-normalization milestone may introduce separate source-date policy without changing the half-open-period rule.
- Functions receive the period and never read the system clock.

## Spending and cash flow

```text
gross spending = standard posted debits
refunds = linked posted refund credits
net spending = gross spending - refunds
income = standard posted credits
net cash flow = income - net spending
```

Category and merchant totals contain net spending only. Their sum reconciles to the spending summary for the same inputs and context.

## Accounts and net worth

- Asset balances increase with credits and decrease with debits.
- Liability balances increase with debits and decrease with credits.
- Account calculations require `openingBalanceAsOf` to equal the calculation period start. This prevents an opening balance from being silently applied to the wrong period.
- Net worth is `assets - liabilities` using the supplied accounts. Archived-account inclusion is a caller policy; the calculator does not silently discard an account supplied by the caller.

## Budgets

- A budget belongs to one category and one calendar month.
- The calculation context must exactly match that month in the context's IANA time zone.
- Actual spending uses category net spending under the selected pending policy. Product settled views use the default `exclude` policy.
- `remaining = budget - actual` and `variance = actual - budget`.
- A zero budget returns `utilizationBasisPoints: null` and state `no_budget`; it never divides by zero.
- Negative actuals are possible when refunds exceed spending and are preserved rather than clamped.

## Traceability

Every analytics result includes:

- an explicit calculator version;
- currency, period, time zone, and pending policy;
- deterministically ordered included transaction identifiers; and
- mutually exclusive exclusion counts for deleted, outside-period, pending, transfer, and unrelated-refund records.

The caller chooses the calculator version. Changing financial semantics requires a new version value and tests for both migration and reproducibility.

## Duplicate candidates

Duplicate detection produces warnings only. It never deletes or merges transactions. Candidate pairs must share owner, account, currency, direction, kind, and amount. A deterministic score records matching source ID, date proximity, normalized description, and merchant. Deleted records are ignored, while pending-to-posted candidates may match.

## Deferred behavior

- Recurring-transaction contracts exist for later application work, but recurrence detection and user confirmation are Milestone 10.
- Pagination contracts exist, but cursor encoding and repository pagination are Milestones 3 and 4.
- Database models, authentication, HTTP routes, UI, imports, providers, AI, and notifications are intentionally absent.

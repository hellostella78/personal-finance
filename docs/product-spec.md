# Product Specification

## 1. Purpose

Personal Finance helps an individual understand cash flow and stay within category budgets using manual data entry, file imports, connected bank data, deterministic analytics, and grounded AI explanations.

This document is the product source of truth for the first release. Architecture details live in [architecture.md](architecture.md), and delivery sequencing lives in [development-plan.md](development-plan.md).

## 2. Current implementation

As of 2026-08-08, Milestones 1 and 2 are implemented: the pnpm foundation plus transport-safe financial contracts, exact minor-unit money operations, explicit period and transaction normalization, deterministic analytics, trace metadata, duplicate warnings, and synthetic fixtures. No authentication, persistence, financial API route, provider integration, or product screen is implemented.

The implemented domain conventions are documented in [domain-rules.md](domain-rules.md).

The specification phase incorporated the useful architecture, analytics, import, AI memory, Plaid, mobile, notification, and safety guidance from the earlier Draft-branch plan. Its claim that a static dashboard already existed was not supported and is not treated as implemented functionality.

## 3. Product goals

The MVP must let a user:

- create an account, sign in, sign out, and recover access;
- create, edit, archive, and view manual financial accounts;
- create, edit, delete, categorize, and search manual transactions;
- import transactions from CSV with field mapping, validation, deduplication, preview, and confirmation;
- submit supported bank statement documents for AI-assisted extraction, review the result, and explicitly confirm before transactions are recorded;
- view account balances, cash flow, spending totals, category and merchant totals, budget progress, trends, and recurring activity;
- set a monthly spending budget for each category and compare actual spending with the budget;
- ask for explanations of verified financial calculations;
- view, edit, delete, and disable explicit AI memory;
- connect accounts through Plaid after manual workflows are stable; and
- receive opted-in push notifications after the mobile client is available.

## 4. Non-goals for the MVP

- moving money, paying bills, or initiating trades;
- joint household workspaces or adviser access;
- multi-currency portfolio aggregation;
- tax preparation or filing;
- lending, credit eligibility, or insurance decisions;
- recommendations to buy or sell a specific security;
- autonomous AI changes to posted financial data;
- retaining uploaded statement files indefinitely; or
- claiming bank-grade completeness before reconciliation and sync controls are validated.

## 5. Target user and primary jobs

The initial user is a US-based adult managing their own USD-denominated accounts.

Primary jobs:

1. Capture a complete and correct record of recent activity.
2. Understand where money went without doing spreadsheet work.
3. See whether each category is above or below its monthly budget.
4. Find material changes, recurring charges, and unusual spending.
5. Ask plain-language questions and receive explanations tied to visible calculations.

## 6. Core concepts and rules

### 6.1 Accounts

An account has an owner, name, type, currency, status, source, and balance metadata. MVP account types are checking, savings, credit card, cash, loan, and investment. Investment accounts contribute balances to net worth but do not support trading or security recommendations.

Manual and Plaid accounts remain distinguishable. Merging possible duplicates is a later explicit workflow; records are not silently merged.

### 6.2 Transactions

A transaction belongs to exactly one user and one account. The normalized amount is non-negative and paired with an explicit `debit` or `credit` direction so source-specific sign conventions cannot leak into calculations.

Transactions may be pending or posted. Posted transactions drive budgets by default. Pending transactions appear separately and may be included in forecasts, but not in settled actuals.

Every imported transaction records provenance: manual, CSV import, statement extraction, or Plaid. Source identifiers or stable fingerprints support idempotency and deduplication.

Transfers are linked pairs and excluded from spending and income totals. Refunds reduce the related spending category when the relationship is known; otherwise they are categorized explicitly and remain reviewable.

### 6.3 Categories and merchants

The product ships with a versioned default category taxonomy. Users may recategorize transactions and create custom categories. User corrections take precedence over provider and AI suggestions.

Merchant normalization must preserve the original statement description. A normalized merchant name is derived data and can be corrected without destroying the source text.

### 6.4 Budgets

The MVP supports one monthly amount per spending category. Rollover, shared budgets, weekly budgets, and envelope transfers are deferred.

For a category and calendar month:

```text
actual = sum(posted spending) - linked refunds
remaining = budget - actual
variance = actual - budget
percentUsed = actual / budget * 100
```

A budget of zero has no percentage value; the UI must display an explicit state rather than divide by zero. Time boundaries use the user’s configured time zone.

### 6.5 Trends and recurring activity

Trends compare equivalent calendar periods and show the included date range. Recurring detection is deterministic and explainable, using normalized merchant, cadence, and amount tolerance. A recurrence is a suggestion until the user confirms it.

### 6.6 AI explanations

AI receives compact, server-produced summaries with stable calculation identifiers. It may explain, compare, summarize, and suggest budgeting actions. It must not calculate authoritative totals, silently update records, or invent missing values.

Answers that mention a financial value must tie it to a calculation result and period available to the user. When data is incomplete or stale, the answer must say so.

### 6.7 AI-assisted statement import

CSV parsing is deterministic and does not require AI. PDF and image statements may use AI to extract candidate rows into an import batch.

The flow is:

1. Validate file type and size and scan the upload.
2. Store it temporarily with restricted access.
3. Extract structured candidate transactions.
4. Validate amounts, dates, account context, and required fields.
5. Show a review screen with confidence and row-level errors.
6. Require explicit user confirmation.
7. Commit valid rows idempotently and delete the temporary source on the retention schedule.

AI extraction never writes directly to the canonical transaction ledger. The UI must make uncertain or inferred values obvious.

### 6.8 AI memory

Memory is a separate collection of structured user facts, not an unbounded hidden transcript. Each fact includes its type, value, source, status, timestamps, and optional expiry.

Users can inspect, edit, delete, and disable memory. Deleting a conversation does not implicitly preserve extracted facts unless the user previously approved them. Disabling memory prevents new facts from being saved and excludes inactive facts from future AI context.

### 6.9 Plaid

Plaid access tokens are exchanged, encrypted, stored, and used only by the backend. Clients receive a short-lived Link token and non-secret connection status.

Transaction synchronization is cursor-based and idempotent. Webhooks are verified and enqueue work; they do not trust a user ID from the request body and do not perform long-running synchronization inline.

## 7. Functional requirements

### Authentication and user isolation

- The server derives the application user from a verified authentication token.
- A client cannot choose or override `userId` for user-owned operations.
- Every read, write, export, AI request, job, and notification is scoped to the authenticated owner.
- Cross-user access returns a non-disclosing not-found or forbidden response and produces a security event without financial payloads.
- Account deletion revokes sessions, disconnects providers, schedules owned data deletion, and reports completion or retry state.

### Manual accounts and transactions

- Users can perform the operations described in sections 6.1 and 6.2.
- Validation rejects impossible dates, unsupported currencies, invalid amount precision, and inaccessible account IDs.
- Mutations support idempotency where duplicate submission is plausible.
- Destructive operations require confirmation and have clearly documented effects on analytics and budgets.

### Dashboard and analytics

- Every card states its period, currency, data freshness, and whether pending transactions are included.
- Totals are reproducible from visible or exportable underlying transactions.
- Empty, loading, stale, partial, and error states are distinguishable.
- The same shared finance package produces equivalent results for API tests and client fixtures.

### Imports

- Import batches support upload, mapping or extraction, validation, preview, confirmation, result reporting, and safe retry.
- A row cannot be committed twice when an import confirmation is retried.
- The user can correct candidate rows before confirmation.
- Failed rows remain visible without committing the entire invalid batch.

### AI and memory

- The product labels AI-generated content and shows the data period behind it.
- The server validates structured model output before using it.
- AI failures do not block manual finance workflows.
- Memory controls are available independently of chat history.

### Notifications

- Push is opt-in and configurable by event type.
- Notification payloads contain no balances, transaction descriptions, merchant names, or other financial details on the lock screen by default.
- Delivery is deduplicated and recorded without storing sensitive payloads in logs.

## 8. Quality attributes

### Correctness

- Money calculations avoid binary floating-point arithmetic.
- Tests cover sign direction, refunds, transfers, pending states, month boundaries, time zones, empty data, and rounding.
- Provider and AI data are untrusted until normalized and validated.

### Security and privacy

- Secrets and Plaid tokens never reach web or mobile bundles.
- Sensitive fields are encrypted in transit and at rest; provider tokens receive field-level envelope encryption.
- Production logs use allowlisted metadata and redact authorization headers, request bodies, query strings, prompts, statement text, and raw provider payloads.
- Synthetic fixtures are used in development, tests, screenshots, and demos.
- AI context is minimized to the task and governed by a documented retention policy.

### Accessibility and usability

- Web flows meet WCAG 2.2 AA targets for keyboard navigation, focus, contrast, names, errors, and reduced motion.
- Color is never the only signal for budget state.
- Financial values include accessible signs, currency, and context.

### Reliability

- Imports, Plaid sync, and notifications are idempotent and retryable.
- Background jobs have bounded retries, dead-letter handling, and observable status.
- An unavailable AI or Plaid provider does not corrupt existing records.

## 9. Success measures

Initial product measures, to be finalized before beta:

- successful completion rate for account creation and first manual transaction;
- successful import confirmation rate and row-level correction rate;
- reconciliation difference between imported records and statement totals;
- percentage of budget calculations reproduced by invariant tests (target: 100%);
- rate of AI answers rejected for missing or unverifiable calculation references;
- cross-user isolation test pass rate (target: 100%);
- 30-day budget setup and return usage among activated users.

No analytics event may contain raw transaction descriptions, statement contents, balances, or AI conversation text.

## 10. Assumptions adopted for planning

- Single-user, USD-only MVP with a user-configured IANA time zone.
- Firebase Authentication is the initial identity provider, isolated behind an adapter.
- Posted transactions determine actual budget spend; pending transactions are forecast-only.
- Category budgets are monthly and do not roll over.
- PDF and common image formats are the first AI-assisted statement formats; OFX/QFX support is deferred unless sample demand changes priority.
- Uploaded statements use temporary object storage and are deleted after processing according to a short, documented retention window.
- A PostgreSQL-backed job queue is sufficient until workload measurements justify separate queue infrastructure.

These choices are reversible and must be recorded as architecture decision records if changed.

## 11. Unresolved product questions

1. Should the first beta support only US financial institutions and USD, or must multi-currency storage be enabled from day one even if aggregation is deferred?
2. Which statement formats and issuing banks are required for the first private beta, and can representative redacted samples be supplied?
3. What exact retention window should apply to uploaded statements, AI conversations, model inputs, and audit records?
4. Should users be allowed to edit posted Plaid transactions beyond category, notes, tags, and merchant overrides?
5. Are investment balances part of the first dashboard, or should all investment presentation wait until after cash-flow budgeting is validated?
6. What thresholds and quiet hours should notifications use by default?
7. What export and deletion turnaround is promised to users?
8. Which jurisdictions and age groups will the beta serve? This affects consent, disclosures, and privacy obligations.

## 12. Release definition

The MVP is releasable only when milestones 0 through 8 and milestone 14 in the development plan are complete. AI, Plaid, mobile, and push milestones can follow as controlled beta increments without weakening manual entry, correctness, or isolation guarantees.

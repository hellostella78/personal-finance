# Development Plan

## 1. Planning rules

This plan replaces and incorporates the useful content from the earlier Draft-branch `docs/implementation-plan.md`. It corrects one important premise: the default branch contains no static dashboard or application code to convert.

Each milestone must:

- remain small enough to review and test independently;
- avoid starting later provider integrations before its dependencies pass;
- include implementation, tests, minimal documentation, and safe configuration examples;
- use synthetic financial data only;
- leave the repository buildable with all quality gates passing; and
- update the “current implementation” statements when capability changes.

Acceptance criteria are cumulative. A later milestone cannot weaken correctness, isolation, privacy, accessibility, or logging controls established earlier.

## 2. Quality gates used throughout

Once the monorepo exists, every milestone must run these repository-level checks:

```text
format:check
lint
typecheck
test
build
```

Milestones that change the API or database also run contract, migration, and integration tests. Security-sensitive milestones add negative cross-user tests and log-redaction assertions. UI milestones add focused accessibility and end-to-end tests for critical flows.

## 3. Milestones

### Milestone 0 — Product specification

Outcome: establish an accurate, reviewable source of truth before application code.

Scope:

- inventory the default branch and relevant prior documentation;
- define product scope, non-goals, assumptions, risks, and unresolved questions;
- define target architecture and milestone sequencing; and
- clearly distinguish planned capabilities from implemented capabilities.

Acceptance criteria:

- `README.md`, `docs/product-spec.md`, `docs/architecture.md`, and `docs/development-plan.md` exist and link to one another correctly.
- The documents do not claim that application code or a dashboard already exists.
- The target stack includes Next.js, Expo React Native, shared TypeScript, NestJS, PostgreSQL, Prisma, Plaid, OpenAI, and FCM.
- Deterministic calculations, AI import review, memory controls, server-only secrets, redacted logs, and per-user isolation are explicit requirements.
- Every implementation milestone below has testable acceptance criteria.
- Documentation checks report no broken relative links, trailing whitespace, conflict markers, or malformed fenced code blocks.

### Milestone 1 — Monorepo and quality foundation

Outcome: a minimal TypeScript monorepo that can build and test empty web, API, and shared packages without product features.

Status: completed on 2026-08-07. The foundation includes health-only web, mobile, and API apps; strict shared tooling; environment validation; a frozen pnpm lockfile; local PostgreSQL Compose; CI; and passing format, lint, typecheck, unit-test, build, and live smoke checks. Docker runtime validation remains dependent on a host with Docker installed.

Scope:

- configure pnpm workspaces and a pinned Node/pnpm version;
- scaffold `apps/web`, `apps/api`, and the shared packages defined in the architecture;
- configure TypeScript strict mode, formatting, linting, and a test runner;
- add environment schema validation with safe `.env.example` values;
- add CI for install, format, lint, typecheck, test, and build; and
- add contributor commands and synthetic-fixture guidance.

Acceptance criteria:

- A clean checkout completes the documented install and all quality-gate commands.
- `apps/web` renders only a neutral placeholder; `apps/api` exposes liveness only; no finance feature is implemented.
- Shared packages build without circular dependencies, and boundary rules prevent client code from importing server-only modules.
- CI uses a locked dependency graph and fails for formatting, lint, type, test, or build errors.
- Missing or invalid required environment variables fail fast without printing secret values.
- No real credential, personal identifier, or financial record appears in source or fixtures.

### Milestone 2 — Domain contracts and deterministic finance core

Outcome: shared, framework-independent models and pure calculations for the manual-data MVP.

Status: completed on 2026-08-08. The shared packages include transport validation, exact minor-unit arithmetic, explicit transaction and period normalization, traceable analytics, balances, net worth, budget status, period comparison, duplicate warnings, and synthetic fixtures.

Scope:

- define account, transaction, category, merchant, budget, period, money, and calculation-result schemas;
- implement normalization for amount direction, status, dates, refunds, and transfers;
- implement spending, income, cash-flow, category, merchant, balance, net-worth, period-comparison, and budget calculations;
- include calculator version and trace metadata in results; and
- create a comprehensive synthetic fixture set.

Acceptance criteria:

- Authoritative money arithmetic never uses JavaScript binary floating point.
- Schemas reject negative absolute amounts, invalid directions, unsupported precision, invalid currencies, and malformed dates.
- Unit tests cover debit/credit direction, transfers, refunds, pending versus posted, empty datasets, zero budgets, month/year boundaries, daylight-saving transitions, and rounding.
- Property or invariant tests prove that category totals reconcile to included spending and transfers do not change spending totals.
- The package has no database, HTTP, framework, file-system, AI, or implicit clock dependency.
- Web and API test consumers produce identical results from the same fixtures.

### Milestone 3 — Database, authentication, and isolation skeleton

Outcome: an authenticated NestJS API with a migrated PostgreSQL schema and proven per-user isolation, but no polished product UI.

Scope:

- add Prisma and the initial user, account, transaction, category, budget, audit, and idempotency records;
- integrate Firebase Authentication through an `IdentityVerifier` adapter with a local test double;
- create owner-scoped repository and service patterns;
- implement safe structured logging and correlation IDs;
- add database reset/seed tooling for synthetic test users; and
- evaluate PostgreSQL RLS under the selected pooling configuration.

Acceptance criteria:

- Migrations apply to an empty database and upgrade the prior test schema without manual edits.
- Invalid, expired, wrong-audience, and absent auth tokens are rejected.
- The application user is derived from the verified subject; client-supplied `userId` values are ignored or rejected.
- For two synthetic users, every repository read and mutation test proves that one cannot discover or change the other’s records.
- Logs and error reports exclude auth headers, bodies, financial fields, provider payloads, and stack traces in client responses.
- The RLS decision is recorded with executable pooling tests if enabled, or a reasoned deferral and compensating controls if not.
- Health endpoints disclose no secrets and distinguish liveness from database readiness.

### Milestone 4 — Manual accounts and transactions API

Outcome: complete, contract-tested backend operations for manual data.

Scope:

- add account create, list, view, edit, archive, and balance-adjustment behavior;
- add transaction create, list, view, edit, delete, categorize, search, and pagination;
- support pending/posted status, source provenance, transfer linking, and refunds; and
- publish the versioned OpenAPI contract and typed client.

Acceptance criteria:

- Authenticated users can complete all scoped operations through the public API contract.
- Account and transaction IDs are always queried with owner scope.
- Invalid account ownership, amount precision, dates, categories, and state transitions return stable errors.
- Transaction listing has deterministic ordering and cursor pagination without gaps or duplicates in integration tests.
- Retry-prone mutations honor idempotency keys.
- Transfer and refund relationships cannot cross user boundaries or unsupported currencies.
- Contract drift checks fail when implementation and the committed API contract diverge.

### Milestone 5 — Manual-entry web experience

Outcome: an accessible Next.js flow for sign-in and manual finance management.

Scope:

- add sign-up, sign-in, sign-out, recovery, and authenticated routing;
- add account list and account create/edit/archive flows;
- add transaction list, search, filters, create/edit/delete, and category correction flows; and
- implement empty, loading, error, offline, and stale-session states.

Acceptance criteria:

- A new synthetic user can sign in, create an account, add and edit a transaction, categorize it, and sign out through an end-to-end test.
- Refreshing or opening a protected URL without a valid session cannot reveal cached financial data.
- Forms preserve valid input on server validation errors and move focus to an accessible error summary.
- Keyboard-only operation, accessible names, focus behavior, contrast, and reduced-motion checks pass for critical flows.
- Destructive actions require explicit confirmation and explain their effect.
- Browser logs and monitoring contain no submitted financial values.

### Milestone 6 — Dashboard and verified analytics

Outcome: a data-driven web dashboard backed only by server-authorized records and shared deterministic calculations.

Scope:

- add balance, spending, income, cash-flow, category, merchant, trend, and net-worth views;
- show period, currency, freshness, and pending policy for every result;
- add drill-down from an aggregate to its included transactions; and
- establish calculation versioning and cache invalidation rules.

Acceptance criteria:

- Dashboard values match shared-package results for the same synthetic records.
- Each aggregate can be reproduced from its included transactions in integration tests.
- Transfers, refunds, pending items, archived accounts, and period boundaries behave as specified.
- Empty, partial, stale, and failed data states cannot be mistaken for a zero balance.
- API caches, if present, are user-scoped and invalidated after relevant mutations.
- Visualizations provide equivalent text and do not rely on color alone.

### Milestone 7 — Category budgets

Outcome: users can set monthly category budgets and see actual, remaining, variance, and percent used.

Scope:

- add budget create, edit, delete, and month navigation;
- add budget-versus-actual calculations and category drill-down;
- add status thresholds for on-track, near-limit, and over-budget presentation; and
- exclude rollover and shared budgets.

Acceptance criteria:

- A user can set at most one budget per category and month, with conflict-safe updates.
- Actual, remaining, variance, and percentage match the formulas in the product specification.
- Zero, missing, negative-result, over-100%, refund, and no-activity cases render explicitly and correctly.
- Only posted spending in the user’s time-zone month drives actuals; pending items are labeled forecast data.
- Cross-user attempts to read or mutate budget IDs fail without disclosure.
- End-to-end tests prove that editing a transaction updates the affected budget result.

### Milestone 8 — Deterministic CSV import

Outcome: reliable, review-first CSV import without AI.

Scope:

- add private upload, encoding/delimiter detection, column mapping, sign/date normalization, validation, preview, correction, confirmation, and result states;
- add import-batch and row records plus idempotent commit behavior;
- support partial invalid rows and duplicate warnings; and
- delete source files according to the temporary retention rule.

Acceptance criteria:

- Representative synthetic CSV dialects parse into the same normalized transaction contract.
- A user must choose or confirm the destination account and mapping before commit.
- Invalid and suspicious rows are clearly separated and editable; no preview action changes the canonical ledger.
- Retrying confirmation cannot create duplicate transactions.
- Duplicate fingerprints warn the user but do not silently discard ambiguous legitimate records.
- File type, size, formula injection, malformed encoding, decompression, and parser resource-limit tests pass.
- An import cannot reference another user’s account, batch, row, or object.
- Confirmed rows reconcile to the displayed batch counts and exact amount totals.

Milestone 8 completes the minimum manual-data MVP together with milestones 0–7 and release hardening in milestone 14.

### Milestone 9 — AI-assisted PDF and image statement import

Outcome: supported statements can produce reviewable candidate transactions without autonomous ledger writes.

Scope:

- add upload scanning and temporary object lifecycle;
- implement text/OCR and OpenAI structured extraction behind adapters;
- validate model output, capture page evidence and confidence, and run statement reconciliation checks;
- reuse the import review and idempotent commit flow; and
- add clear disclosure before external AI processing.

Acceptance criteria:

- Supported synthetic PDF and image fixtures reach a review screen with candidate rows and evidence references.
- Invalid structured output, prompt injection inside a document, provider failure, timeout, and low confidence produce safe review or failure states.
- The model cannot invoke tools or write canonical transactions.
- No candidate row is committed without explicit confirmation by the authenticated owner.
- Statement totals and extracted rows are compared where the document provides reconciliation values; mismatches are prominent.
- Temporary files are inaccessible across users and are deleted by both normal and reconciliation cleanup paths.
- Provider request and application logs contain no statement text, prompts, raw output, or financial fields.
- Extraction quality is reported on a versioned synthetic evaluation set before enabling a format.

### Milestone 10 — Trends and recurring activity

Outcome: explainable period comparisons and recurring-series suggestions.

Scope:

- add equivalent-period comparison and category/merchant change detection;
- add deterministic recurring suggestions using merchant, cadence, and amount tolerances;
- add user confirmation, rejection, editing, and unlinking; and
- show the transactions supporting each result.

Acceptance criteria:

- Comparisons label both exact periods and use equivalent elapsed days for partial-month views.
- Recurring suggestions cite their supporting transactions and never become confirmed automatically.
- False-positive controls cover irregular merchants, split payments, refunds, transfers, and sparse history.
- User overrides survive recalculation and provider resync.
- All calculations remain in the shared finance package with deterministic tests.
- Results and caches remain strictly owner-scoped.

### Milestone 11 — Grounded AI explanations and memory controls

Outcome: a read-only finance explainer grounded in authorized calculation snapshots, with explicit memory management.

Scope:

- create calculation snapshots and minimized AI context;
- add structured explanation responses with evidence references and caveats;
- add conversation UI and failure states;
- add suggested, approved, active, disabled, expired, and deleted user-fact states; and
- add memory inspect, approve, edit, delete, disable, and re-enable controls.

Acceptance criteria:

- The model receives verified calculation outputs rather than unrestricted raw transaction history by default.
- Every financial value in an accepted response references a supplied calculation and period; unsupported references are rejected.
- Synthetic evaluations cover hallucinated totals, stale data, missing context, adversarial user text, and advice boundaries.
- AI or provider failure never blocks dashboard, budget, import, or manual-entry workflows.
- Suggested memories require user approval before future use.
- Users can inspect, edit, delete, and disable memory independently of conversation deletion.
- Cross-user tests cover conversations, snapshots, facts, caches, jobs, and exports.
- Logs record model/prompt versions and latency only, not prompt, response, memory, or financial content.

### Milestone 12 — Plaid connection and synchronization

Outcome: users can connect a bank account and idempotently synchronize transactions without exposing provider secrets.

Scope:

- implement Link-token creation and public-token exchange;
- add managed envelope encryption for access tokens;
- add item/account records, initial and cursor-based transaction sync, verified webhooks, retries, health, and disconnect;
- map added, modified, and removed transactions while preserving user category overrides; and
- add reconciliation and duplicate-management tooling.

Acceptance criteria:

- Plaid access tokens and service secrets never appear in API responses, client bundles, logs, metrics, fixtures, or error reports.
- Public-token exchange is authenticated, owner-scoped, and idempotent.
- Webhook authenticity is verified before work is enqueued; webhook bodies cannot select an application user.
- Replaying webhooks and sync jobs produces no duplicate canonical transactions.
- Cursor updates and transaction mutations are atomic or safely recoverable.
- Added, modified, removed, pending-to-posted, and disconnected-item fixtures pass integration tests.
- User category and merchant overrides survive provider changes where identity can be reconciled.
- Key rotation and account disconnect have tested runbooks.

### Milestone 13 — Expo mobile and FCM notifications

Outcome: a focused mobile experience with privacy-preserving, opted-in push notifications.

Scope:

- scaffold the Expo app using shared contracts and validation;
- add authentication, account/budget summary, transaction list, category correction, import-status, and AI explanation views;
- add secure device registration and notification preferences; and
- add budget-risk, large-transaction, recurring-change, and goal-event notification intents as supported by implemented features.

Acceptance criteria:

- iOS and Android builds pass the documented local or CI build path.
- A synthetic user can sign in, view authorized data, correct a category, and sign out on both platforms.
- Session material uses platform-secure storage; no provider secret or raw financial cache remains after sign-out.
- Device tokens are owner-scoped and disabled after sign-out, revocation, or invalid-provider response.
- Push is opt-in by event type, honors quiet hours and cooldowns, and is deduplicated.
- Default notification content reveals no balance, amount, merchant, category, or transaction description on a lock screen.
- FCM failure cannot roll back financial mutations or create repeated alerts.

### Milestone 14 — Security, privacy, operations, and release hardening

Outcome: evidence that the selected release scope can operate safely and recoverably.

Scope:

- threat model all trust boundaries and high-risk data flows;
- complete dependency, secret, static-analysis, upload, authorization, and log-redaction checks;
- implement export, account deletion, provider disconnect, retention cleanup, and audit workflows;
- define backup, restore, migration, rollback, incident, key-rotation, and provider-outage runbooks;
- load-test critical API and job paths with synthetic data; and
- complete accessibility, privacy, and release checklists.

Acceptance criteria:

- The threat model has owners and mitigations for all high-severity findings; no unaccepted critical or high finding remains.
- Automated cross-user tests cover every user-owned route, job, object, cache, and provider callback in the release scope.
- Secret scanning and log-capture tests find no secret or financial payload across representative success and failure paths.
- Export and deletion workflows are authenticated, observable, retryable, and meet the approved timing policy.
- A backup is restored into an isolated environment and verified with documented evidence.
- Migration rollback or forward-recovery is exercised for the release migration set.
- Performance objectives are defined and met for transaction lists, dashboard calculations, import confirmation, and background-job backlog.
- Critical web and mobile flows pass the agreed accessibility checks.
- Product documentation accurately distinguishes shipped, beta, disabled, and future capabilities.
- A named release owner signs off on security, privacy, operations, and product acceptance evidence.

## 4. Dependency order

```text
0 Specification
      |
1 Foundation
      |
2 Finance core
      |
3 Auth + database + isolation
      |
4 Manual API
      |
5 Manual web
      |
6 Dashboard -> 7 Budgets -> 8 CSV import
      |              |             |
      +--------------+-------------+
                     |
        9 Statement AI import
       10 Trends and recurring
       11 AI explanations and memory
       12 Plaid sync
                     |
       13 Mobile and notifications
                     |
       14 Release hardening (continuous, final gate)
```

Milestones 9–12 may be developed in a different order after milestone 8 if product priorities change, but each must preserve the established ledger, isolation, and import contracts. Milestone 14 activities begin early and act as the final gate.

## 5. Deferred decisions and evidence needed

Before milestone 3:

- confirm Firebase Authentication or select another provider behind the same adapter;
- select local and CI PostgreSQL strategy; and
- decide whether the deployment pooler can safely support transaction-local RLS identity.

Before milestone 9:

- collect representative redacted statement formats;
- approve file size/type limits, scanning, storage, retention, and AI data processing; and
- define the extraction accuracy threshold per supported format.

Before milestone 12:

- create Plaid environments and webhook routing;
- select managed key storage and token rotation procedures; and
- define reconciliation expectations for pending, modified, removed, and duplicate activity.

Before milestone 13:

- approve notification copy, quiet hours, threshold defaults, and privacy settings; and
- decide Expo build, signing, store, and release ownership.

Before public release:

- confirm jurisdictions, age restrictions, privacy terms, data-processing vendors, retention periods, support model, RPO/RTO, and incident contacts.

## 6. Exact recommended next prompt

```text
Prompt 2 — Implement the deterministic finance domain core

You are the lead engineer for the personal-finance application. Inspect the entire repository and follow every AGENTS.md instruction. Read README.md, docs/product-spec.md, docs/architecture.md, and docs/development-plan.md before changing files.

Implement only Milestone 2 — Domain contracts and deterministic finance core from docs/development-plan.md. Do not add a database, Prisma, authentication, API product routes, product UI, imports, AI, Plaid, Firebase, or notifications yet.

Build framework-independent financial entities and deterministic calculations in packages/domain. Define transport-safe validation and DTO schemas in packages/contracts without exposing framework or database models. Represent authoritative money without JavaScript binary floating-point arithmetic, make time zone, period, pending policy, currency, and calculation version explicit inputs, and preserve the transaction direction rules in docs/product-spec.md.

Implement and test account, transaction, category, merchant, budget, money, period, and calculation-result models plus normalization and calculations for spending, income, cash flow, category totals, merchant totals, balances, net worth, period comparison, and budget status. Include trace metadata that makes results reproducible. Use only synthetic fixtures.

Add exhaustive unit and invariant tests for debit and credit direction, transfers, refunds, pending versus posted transactions, empty data, zero budgets, unsupported precision, invalid currency and dates, rounding, month and year boundaries, and daylight-saving transitions. Keep packages/domain free of database, HTTP, framework, file-system, AI, random, and implicit-clock dependencies.

Preserve useful existing documentation. If an implementation detail conflicts with the specification, make the smallest reversible choice and record it rather than silently changing product scope.

Run pnpm format:check, pnpm lint, pnpm typecheck, pnpm test, and pnpm build. Finish with: files changed, decisions made, validation performed, Milestone 2 acceptance criteria status, unresolved issues, and the exact recommended prompt for Milestone 3.
```

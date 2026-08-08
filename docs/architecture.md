# Architecture

## 1. Status and scope

This document defines the target architecture. Milestones 1 and 2 implemented the monorepo foundation and the shared financial contracts and deterministic domain core by 2026-08-08. Product routes and screens, persistence, authentication, and external integrations remain unimplemented.

Exact implemented calculation semantics are documented in [domain-rules.md](domain-rules.md).

The architecture optimizes first for financial correctness, strict user isolation, reviewable imports, incremental delivery, and the ability to add Plaid, AI, mobile, and push notifications without exposing secrets to clients.

## 2. System context

```text
Web user -- Next.js web ----\
                              NestJS API ---- PostgreSQL
Mobile user -- Expo app ----/     |  |
                                  |  +---- temporary object storage
                                  |
                  +---------------+----------------+
                  |               |                |
                Plaid           OpenAI            FCM
                  |
              verified webhooks
```

Only the NestJS API and its workers may access PostgreSQL, Plaid access tokens, OpenAI credentials, Firebase service credentials, or unredacted temporary statement objects. Web and mobile clients are untrusted presentation layers.

## 3. Monorepo boundaries

```text
apps/
  api/                   NestJS HTTP API and worker entry points
  mobile/                Expo React Native client
  web/                   Next.js App Router client
packages/
  config/                shared TypeScript, lint, format, and test config
  contracts/             transport schemas, DTOs, and API client types
  domain/                pure entities, normalization, and finance calculations
  ui/                    proven cross-platform primitives only
```

Rules:

- `packages/domain` is pure TypeScript. It performs no database, network, file-system, clock, random, UI, or AI calls.
- `packages/contracts` contains transport shapes, not Prisma models. Database entities never become public API contracts by accident.
- Apps may depend on packages; shared packages may not depend on apps.
- The web and mobile apps never import server-only configuration or Prisma.
- Dates, exchange assumptions, and “now” are explicit function inputs to deterministic calculations.

Use pnpm workspaces. A task runner may be added only if it materially improves caching after the basic scripts are established.

## 4. Runtime components

### 4.1 Next.js web

The web app owns browser presentation, accessible forms, optimistic UI where safe, import review, dashboard visualization, memory controls, and session UX. It calls the API through a typed client generated from or checked against the API contract.

Next.js server capabilities must not become a second business backend. Server components may compose presentation data but must use the same API authorization boundary as the mobile app. Secrets remain in the API service.

### 4.2 Expo React Native

The mobile app consumes the same API contracts and reuses validation and pure finance display helpers where appropriate. It stores only the minimum session material supported by the auth provider in platform-secure storage. It never stores Plaid access tokens or service credentials.

Expo is introduced after web workflows and API contracts stabilize. FCM device registration and notification preferences are authenticated API operations.

### 4.3 NestJS API

The API is a modular monolith for the MVP. Suggested modules are:

```text
auth                users               accounts
transactions        categories          budgets
analytics           imports             recurring
ai                  memory              plaid
notifications       audit               health
```

Controllers validate transport input and call application services. Application services enforce ownership and coordinate domain work. Repository adapters contain Prisma queries. Provider adapters isolate Firebase, Plaid, OpenAI, object storage, and the job queue.

No controller accepts a trusted `userId` from a request body, query, or route for ordinary user operations. Ownership originates from the verified auth principal.

### 4.4 PostgreSQL and Prisma

PostgreSQL is the system of record. Prisma manages schema and migrations. Financial amounts use exact database numeric types and are represented at TypeScript boundaries as decimal strings or validated integer minor units, never JavaScript `number` for authoritative arithmetic.

All schema changes use reviewed forward migrations. Production schema changes never rely on `db push`.

### 4.5 Background jobs

Imports, Plaid sync, AI extraction, deletion, and notifications run as jobs. The initial adapter uses a PostgreSQL-backed queue to avoid adding Redis before workload requires it.

Every job includes a stable job ID, owner ID, operation ID, attempt count, and non-sensitive status. Handlers are idempotent, use bounded retries with backoff, and move terminal failures to an inspectable dead-letter state.

The queue is an adapter: a later move to Redis or a cloud queue must not change domain services or API contracts.

### 4.6 Temporary object storage

Uploaded statement files live in private, encrypted, temporary object storage. The database records ownership, content hash, media type, size, scan status, retention deadline, and processing status—not the file body.

Access uses short-lived server-generated URLs or server streams. Files are deleted after processing according to the approved retention policy, and a scheduled reconciliation job removes or reports orphaned objects.

## 5. Domain and data model

The first schema should include these conceptual records:

| Record                   | Purpose                                             | Important constraints                                                 |
| ------------------------ | --------------------------------------------------- | --------------------------------------------------------------------- |
| `User`                   | Application identity and preferences                | unique auth subject; timezone; lifecycle status                       |
| `Account`                | Manual or connected financial account               | owner; currency; type; source; archived state                         |
| `Transaction`            | Canonical activity record                           | owner and account; non-negative amount; direction; status; provenance |
| `TransactionLink`        | Transfer, refund, or replacement relationship       | both transactions must share an owner                                 |
| `Category`               | System or user-defined classification               | user categories are owner-scoped; stable system keys                  |
| `MerchantOverride`       | User correction for normalization                   | owner-scoped; preserves raw description                               |
| `Budget`                 | Monthly category target                             | unique owner/category/month; exact amount                             |
| `ImportBatch`            | File import lifecycle                               | owner; hash; source; status; idempotency key                          |
| `ImportRow`              | Staged candidate transaction                        | owner inherited and checked; validation and confidence state          |
| `RecurringSeries`        | User-confirmed or suggested pattern                 | owner; cadence; tolerance; confirmation status                        |
| `CalculationSnapshot`    | Optional trace of inputs/version for AI grounding   | owner; period; calculator version; expiry                             |
| `AiConversation`         | User-visible conversation metadata                  | owner; retention and deletion state                                   |
| `UserFact`               | Explicit AI memory                                  | owner; source; status; expiry; editable value                         |
| `PlaidItem`              | Connected institution and encrypted token reference | owner; cursor; health; never returned to clients                      |
| `DeviceRegistration`     | FCM token metadata                                  | owner; platform; active state; encrypted or access-restricted token   |
| `NotificationPreference` | Opt-in event settings and quiet hours               | one owner-scoped configuration                                        |
| `AuditEvent`             | Security and lifecycle evidence                     | actor; action; target type/id; no financial payload                   |

Every user-owned table carries `userId` even where it can be derived through a parent. This deliberate denormalization makes ownership filters explicit and supports database defense-in-depth constraints.

### 5.1 Money representation

- Store currency as an ISO 4217 code.
- Store exact amounts using `numeric(19,4)` initially, sufficient for provider normalization and common currencies.
- Serialize exact values as decimal strings in API contracts.
- Convert to an integer minor-unit representation inside finance calculations using currency metadata and an explicit rounding policy.
- Reject unsupported precision rather than rounding silently.
- Store transaction amount as an absolute value plus `debit` or `credit` direction.

The initial UI and aggregation support USD only, while the schema prevents a future destructive migration if additional currencies are added. Cross-currency totals remain forbidden until an explicit exchange-rate design exists.

### 5.2 Time representation

- Persist instants in UTC.
- Persist source transaction dates separately where providers expose date-only values.
- Store an IANA time zone on the user.
- Compute budget periods with an explicit time zone and half-open interval `[start, end)`.
- Never depend on the API host’s local time zone.

## 6. API design

Use versioned REST endpoints with OpenAPI as the machine-readable contract. Zod or an equivalent schema library may define shared validation, but there must be one authoritative generation direction to avoid drift.

API conventions:

- Authenticate every non-public route.
- Return stable error codes and correlation IDs, not stack traces.
- Use cursor pagination for transactions and conversations.
- Accept an idempotency key for import confirmation, Plaid exchange, and retry-prone creates.
- Support optimistic concurrency for user edits that risk overwriting newer provider data.
- Do not expose provider payloads or internal database IDs unnecessarily.
- Treat exports as asynchronous jobs when data volume warrants it.

Analytics endpoints call `packages/domain` with authorized, normalized records. Clients do not upload a financial total for the server to trust.

## 7. Authentication and isolation

### 7.1 Authentication decision

Use Firebase Authentication initially because the product already requires Firebase Cloud Messaging and Firebase supports web and mobile clients. Hide it behind an `IdentityVerifier` interface so another OIDC provider can replace it without changing domain code.

The API verifies token signature, issuer, audience, expiry, and revocation policy. It maps the provider subject to an internal `User`. Email is profile data, not an authorization key.

### 7.2 Authorization invariant

For any authenticated operation:

```text
principal -> internal user -> owner-scoped service -> owner-scoped repository query
```

Repository methods require `userId` and include it in the same query as the target record ID. “Load by ID, then compare owner” is avoided where a single owner-scoped query is possible.

Workers receive immutable owner context from the job record and re-check ownership before accessing records or objects. Cache keys include owner ID. AI snapshots, exports, imports, and notification registrations follow the same rule.

### 7.3 Defense in depth

- Cross-user integration tests run against every user-owned resource.
- Prisma middleware or extensions may assert presence of owner filters, but are not the sole control.
- PostgreSQL row-level security is evaluated in milestone 3 with connection-pooling tests. It may be enabled only if each request/job can reliably set and clear transaction-local identity; unsafe session-level variables are prohibited.
- Administrative support access is absent from the MVP. A later support tool needs separate roles, reason capture, audit, and explicit design.

## 8. Deterministic finance engine

The finance package owns calculations such as:

```text
calculateAccountBalance
calculateCashFlow
calculateCategoryTotals
calculateMerchantTotals
calculateBudgetStatus
calculateNetWorth
comparePeriods
forecastMonthEndSpend
detectLargeTransaction
suggestRecurringSeries
```

Each function receives normalized records plus an explicit calculation context containing currency, time zone, period, pending policy, and calculator version. Each returns values and trace metadata describing its period and included record IDs or counts.

Tests include examples, edge cases, and invariants. AI prompts and UI copy never reimplement these calculations.

## 9. Import architecture

### 9.1 CSV

CSV upload uses deterministic parsing with encoding and delimiter detection, explicit column mapping, source-specific date and sign normalization, validation, preview, and confirmation. Formula-like cell content is treated as text, and exported CSV values are escaped to prevent spreadsheet injection.

Deduplication uses, in order:

1. provider or source transaction identifier when available;
2. batch and row identity for confirmation retries; and
3. an owner/account-scoped fingerprint of stable normalized fields as a duplicate warning, not an automatic deletion in ambiguous cases.

### 9.2 PDF and image statements

Document extraction is an asynchronous pipeline:

```text
upload -> scan -> text/OCR -> model extraction -> schema validation
       -> reconciliation checks -> user review -> idempotent commit
```

The model returns a strict structured result with source-page references and per-field confidence where supported. Arithmetic checks compare extracted rows with visible statement summaries when available. Low-confidence or inconsistent rows require correction or exclusion.

The original file is sent to an AI provider only after the UI gives a clear disclosure and the retention/data-processing configuration is approved. A local OCR/text extraction path should be preferred when it can minimize data sent externally.

## 10. AI architecture

### 10.1 Grounded explanations

The API creates a compact `FinancialInsightContext` from authorized deterministic outputs. It contains period, freshness, currency, verified metrics, calculation references, user-selected goals, and approved active facts.

The model returns structured sections such as summary, evidence references, caveats, and suggested actions. The server validates the response and rejects references not present in the supplied context.

AI is read-only for canonical accounts, transactions, and budgets. Any later write-capable assistant requires a preview-confirm-commit tool boundary and a separate security review.

### 10.2 Memory

The memory service stores discrete, user-visible facts. Suggested facts are staged until the user approves them. Facts have active, disabled, deleted, or expired status. Retrieval is owner-scoped and filtered by purpose.

Conversation retention and memory retention are independent. Deletion workflows are testable and auditable without retaining deleted content in application logs.

### 10.3 Failure handling

- Timeouts, rate limits, and invalid structured output produce a recoverable UI state.
- AI output is never cached across users.
- Model and prompt versions are recorded without logging prompt content.
- Safety and accuracy evaluation uses synthetic financial scenarios.

## 11. Plaid architecture

1. An authenticated client asks the API for a Link token.
2. The API creates a token associated with the internal user using non-sensitive client metadata.
3. The client completes Plaid Link and sends the public token to the API over TLS.
4. The API idempotently exchanges it, envelope-encrypts the access token, and records the item.
5. A job performs initial `/transactions/sync` processing with the stored cursor.
6. Verified webhooks enqueue incremental sync by Plaid item identity.
7. Added, modified, and removed transactions are applied transactionally and analytics caches are invalidated.

Token encryption uses a managed key service and versioned ciphertext metadata. Rotation can rewrap data without disconnecting users. Tokens, public tokens, request payloads, and raw webhook bodies are excluded from logs.

## 12. Notifications

The API stores authenticated device registrations and preferences. Domain events create notification intents; a worker applies preferences, quiet hours, cooldowns, and deduplication before calling FCM.

Default lock-screen content is generic, such as “You have a new budget update.” Sensitive details require an explicit future preference and privacy review. Revoked or invalid tokens are disabled after provider feedback.

## 13. Observability and logging

Adopt structured, allowlisted logging. Permitted examples include timestamp, severity, environment, service, route template, status, latency, correlation ID, job type, attempt, and opaque internal identifiers where policy allows.

Never log:

- authorization headers, cookies, credentials, or provider tokens;
- request or response bodies for financial endpoints;
- raw URLs or query strings that may contain identifiers;
- account numbers, balances, transaction descriptions, merchant names, or statement text;
- AI prompts, completions, embeddings, or memory values; or
- raw Plaid, OpenAI, Firebase, or webhook payloads.

Metrics use bounded-cardinality labels. Error reporting applies the same redaction policy before transmission.

## 14. Security controls

- TLS for all network paths and encryption at rest for data stores.
- Field-level envelope encryption for Plaid tokens and similarly sensitive provider credentials.
- Secret manager injection at runtime; no secrets in source, images, client bundles, fixtures, or logs.
- CSRF protection where cookie-based browser flows exist; strict origin and CORS policy.
- Input size limits, MIME verification, malware scanning, decompression limits, and parser timeouts for uploads.
- Rate limits by principal and operation, with stricter controls for auth, upload, AI, and provider endpoints.
- Dependency, secret, static-analysis, and migration checks in CI.
- Synthetic data only outside approved production systems.
- Data export, disconnect, deletion, and key-rotation runbooks before public release.

## 15. Deployment topology

Use separate development, staging, and production projects with distinct databases, buckets, provider applications, credentials, encryption keys, and Firebase configuration. Production data never populates lower environments.

Deploy web, API, and worker as independently scalable artifacts from the same reviewed commit. Migrations run as a controlled release step with backup and rollback planning. Health checks distinguish liveness from dependency readiness.

The specific cloud vendor is intentionally unresolved. The architecture requires managed PostgreSQL, private object storage, a key-management service, secret management, HTTPS ingress, and observable compute.

## 16. Key risks and mitigations

| Risk                                                 | Consequence                        | Mitigation                                                                           |
| ---------------------------------------------------- | ---------------------------------- | ------------------------------------------------------------------------------------ |
| Incorrect sign, transfer, refund, or period handling | Misleading budgets and advice      | explicit normalized model; pure functions; invariant and reconciliation tests        |
| Missing owner filter                                 | Financial data exposure            | server-derived identity; owner-scoped repositories; cross-user tests; RLS evaluation |
| AI extraction error                                  | Incorrect ledger entries           | staging, schema validation, reconciliation, confidence UI, explicit confirmation     |
| Duplicate import or Plaid event                      | Double-counted spending            | idempotency keys, source IDs, transactional cursor updates, duplicate warnings       |
| Secret or financial data in logs                     | Privacy and security incident      | allowlisted logging, redaction tests, body logging disabled                          |
| Provider outage or changed data                      | Missing or stale view              | job retries, freshness states, reconciliation, no destructive fallback               |
| Firebase coupling                                    | Difficult auth migration           | internal identity and notification adapters                                          |
| Queue load on PostgreSQL                             | Database contention                | metrics and adapter boundary; move queue when measured thresholds are exceeded       |
| Statement retention ambiguity                        | Excess privacy exposure            | short temporary retention, deletion reconciliation, product decision before beta     |
| Branch/document drift                                | Team builds from stale assumptions | default-branch source of truth, doc checks, ADRs, reviewed milestones                |

## 17. Decisions and open architecture questions

Accepted reversible decisions:

- NestJS modular monolith rather than microservices.
- REST plus OpenAPI rather than GraphQL.
- Firebase Authentication behind an adapter.
- Prisma migrations on PostgreSQL.
- Exact decimal storage and deterministic minor-unit calculations.
- PostgreSQL-backed jobs behind an adapter.
- Temporary private object storage for statement files.
- Web-first delivery, then Expo mobile.

Open questions:

1. Which cloud, object storage, key manager, and secret manager will be used?
2. Can PostgreSQL RLS be implemented safely with the selected Prisma deployment and pooling mode?
3. What provider and configuration satisfy the approved statement and AI data-retention policy?
4. What file scanning service is available in the deployment environment?
5. What recovery-point and recovery-time objectives apply before beta?
6. When do workload metrics justify a separate queue or analytics read model?

Changes to an accepted decision should be captured in a short architecture decision record before implementation diverges.

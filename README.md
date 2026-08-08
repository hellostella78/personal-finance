# Personal Finance

A privacy-conscious personal-finance application for tracking accounts, transactions, category budgets, spending trends, recurring activity, and verified AI explanations across web and mobile clients.

## Repository status

Milestones 1 and 2 are implemented. The repository contains health-only Next.js, Expo, and NestJS applications; strict shared tooling; transport-safe financial contracts; a framework-independent deterministic finance core; synthetic fixtures; local PostgreSQL Compose configuration; tests; and CI quality gates.

Authentication, persistence, Prisma, database schemas, financial API routes, Plaid, OpenAI, Firebase, and product screens are not implemented yet.

## Product principles

- Users can begin with manual accounts and transactions; Plaid is a later integration.
- Financial totals are calculated by deterministic, tested TypeScript functions.
- AI explains verified results and assists with statement extraction; it does not become the source of truth for financial totals.
- AI-extracted transactions enter a reviewable staging area and are never silently posted.
- AI memory is explicit, editable, removable, and optional.
- Authentication and server-derived user identity protect every user-owned record.
- Plaid tokens and service secrets remain on trusted server infrastructure.
- Logs exclude secrets, raw financial records, statement contents, and AI prompts containing financial context.

## Target architecture

```text
             Next.js web          Expo React Native
                    \              /
                     Shared TypeScript
                 contracts and domain
                             |
                        NestJS API
                  Prisma + PostgreSQL
                             |
        Plaid      OpenAI      Firebase Cloud Messaging
```

The default implementation choices are:

| Area             | Decision                                                               |
| ---------------- | ---------------------------------------------------------------------- |
| Repository       | pnpm TypeScript monorepo                                               |
| Web              | Next.js with React and TypeScript                                      |
| Mobile           | React Native with Expo                                                 |
| API              | NestJS on Node.js                                                      |
| Contracts        | Shared TypeScript schemas and generated OpenAPI                        |
| Database         | PostgreSQL with Prisma migrations                                      |
| Authentication   | Firebase Authentication behind an internal auth adapter                |
| Bank connections | Plaid, added after manual entry and import workflows                   |
| AI               | OpenAI with structured outputs, minimized context, and verified inputs |
| Push             | Firebase Cloud Messaging                                               |
| Background work  | A PostgreSQL-backed queue behind a job adapter for the MVP             |

## Documentation

- [Product specification](docs/product-spec.md) defines scope, behavior, requirements, assumptions, and open product questions.
- [Architecture](docs/architecture.md) defines system boundaries, data ownership, security controls, and technical decisions.
- [Development plan](docs/development-plan.md) divides implementation into small milestones with acceptance criteria.
- [Financial domain rules](docs/domain-rules.md) documents money, sign, period, lifecycle, budget, trace, and duplicate conventions.

The earlier Draft-branch implementation plan was incorporated into these documents. References in that plan to an existing static dashboard were corrected because no dashboard code exists on the default branch.

## Repository layout

```text
apps/
  api/             NestJS API with GET /health only
  mobile/          Expo React Native status screen
  web/             Next.js status page
packages/
  config/          shared TypeScript, ESLint, and Prettier configuration
  contracts/       transport-safe health and financial schemas
  domain/          exact money, entities, calculations, and fixtures
  ui/              intentionally empty until cross-platform reuse is proven
infrastructure/
  compose.yaml     local PostgreSQL service
```

## Local setup

### Prerequisites

- Node.js `24.14.0`, as pinned in `.node-version` and `.nvmrc`
- pnpm `11.16.0`, as pinned in `package.json`
- Docker Desktop or another Docker Compose implementation for local PostgreSQL

From the repository root:

```powershell
Copy-Item .env.example .env
pnpm install --frozen-lockfile
pnpm dev:services
pnpm dev
```

On macOS or Linux, replace the first command with `cp .env.example .env`.

The local endpoints are:

- web status page: `http://localhost:3000`
- API health endpoint: `http://localhost:4000/health`
- Expo development server: the URL printed by Expo, normally starting on port `8081`
- PostgreSQL: `localhost:5432` using the development-only values copied from `.env.example`

Stop the application processes with `Ctrl+C`, then stop PostgreSQL with:

```text
pnpm services:down
```

The API validates `NODE_ENV`, `API_PORT`, and `DATABASE_URL` on startup. The web and mobile apps validate their public application-environment values. `.env` is ignored by Git; `.env.example` contains only documented local defaults.

## Root commands

| Command              | Purpose                                              |
| -------------------- | ---------------------------------------------------- |
| `pnpm dev`           | Start the web, mobile, and API development processes |
| `pnpm dev:web`       | Start only Next.js                                   |
| `pnpm dev:mobile`    | Start only Expo                                      |
| `pnpm dev:api`       | Start only NestJS                                    |
| `pnpm dev:services`  | Start local PostgreSQL                               |
| `pnpm services:down` | Stop local PostgreSQL                                |
| `pnpm build`         | Build all applications and buildable packages        |
| `pnpm typecheck`     | Run strict TypeScript checks                         |
| `pnpm lint`          | Run ESLint with zero warnings                        |
| `pnpm test`          | Run Vitest unit tests                                |
| `pnpm format:check`  | Verify Prettier formatting                           |

## Delivery order

1. ~~Establish the monorepo and quality gates.~~ Completed in Milestone 1.
2. ~~Define shared domain contracts and deterministic finance calculations.~~ Completed in Milestone 2.
3. Add the database, authentication boundary, and per-user isolation tests.
4. Deliver manual accounts and transactions on the web.
5. Add the dashboard, categories, budgets, trends, and recurring activity.
6. Add deterministic CSV import, then review-first AI statement extraction.
7. Add grounded AI explanations and user-managed memory.
8. Add Plaid synchronization.
9. Add the Expo mobile client and FCM notifications.
10. Complete security, privacy, operational, and release hardening.

See [docs/development-plan.md](docs/development-plan.md) for the testable acceptance criteria.

## Scope boundaries

The initial product is for one individual managing their own finances in USD. Shared households, multi-currency aggregation, money movement, bill payment, tax preparation, credit decisions, and personalized securities trading advice are outside the MVP. These boundaries can be revisited after the core ledger and isolation controls are proven.

## Security reporting

Do not place real financial data, bank statements, access tokens, API keys, or user identifiers in issues, test fixtures, screenshots, or logs. Use synthetic data for development and testing.

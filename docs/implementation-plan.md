# Implementation Plan

This plan adapts the app roadmap to a React, React Native, shared TypeScript, Node.js, PostgreSQL, Plaid, OpenAI, Firebase, and push-notification architecture.

## 1. Monorepo foundation

Use a TypeScript monorepo so the web app, mobile app, backend, and shared finance logic stay consistent.

Suggested package layout:

```text
apps/
  web/                 # Next.js app
  mobile/              # React Native app
  api/                 # Node.js backend
packages/
  shared/              # Types, schemas, utilities
  analytics/           # Budget and spending calculations
  ui/                  # Optional shared design tokens/components
```

The first shared package should include transaction, account, budget, goal, recommendation, and user-memory types. Add schema validation with a library such as Zod so frontend and backend data contracts stay aligned.

## 2. Data-driven web dashboard

Start with the existing static dashboard and rebuild it as a Next.js page rendered from fixture data. Keep the same product sections:

- overview cards,
- category breakdowns,
- savings opportunities,
- budget progress,
- net worth,
- investment and goal planning.

The goal is to remove hardcoded UI calculations and prove that the dashboard can be generated from account, transaction, budget, and goal data.

## 3. Shared analytics engine

Build financial calculations in `packages/analytics` before adding AI. The AI should consume these outputs instead of calculating money facts inside prompts.

Core functions:

```text
getMonthlySpend(userId, month)
getCategoryTotals(userId, startDate, endDate)
getMerchantTotals(userId, startDate, endDate)
getBudgetVsActual(userId, month)
forecastMonthEndSpend(userId, month)
getNetWorth(userId)
detectCategorySpike(userId, categoryId)
detectLargePurchase(userId, threshold)
detectRecurringSubscriptionChange(userId)
```

## 4. Manual import MVP

Before Plaid, add CSV/JSON imports. This lowers integration complexity and lets you validate whether the analytics and recommendations are useful.

Import flow:

1. User uploads a CSV or JSON export.
2. Backend parses and normalizes transactions.
3. Categorization rules assign initial categories.
4. User corrects categories.
5. App saves user category overrides as future rules.
6. Dashboard and budgets recalculate.

## 5. Node.js API and PostgreSQL

Build the backend as a modular Node.js API. NestJS is the strongest default if you want structure, dependency injection, and clear module boundaries. Fastify is a strong option if you prefer a lighter API layer. Express is acceptable for a smaller prototype.

Recommended modules:

```text
auth
users
accounts
transactions
categories
budgets
goals
analytics
recommendations
ai
plaid
notifications
memory
```

Minimum tables:

```text
users
accounts
transactions
categories
budgets
goals
user_facts
recommendations
ai_conversations
plaid_items
notification_preferences
```

## 6. AI spending explainer

The first AI feature should be a read-only explainer that receives compact analytics summaries.

Example prompt context should include:

- current month spending,
- previous period comparison,
- top category changes,
- top merchants,
- budget status,
- user goals,
- confirmed user facts.

The AI should not invent numbers. It should explain calculated facts, recommend next actions, and ask clarifying questions when context is missing.

## 7. Structured AI memory

Represent memory as editable facts, not hidden free-form transcripts.

Example fields:

```text
id
user_id
fact_type
fact_key
fact_value
source
confidence
created_at
updated_at
expires_at
```

Useful fact types:

- life event,
- financial goal,
- spending habit,
- recurring constraint,
- risk preference,
- merchant pattern,
- budget rule.

Add a memory manager UI so users can view, edit, delete, and disable memory.

## 8. Plaid sync

Add Plaid after manual imports and analytics are working.

Sync flow:

1. Backend creates a Plaid Link token.
2. User completes Plaid Link in Next.js or React Native.
3. Backend exchanges the public token for an encrypted access token.
4. Backend stores Plaid item and account metadata.
5. Initial transaction sync imports history.
6. Webhooks enqueue incremental sync jobs.
7. New transactions trigger categorization, budget recalculation, recommendations, and notifications.

## 9. React Native mobile app

Build React Native after the API contracts, shared types, and main dashboard flows are proven on the web.

Mobile-first features:

- account and budget summary,
- transaction alerts,
- AI coach chat,
- push notification preferences,
- quick category corrections,
- large purchase review.

## 10. Notifications

Use Firebase Cloud Messaging or a dedicated notification service for push delivery.

Start with simple notifications:

- large transaction posted,
- category budget reaches 80%,
- category is forecasted to exceed budget,
- subscription amount changed,
- paycheck arrived,
- savings or investment goal milestone reached.

## 11. Safety and compliance guardrails

- Provide budgeting and educational insights before investment recommendations.
- Avoid telling users to buy or sell specific securities in the MVP.
- Add clear disclaimers around projections and investment-related content.
- Keep AI outputs grounded in deterministic calculations.
- Give users control over account data, AI memory, and notifications.

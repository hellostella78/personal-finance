# Personal Finance AI App

A personalized budget and finance app that uses AI spending analysis to help users understand where their money goes, keep budgets up to date, and receive practical recommendations based on their own habits, goals, and account activity.

## Product direction

The app will connect to bank and investment accounts, live-update user account activity, automatically reflect new transactions in budgets, and provide an AI finance coach that can explain spending patterns and personalize recommendations from remembered user context.

## Target architecture

```text
                    React (Next.js)
                         │
      ┌──────────────────┴──────────────────┐
      │                                     │
   Web App                         React Native
                                  iOS + Android
      │                                     │
      └──────────────────┬──────────────────┘
                         │
                Shared TypeScript
                  Business Logic
                         │
                  Node.js Backend
             (Express / NestJS / Fastify)
                         │
                   PostgreSQL Database
                         │
     Plaid   OpenAI   Firebase   Push Notifications
```

## Recommended stack

| Layer | Choice | Purpose |
| --- | --- | --- |
| Web app | Next.js + React + TypeScript | Primary browser experience and fastest MVP iteration path |
| Mobile app | React Native + TypeScript | iOS and Android clients that share domain models and validation logic |
| Shared package | TypeScript workspace package | Reusable analytics, schemas, budget rules, and API types |
| Backend | Node.js with NestJS, Fastify, or Express | API, auth integration, Plaid sync, AI orchestration, and background jobs |
| Database | PostgreSQL | Users, accounts, transactions, budgets, goals, memories, recommendations |
| Bank sync | Plaid | Account linking, balances, transactions, and webhooks |
| AI | OpenAI API | Spending explanations, recommendation copy, memory summarization, chat coach |
| Auth / push | Firebase | Authentication option, mobile push notifications, and app messaging |

## Build order

1. Convert the existing static dashboard prototype into a data-driven Next.js web dashboard.
2. Move hardcoded demo values into JSON fixtures and shared TypeScript types.
3. Build deterministic analytics for spending totals, category trends, budget progress, net worth, and savings opportunities.
4. Add manual CSV/JSON import before live bank syncing.
5. Add a Node.js API backed by PostgreSQL.
6. Add an AI spending explainer that only receives calculated summaries, not unrestricted raw bank history.
7. Add Plaid account linking, transaction sync, and webhook-triggered budget recalculation.
8. Add React Native once the shared TypeScript business logic and API contracts are stable.
9. Add structured AI memory with user controls to view, edit, delete, and disable remembered facts.
10. Add push notifications for budget risk, large transactions, recurring subscription changes, and goal milestones.

## AI design principles

- Deterministic code calculates financial facts; AI explains and personalizes them.
- The AI should cite calculated totals, category deltas, budgets, goals, and known user facts when giving advice.
- Store AI memory as structured facts, not unbounded chat transcripts.
- Users must be able to inspect, edit, delete, or disable remembered facts.
- Avoid regulated investment advice in the MVP; focus on budgeting, cash-flow planning, education, and goal tracking.

## Security principles

- Encrypt Plaid access tokens and never expose them to frontend clients.
- Use row-level data isolation and audit logs for sensitive account events.
- Avoid logging raw transaction data or secrets.
- Send summarized financial context to AI systems whenever possible.
- Provide data deletion and AI memory controls from the start.

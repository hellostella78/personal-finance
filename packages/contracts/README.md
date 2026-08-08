# Contracts

Transport-safe Zod schemas and inferred TypeScript DTOs. The package includes the health contract plus user, account, transaction, category, merchant, budget, recurring-transaction, money, currency, period, pagination, trace, and spending-summary contracts.

Money minor units are canonical integer strings at transport boundaries. Financial DTOs are not database or Prisma models, and the package contains no HTTP implementation.

See [Financial Domain Rules](../../docs/domain-rules.md) for sign, lifecycle, period, and calculation conventions.

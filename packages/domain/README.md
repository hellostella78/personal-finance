# Domain

Framework-independent financial entities, exact money operations, normalization, calculations, duplicate warnings, and synthetic fixture builders.

The package has no runtime dependencies and performs no database, HTTP, file-system, framework, UI, provider, AI, random, or implicit-clock work. Authoritative money uses `bigint` minor units.

Public functions include:

- exact money parsing, serialization, addition, subtraction, summation, and ratio rounding;
- UTC and IANA-time-zone calendar-period construction;
- transaction validation, normalization, and income/expense/refund/transfer classification;
- spending, cash-flow, category, merchant, account-balance, net-worth, period-comparison, and budget calculations;
- duplicate-transaction candidate scoring; and
- deterministic synthetic builders for later application tests.

All calculation calls require explicit currency, period, pending policy, and calculator version. See [Financial Domain Rules](../../docs/domain-rules.md) for the complete conventions and assumptions.

# Build Journal

## 2026-04-07

- Initialized the documentation structure for architecture, learning, and AI workflows.
- Chose a modular monolith with domain-oriented service layers as the core backend architecture.
- Scaffolded the Next.js application and expanded the dependency set for Prisma, Zod, React Query, auth/session handling, and tests.
- Designed and implemented the Prisma schema for tickets, queues, requesters, comments, SLA snapshots, escalations, audit logs, tags, and saved views.
- Implemented signed-cookie auth, seeded internal users, queue-scoped RBAC, and route-level current-user resolution.
- Built REST endpoints for auth, dashboard, queues, ticket listing, ticket detail, ticket updates, comments, and lookup data.
- Added mocked notification contracts, SLA monitor/support summary job design, and an upload-intent API for attachment workflows.
- Built authenticated internal UI routes for dashboard, tickets, ticket detail, queues, and login.
- Added focused tests for workflow logic, SLA semantics, and service-level permission behavior.
- Verified the repo with `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build`.

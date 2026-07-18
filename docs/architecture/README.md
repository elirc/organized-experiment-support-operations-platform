# Architecture Docs

This folder explains how the support ticketing system is structured and why key technical decisions were made.

## Current direction

- Product: single-company customer support ticketing platform
- Stack: Next.js, React, TypeScript, Node.js, PostgreSQL, Prisma, Tailwind, Zod, React Query, REST APIs
- Architecture goal: backend-heavy, explicit business rules, clear module boundaries, production-style maintainability

## Reading order

1. `major-decisions.md`
2. `domain-model.md`
3. `database-design.md`
4. `auth-permissions.md`
5. `queue-and-sla-design.md`
6. `data-flow.md`
7. `frontend-backend-structure.md`
8. `testing-strategy.md`
9. `future-risks.md`

## Initial architectural focus

The first build slices optimize for:

- explicit domain modeling
- reviewable authorization
- centralized workflow logic
- service-layer backend design
- auditability
- incremental feature delivery in PR-sized chunks

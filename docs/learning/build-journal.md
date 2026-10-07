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

## Retrospective: the journal's claims against the code

The journal is a single day's entry. Each line was checked against the repository as it stands. Nothing here reconstructs history beyond what the files show; the repository has a single import commit, so the order of work cannot be verified.

| Journal claim | Verdict | Evidence |
| --- | --- | --- |
| Initialized docs for architecture, learning, AI workflows | **True** | `docs/architecture/` (10 files), `docs/learning/` (8), `docs/ai-workflows/` (8) |
| Chose a modular monolith with service layers | **True** | Routes delegate to `src/server/app-services.ts:16-19` services; see the retrospective in `docs/architecture/major-decisions.md` |
| Scaffolded Next.js and added Prisma, Zod, React Query, auth/session, test deps | **True** | `package.json`: `next` 16.2.2, `@prisma/client`, `zod`, `@tanstack/react-query`, `jose`, `bcryptjs`, `vitest` |
| Schema for tickets, queues, requesters, comments, SLA snapshots, escalations, audit logs, tags, saved views | **True** | 15 models in `prisma/schema.prisma`; saved views exist as a table only |
| Signed-cookie auth, seeded users, queue-scoped RBAC, route-level current-user resolution | **True, with gaps** | `src/server/auth/session.ts`; the RBAC scope has the list-endpoint holes F1 and F2, and the signing key has a hard-coded fallback (F4) |
| REST endpoints for auth, dashboard, queues, ticket list/detail/update, comments, lookups | **True** | 12 handlers in 10 route files; the dashboard and queues pages call services directly rather than these endpoints |
| Mocked notifications, SLA monitor/support summary job design, upload-intent API | **True as written** ("design"): the jobs exist and are never called; the upload intent points to a non-existent route | `src/server/jobs/*.ts`, `src/server/uploads/service.ts:12` |
| Internal UI routes for dashboard, tickets, ticket detail, queues, login | **True** | `src/app/(app)/*`, `src/app/login/page.tsx` |
| Focused tests for workflow logic, SLA semantics, service-level permissions | **True, thin** | 3 files, 8 cases (`docs/architecture/testing-strategy.md`) |
| Verified with `npm run lint`, `typecheck`, `test`, `build` | **Not re-verifiable here** | The scripts exist in `package.json`. No CI configuration or build output is committed, and they were not re-run for this revision because dependencies are not installed. |

## What the journal does not record

These are properties of the code that a later reader would want in a journal. They are stated as facts about the current files, not as claims about when they happened:

- SLA "pause" changes only the label (finding F6) and health is computed only on writes (F7).
- Editing a resolved ticket restamps `resolvedAt` (F8).
- The seed's SLA health values were written by hand and four of six disagree with the engine (F16).
- `.env.example` is referenced by the README and `pr-slices.md` but is not in the repository.

# Future Risks

## Known risk areas

- permission drift between UI assumptions and backend policy rules
- workflow complexity growing faster than current state model
- reporting queries becoming expensive without read-model tuning
- SLA semantics changing once real business rules are introduced
- attachment storage/security concerns
- notification delivery and idempotency
- audit volume growth

## Mitigation approach

- centralize policies and state transitions
- keep dashboard queries isolated and reviewable
- document decisions as they are made
- write tests around operationally risky behaviors

## Current known gaps

- attachments currently expose an upload-intent contract, but not a real blob storage implementation
- notification and job logic is intentionally mocked to console-oriented flows rather than a durable queue/worker setup
- saved views exist in the schema but do not yet have UI or API coverage
- current auth is intentionally simple and should be swapped for a fuller identity solution if this became a real product

## The listed risks, checked against today's code

Each risk above is real; several have already materialised. Finding numbers refer to `docs/architecture/README.md`.

| Listed risk | Already visible? | Evidence |
| --- | --- | --- |
| Permission drift between UI and backend | **Yes, harmlessly.** The UI shows every control to every role; the server refuses. | `src/features/tickets/ticket-detail-screen.tsx:169-181`; `docs/architecture/frontend-backend-structure.md` |
| Workflow complexity outgrowing the state model | **Starting.** Timestamps are derived from the resulting status rather than from the transition, which already produces wrong `resolvedAt` values (F8) and lets `escalated -> closed` skip resolution. | `src/server/modules/tickets/service.ts:213-220` |
| Expensive reporting queries | **Yes, by design.** Dashboards and queue summaries load every ticket in scope, twice for the dashboard. | `src/server/repositories/prisma/prisma-dashboard-repository.ts:18-46`, `prisma-queue-repository.ts:48-60` |
| SLA semantics changing | **The current semantics are already incomplete.** No real pause (F6), no time-based re-evaluation (F7). | `src/server/modules/shared/sla-engine.ts:84-105` |
| Attachment storage/security | **Yes.** Unchecked intents with path segments in the key (F14). | `src/server/uploads/service.ts:6-17`, `src/app/api/uploads/route.ts:10` |
| Notification delivery and idempotency | **Not yet reachable.** No code sends notifications from a request, and the jobs are uncalled. If wired as written, the monitor job would re-notify the same tickets every run. | `src/server/jobs/sla-monitor-job.ts:20-42` |
| Audit volume growth | **Not a concern at this scale.** Each mutation writes one row per changed field (`service.ts:147-211`). The bigger risk is audit *gaps*: tags, SLA changes and escalation rows are not audited. | `service.ts:237` |

## Risks the list does not mention

| Risk | Severity | Evidence |
| --- | --- | --- |
| Queue scope bypass on the list endpoint | High | F1, F2 |
| Hard-coded fallback signing secret | High if deployed without `AUTH_SECRET` | F4, `src/lib/env.ts:1,8` |
| Lost updates under concurrency | Medium | F9 |
| Ticket reference collisions surfacing as 500s | Medium | F10 |
| Client errors reported as 500 | Low to medium | F11 |
| Duplicate, never-closed escalations | Low | F13 |
| Seed data that contradicts the engine, so demos teach the wrong numbers | Low | F16 |

## Senior review: what to fix first

| Order | Change | Why first | Size |
| --- | --- | --- | --- |
| 1 | Refuse to start without `AUTH_SECRET` in production | One line; removes the worst case entirely | Tiny |
| 2 | `assertQueueAccess()` on `input.queueId` in `listTickets()`; separate "unscoped" from "empty scope" | Closes F1 and F2, both data exposure | Small |
| 3 | Derive `resolvedAt`/`closedAt`/`escalatedAt` from the *transition*, not the resulting status | Stops silent SLA corruption on ordinary edits (F8) | Small |
| 4 | Map Prisma `P2002`/`P2003` and `SyntaxError` to 4xx in `withRouteHandler()`; replace the reference generator with a sequence | Makes failures honest (F10, F11) | Small |
| 5 | Optimistic concurrency on ticket updates | F9 | Medium |
| 6 | Real SLA pause and a scheduled re-evaluation job | F6, F7; needs a schema change | Medium to large |
| 7 | Portal isolation and internal-note filtering | Only matters once portal users exist; needs a schema change | Medium |

## Exercise ladder: risk review

**Goal 1:** Pick one row from "Risks the list does not mention" and find the exact line that would change in the fix.
**Check:** for F1 it is `src/server/modules/tickets/service.ts:32-33`, where an `assertQueueAccess()` call belongs before the repository call.

**Goal 2:** Explain why fix 3 is safer to ship before fix 6.
**Check:** fix 3 changes no schema and only stops wrong writes; fix 6 adds state (accumulated pause time) and a scheduler, which needs a migration and a backfill decision for existing snapshots.

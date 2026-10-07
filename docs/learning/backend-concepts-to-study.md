# Backend Concepts To Study

- aggregate boundaries
- service vs repository responsibilities
- policy-based authorization
- transactional workflow logic
- append-only audit history
- SLA deadline modeling
- queue-based visibility
- async job idempotency
- integration-style testing
- auth session invalidation
- transactional write boundaries
- read-model tradeoffs for dashboards

## Where each concept lives in this repo

Each concept above, mapped to the code that demonstrates it and, where relevant, the place it is missing. Finding numbers (F1-F16) refer to `docs/architecture/README.md`.

| Concept | Demonstrated by | Missing or weak at |
| --- | --- | --- |
| Aggregate boundaries | A ticket and everything hanging off it (comments, snapshot, escalations, audit rows, tags) are written in one transaction per mutation (`src/server/repositories/prisma/prisma-ticket-repository.ts:185,257,351`). | The aggregate's invariants are checked against a read taken *before* the transaction (F9). |
| Service vs repository responsibilities | `TicketService` decides; `PrismaTicketRepository` persists. The repository has no permission checks. | The repository re-reads the queue policy (`:136-147`), duplicating a service read; `/api/lookups` skips both layers. |
| Policy-based authorization | `assertPermission()` / `assertQueueAccess()` (`src/server/policies/permissions.ts:57-81`). | Read paths: list scope (F1, F2), internal notes (F3). |
| Transactional workflow logic | Interactive `$transaction(async (tx) => ...)` for every write. | No row lock or version check; the post-commit re-read can fail after a successful write (F11). |
| Append-only audit history | One `AuditLog` row per changed field (`src/server/modules/tickets/service.ts:147-211`). | Cascade delete with the ticket (`prisma/schema.prisma:325`); tags and SLA changes unaudited. |
| SLA deadline modeling | Per-priority targets on a policy, snapshot per ticket (`src/server/modules/shared/sla-engine.ts`). | Pause (F6) and time-based re-evaluation (F7). |
| Queue-based visibility | Membership-derived `queueIds` on every request (`src/server/repositories/prisma/prisma-user-repository.ts:34`). | `[]` doubles as "all queues" (F2). |
| Async job idempotency | Not demonstrated. The jobs have no caller and no "already processed" marker (`src/server/jobs/sla-monitor-job.ts`). | Everything; this is a concept to study elsewhere. |
| Integration-style testing | Service tests with hand-written fakes (`src/server/modules/tickets/service.test.ts:85-128`). | No database or route tests. |
| Auth session invalidation | Deactivation works because the user is reloaded per request (`src/server/auth/current-user.ts:19`). | Logout cannot revoke a token (F5). |
| Transactional write boundaries | Each mutation is exactly one transaction; create and SLA snapshot cannot be split. | Two concurrent first replies both set `firstResponseAt` (`docs/architecture/data-flow.md`, Trace 2). |
| Read-model tradeoffs for dashboards | The counter-example: dashboards aggregate raw rows in JavaScript (`src/server/repositories/prisma/prisma-dashboard-repository.ts:18-130`). | Use it to discuss when `groupBy`, materialised views or a read model become necessary. |

## Goal / Check

**Goal:** For "transactional workflow logic", find one decision that is made outside the transaction and one write that is made inside it.
**Check:** the transition check at `service.ts:118-120` (outside) and the escalation insert at `prisma-ticket-repository.ts:317-324` (inside, in the transaction that opens at `:257`).

**Goal:** For "policy-based authorization", find a permission that is defined but never checked.
**Check:** `queues:manage` (`permissions.ts:14,47`).

**Goal:** For "async job idempotency", say what would happen if `runSlaMonitorJob()` ran every minute.
**Check:** every at-risk or breached ticket would be notified every minute, since nothing records that a notification was sent (`sla-monitor-job.ts:20-42`).

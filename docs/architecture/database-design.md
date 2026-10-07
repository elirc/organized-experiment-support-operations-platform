# Database Design

## Goals

- normalize core operational entities
- keep audit trail queryable
- support realistic filtering and dashboards
- use indexes for common support workflows

## Early database themes

- strong enums for status, priority, role, comment visibility, SLA state
- append-only audit/event records for important transitions
- separate requester identity from internal user identity
- support many-to-many queue memberships and ticket tags

## To finalize next

(Historical list. All five items now exist in `prisma/schema.prisma`; "saved view model" exists as a table only, with no code reading or writing it.)

- Prisma schema
- foreign keys and cascades
- index strategy
- attachment metadata shape
- saved view model

## Current schema coverage

- users, queues, queue memberships
- requesters
- tickets, tags, ticket links, merged tickets
- ticket comments and attachments
- SLA policies and SLA snapshots
- escalations
- audit logs
- saved views

## Current index strategy

- ticket queue/status/priority combinations for worklists
- ticket assignee/status for workload views
- requester and ticket timestamps for requester history
- SLA health indexes for breach/at-risk reporting
- audit action/timestamp indexes for timeline queries

## Schema facts, counted

`prisma/schema.prisma` defines 15 models and 11 enums. Of the 22 `onDelete` clauses, 13 are `Cascade`, 5 `SetNull` and 4 `Restrict` (counted with `grep -n onDelete`). There are no migrations in the repository; the README uses `prisma db push`, so the schema is applied directly and there is no migration history to review.

## Constraints that shape behaviour

| Constraint | Line | Consequence in this codebase |
| --- | --- | --- |
| `Ticket.reference @unique` | 174 | Protects against duplicate references, but the generator collides (finding F10 in `docs/architecture/README.md`), and the resulting error is reported as a 500. |
| `SlaSnapshot.ticketId @unique` | 278 | One snapshot per ticket, which is why the repository can `upsert` by `ticketId` (`src/server/repositories/prisma/prisma-ticket-repository.ts:290-291`). History of earlier deadlines is not kept anywhere. |
| `SlaSnapshot.policy onDelete: Restrict` | 291 | A policy cannot be deleted while any snapshot references it. |
| `Queue.defaultSlaPolicy onDelete: SetNull` | 125 | Deleting a policy (if no snapshot blocked it) would leave queues without one, and every create, update and comment on their tickets would then fail with `QUEUE_SLA_POLICY_REQUIRED` (`src/server/modules/tickets/service.ts:55-60,128-133,262-267`). |
| `Ticket.queue onDelete: Restrict` | 191 | Queues with tickets cannot be deleted. `Queue.isActive` exists (line 123) but no code reads it, so an "inactive" queue still accepts tickets. |
| `TicketComment.author onDelete: Restrict` | 233 | A user who has written a comment cannot be deleted; deactivate with `isActive` instead. |
| `AuditLog.ticket onDelete: Cascade` | 325 | Deleting a ticket deletes its history. "Append-only" is a convention, not a database guarantee. |
| `AuditLog.actor onDelete: SetNull` | 326 | History survives user deletion with the actor blanked. |
| `QueueMembership @@unique([userId, queueId])` | 144 | No duplicate memberships. `isPrimary` (line 138) is never read by application code. |
| `TicketTag @@id([ticketId, tagId])` | 218 | The update path deletes and recreates all tag links when `tags` is sent (`prisma-ticket-repository.ts:262-279`), so the composite key is never violated by retries. |
| `Requester.email @unique` plus `@@index([email])` | 151, 160 | The extra index duplicates the one the unique constraint already creates. |

## Do the indexes match the queries?

| Index | Line | Query that uses it | Verdict |
| --- | --- | --- | --- |
| `Ticket(queueId, status, priority)` | 205 | List with queue scope plus status filter (`buildWhere()`, `prisma-ticket-repository.ts:114-134`) | Useful for the filter. The default sort is `updatedAt desc` (`src/server/modules/tickets/schemas.ts:44-45`), which this index cannot serve. |
| `Ticket(assigneeId, status)` | 206 | `?assigneeId=` filter | Useful when the filter is used; the UI never sends it. |
| `Ticket(requesterId, createdAt)` | 207 | none | No query filters by requester. |
| `Ticket(status, updatedAt)` | 208 | Default list order | Helps only when a status filter is present. |
| `SlaSnapshot(firstResponseHealth)`, `(resolutionHealth)` | 293-294 | `runSlaMonitorJob()` (`src/server/jobs/sla-monitor-job.ts:7-13`) | The only reader is a job that is never called. |
| `AuditLog(ticketId, createdAt)` | 328 | Ticket detail's `auditLogs` include, ordered by `createdAt desc` (`prisma-ticket-repository.ts:61-72`) | Matches. |
| `AuditLog(action, createdAt)` | 329 | none | No query filters audit by action. |

Two query shapes no index can help:

- **Search** uses `contains` with `mode: "insensitive"` on subject, reference, requester name and requester email (`prisma-ticket-repository.ts:123-131`). That is `ILIKE '%term%'`; a B-tree index cannot serve a leading wildcard.
- **Dashboards** load every ticket in scope with its snapshot, queue and assignee, then load every ticket again per queue (`src/server/repositories/prisma/prisma-dashboard-repository.ts:18-46`), and aggregate in JavaScript. `listSummaries()` does the same (`src/server/repositories/prisma/prisma-queue-repository.ts:48-60`). Cost grows linearly with total ticket count on every page load. `groupBy`/`count` queries, or a read model, would replace this.

## Tables with no code behind them

Counted with `grep -rn` over `src/` (excluding the schema and the seed's `deleteMany` cleanup):

- `SavedView` (332-343): never read or written.
- `TicketLink` (345-357) and `Ticket.mergedIntoTicketId` (187): read into ticket detail, never written.
- `Attachment` (239-256): never read or written; the upload route returns an intent only.
- `TicketComment.editedAt` (228): mapped on read, never set (there is no edit endpoint).
- `Requester.isVip` / `tier`: returned by the API (`/api/lookups`, ticket detail) but not rendered by any screen, and they do not affect priority, SLA or routing.

## Exercise ladder: schema

**Goal 1:** Predict what happens when you delete a ticket with comments, an SLA snapshot, tags, escalations and audit logs.
**Check:** all of them go with it (`Cascade` at lines 215, 232, 290, 308, 325). Nothing survives to show the ticket existed.

**Goal 2:** Write the query that would make `Ticket(requesterId, createdAt)` worth having.
**Check:** "recent tickets for this requester", for example `where: { requesterId }, orderBy: { createdAt: "desc" }`. Nothing issues it today.

**Goal 3:** Replace the in-memory `byStatus` aggregation in `prisma-dashboard-repository.ts:63-65` with a database query.
**Check:** `prisma.ticket.groupBy({ by: ["status"], where: queueScope, _count: true })` returns the same buckets without loading rows.

**Goal 4:** Decide how to make the audit log genuinely append-only.
**Check:** change the cascade to `Restrict` or `SetNull` (keeping history after ticket deletion, with a nullable `ticketId` that already exists at line 316) and revoke `UPDATE`/`DELETE` on the table from the application's database role.

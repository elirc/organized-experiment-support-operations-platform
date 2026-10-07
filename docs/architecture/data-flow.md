# Data Flow

This file describes how requests move through the system.

## Intended request path

1. Client calls REST endpoint through a typed API client.
2. Route handler authenticates the session/user context.
3. Request payload is validated with Zod.
4. Authorization policy is checked against role and queue visibility.
5. Domain service executes workflow logic.
6. Repository layer reads/writes through Prisma.
7. Audit and async side effects are recorded.
8. Response DTO is returned to the client.
9. React Query updates client cache from server responses.

## Async workflow design now in code

- `src/server/notifications/notification-service.ts` defines notification contracts
- `src/server/jobs/sla-monitor-job.ts` models SLA warning/breach scanning
- `src/server/jobs/support-summary-job.ts` models scheduled support summary delivery
- `src/app/api/uploads/route.ts` models an upload-intent API for attachment workflows

## Design rules

- no business rules in React components
- minimal logic in route handlers
- validation happens before service execution
- authorization is explicit and reviewable
- database access is concentrated behind repositories/services

## Current implementation path

Example mutation path for ticket update:

1. Client component calls `/api/tickets/[ticketId]` with `PATCH`.
2. Route resolves the authenticated user from the signed session cookie (`requireApiUser()` runs first, `src/app/api/tickets/[ticketId]/route.ts:27`).
3. Route handler parses JSON and validates with `updateTicketSchema` (`:29-30`).
4. `TicketService` checks role permission and queue scope.
5. Workflow logic validates status transitions and reassignment rules.
6. SLA snapshot is recalculated in the service.
7. Prisma repository applies persistence changes and writes audit entries.
8. Updated ticket detail is returned as the API response.

## Two kinds of request path

The "intended request path" above describes the ticket screens only. There are three distinct paths in the code:

- **Client screens over REST.** `src/features/tickets/tickets-screen.tsx` and `ticket-detail-screen.tsx` are `"use client"` components that call the API through `fetchJson()` (`src/lib/fetcher.ts:1-19`). The "typed API client" is a generic `fetch` wrapper whose return type is a cast (`:18`); nothing validates the response shape.
- **Server components that skip REST.** The dashboard and queue pages call the services directly on the server (`src/app/(app)/page.tsx:5-9`, `src/app/(app)/queues/page.tsx:5-9`). `GET /api/dashboard` and `GET /api/queues` exist but no screen calls them.
- **A route that skips the service layer.** `GET /api/lookups` queries Prisma directly from the route handler (`src/app/api/lookups/route.ts:10-53`), which is the one exception to "database access concentrated behind repositories/services". The two jobs also use `prisma` directly.

There are no "async side effects" in any request path today (step 7 of the intended path). No route calls the notification service or enqueues anything.

## Trace 1: `PATCH /api/tickets/:id` (update)

Line numbers are absolute.

1. `src/app/api/tickets/[ticketId]/route.ts:26` wraps everything in `withRouteHandler()`, which maps `ZodError` to 400, `AppError` to its own status, and anything else to 500 (`src/server/api/route-helpers.ts:6-39`).
2. `:27` `requireApiUser()`: JWT verify, then a database read of the user and memberships (`src/server/auth/current-user.ts:10-29`).
3. `:29` `request.json()`. Malformed JSON throws a `SyntaxError` here, which becomes a 500.
4. `:30` `updateTicketSchema.parse()`: at least one field required (`src/server/modules/tickets/schemas.ts:59-73`).
5. `TicketService.updateTicket()` (`src/server/modules/tickets/service.ts:88`):
   - `:89` permission `tickets:update`.
   - `:91` `getTicket()` re-checks `tickets:view`, loads the full ticket detail (comments, escalations, audit logs, links) and checks queue access (`:36-47`). **This read is outside any transaction.**
   - `:100-105` reassignment needs `tickets:assign`. Note the condition is "queueId present", not "queueId different", so an agent who re-sends the current queue id is refused (that is exactly what `service.test.ts` asserts).
   - `:107-109` queue access for the target queue.
   - `:111-116` escalation needs `tickets:escalate`.
   - `:118-120` transition check against the status read at `:91`.
   - `:126` loads the target queue and its policy (second read, also outside the transaction).
   - `:147-211` builds `changes` and one audit entry per changed field. Tags are passed through (`:237`) without an audit entry.
   - `:213-220` derives `resolvedAt`, `closedAt`, `escalatedAt` from the resulting status (finding F8).
   - `:222-230` recomputes the SLA snapshot.
6. `PrismaTicketRepository.updateTicket()` (`src/server/repositories/prisma/prisma-ticket-repository.ts:256`):
   - **Transaction opens** at `:257`.
   - `:258-281` updates the ticket; if `tags` was sent, deletes all tag links and recreates them, creating missing `Tag` rows.
   - `:284-288` re-reads the queue id and policy id inside the transaction.
   - `:290-313` upserts the SLA snapshot.
   - `:316-325` creates an `Escalation` row if one was requested.
   - `:327-338` writes the audit rows with `createMany`.
   - **Transaction commits** at `:339`.
   - `:341` re-reads the full ticket detail **after** the commit.
7. The route returns the ticket detail as JSON.

**Failure leftovers.**

| Fails at | What is left behind | Client sees |
| --- | --- | --- |
| Any step before `:257` | Nothing written | 400/403/404, or 500 for non-`AppError` failures |
| Inside `:257-339` (for example a foreign-key error on `assigneeId`) | Nothing; Postgres rolls the whole transaction back | 500 (Prisma errors are not mapped) |
| `:341` re-read | All changes committed | 500, although the update succeeded. A retry repeats the PATCH; most fields are idempotent, but `resolvedAt`/`closedAt`/`escalatedAt` get restamped and an `escalationReason` creates another escalation row. |
| Concurrent PATCH between `:91` and `:257` | Both commit; last write wins; both audit rows carry the same `previousValue` | 200 for both (F9) |

## Trace 2: `POST /api/tickets/:id/comments`

1. `src/app/api/tickets/[ticketId]/comments/route.ts:13-16`: auth, JSON, `addTicketCommentSchema` (body 1 to 5,000 characters, `schemas.ts:75-78`).
2. `TicketService.addComment()` (`service.ts:251`):
   - `:252` `getTicket()` (view permission plus queue access, outside the transaction).
   - `:254-258` internal notes need `tickets:add-internal-note`, public replies need `tickets:add-public-reply`.
   - `:260` reloads the queue policy.
   - `:270-275` first public reply on a ticket with no `firstResponseAt` sets it to now. The author's role is not considered (F15).
   - `:277-285` recomputes the SLA snapshot with the *existing* status and priority.
3. `PrismaTicketRepository.addComment()` (`prisma-ticket-repository.ts:350`):
   - **Transaction** `:351-415`: insert comment (`:352-359`), set `firstResponseAt` (`:361-368`), upsert snapshot (`:370-401`), audit row (`:403-414`).
   - `:417` re-read after commit.

There is no status check, so comments can be added to `closed` tickets, and a public reply does not move a `new` ticket to `open`. Two first replies racing can both see `firstResponseAt` as null at `:252`; the later commit overwrites the earlier timestamp at `:365`, so `firstResponseAt` ends up as whichever reply committed last, not necessarily the first one.

## Trace 3: `POST /api/tickets` (create)

1. `src/app/api/tickets/route.ts:18-20`: auth, JSON, `createTicketSchema` (`schemas.ts:48-57`).
2. `TicketService.createTicket()` (`service.ts:49-86`): `tickets:create`, queue access, policy present, SLA computed with `status: "new"`, reference generated (`:19-21`, F10).
3. Repository (`prisma-ticket-repository.ts:184-254`): **transaction** `:185-245` creates the ticket and tags, re-reads the policy id, creates the snapshot, writes a `ticket_created` audit row with the reference in `metadata`; re-read at `:247`.

`assigneeId` and `requesterId` are written without any check beyond foreign keys (F12). A non-existent id is a 500, not a 400.

## Trace 4: `GET /api/tickets` (list)

1. `src/app/api/tickets/route.ts:8-10`: auth, then `listTicketsQuerySchema.parse(Object.fromEntries(searchParams))`. `status` and `priority` accept comma-separated lists (`schemas.ts:11-26`); defaults are page 1, page size 20 (max 100), sort `updatedAt desc`.
2. `TicketService.listTickets()` (`service.ts:29-34`): `tickets:view`; managers get `[]`, everyone else their `queueIds`.
3. `buildWhere()` (`prisma-ticket-repository.ts:114-134`) then `findMany` and `count` in one batched `$transaction([...])` (`:156-165`). Under Postgres' default READ COMMITTED isolation each statement takes its own snapshot, so a concurrent insert can still make `total` disagree with the page.

The client always requests page 1 with page size 20 (`src/features/tickets/tickets-screen.tsx:56`); there is no pagination control.

## Exercise ladder: request flow

**Goal 1:** In Trace 1, name the two reads that happen before the transaction opens.
**Check:** `getTicket()` at `service.ts:91` and `queueRepository.getById()` at `:126`.

**Goal 2:** A PATCH sets `assigneeId` to an id that does not exist. What status code comes back, and is anything written?
**Check:** 500; nothing is written. The foreign-key error happens inside the transaction at `prisma-ticket-repository.ts:258`, so it rolls back, and `withRouteHandler()` does not map Prisma errors (`route-helpers.ts:31-38`).

**Goal 3:** After a comment, the ticket list still shows the old `updatedAt` ordering until refresh. Why?
**Check:** the comment mutation only invalidates `["ticket", ticketId]` (`ticket-detail-screen.tsx:58`), not `["tickets"]`. The update mutation invalidates both (`:42-43`).

**Goal 4:** Make Trace 1 safe against concurrent edits.
**Check:** move the read into the transaction and lock it (`SELECT ... FOR UPDATE` via `$queryRaw`), or add an optimistic check: `updateMany({ where: { id, updatedAt: existing.updatedAt } })` and treat a count of 0 as a 409.

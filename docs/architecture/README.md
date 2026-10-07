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

## What is implemented versus what the docs promise

Every row below was checked against the source. Line numbers are absolute (`cat -n`).

| Capability | Status | Evidence |
| --- | --- | --- |
| Server-side auth on API routes | **Yes.** All ticket, queue, dashboard, lookup and upload routes call `requireApiUser()` first. `/api/auth/session` returns `{ user: null }` instead of 401, which is deliberate. | `src/server/auth/require-api-user.ts:4-15`, `src/app/api/auth/session/route.ts:4-9` |
| Role permission map | **Yes.** Five roles, ten actions. `queues:manage` is granted to managers but checked nowhere. | `src/server/policies/permissions.ts:16-51` |
| Queue-scoped visibility | **Partly.** Single-ticket reads are scoped. The list endpoint can be widened by a query parameter, and a user with no memberships sees everything (findings F1, F2). | `src/server/modules/tickets/service.ts:32,45`, `src/server/repositories/prisma/prisma-ticket-repository.ts:115,119` |
| Customer portal isolation | **No.** No link between a portal `User` and a `Requester`. Portal users have `tickets:view` but no scoping of their own. | `permissions.ts:50`, `prisma/schema.prisma:98-115,148-162` |
| Central status transitions | **Yes.** One table of 24 legal edges, enforced before persistence. The UI still offers all seven statuses and relies on the server to refuse. | `src/server/modules/tickets/workflow.ts:4-25`, `src/features/tickets/ticket-detail-screen.tsx:169-181` |
| SLA deadlines per priority | **Yes.** | `src/server/modules/shared/sla-engine.ts:23-51,84-93` |
| SLA pause while waiting on customer | **No, label only.** Health reads `paused`; the deadline does not move (F6). | `sla-engine.ts:94,100-101` |
| SLA health that changes with time | **No.** Health is computed only when a ticket is written (F7). | `service.ts:63,222,277` are the only callers |
| Escalation records | **Yes, with gaps.** Created inside the update transaction; duplicates possible; never acknowledged or resolved (F13). | `prisma-ticket-repository.ts:316-325` |
| Audit of state changes | **Partly.** Field changes and comments are audited. Tag changes, SLA snapshot changes and escalation rows are not. | `service.ts:147-211`, `:237` (tags, no audit entry) |
| Transactions around multi-row writes | **Yes, for writes.** Each mutation is one interactive transaction. The read that the decision is based on happens before it (F9). | `prisma-ticket-repository.ts:185,257,351` |
| Background jobs and notifications | **Defined, not wired.** No caller for either job; four of the five notification methods are never invoked. | `src/server/jobs/*.ts` (`grep -rn runSlaMonitorJob src` finds only the definition) |
| Attachments | **Upload intent only.** No storage, no `Attachment` rows, and the returned `uploadUrl` has no route behind it (F14). | `src/server/uploads/service.ts:6-17` |
| Saved views, ticket links, merges | **Schema only.** | `schema.prisma:187,332-357` |

## Verified findings

"Reproduced" means the code was copied verbatim (types stripped) into a scratch `.mjs` and run with `node --test` on Node 22; the outputs are quoted in `docs/learning/testing-notes.md`. "Traced" means it was followed by hand through the files cited. Showing a Traced finding end to end needs PostgreSQL.

- **F1: `?queueId=` widens the ticket list past the user's queues (Reproduced).** `buildWhere()` spreads the membership scope first and the caller's `queueId` filter second (`prisma-ticket-repository.ts:115,118-119`), so the second `queueId` key replaces the first. `buildWhere({ queueId: "vip" }, ["tech"])` returned `{"queueId":"vip"}`. `TicketService.listTickets()` does not call `assertQueueAccess()` on `input.queueId` (`service.ts:29-34`). An agent who knows another queue's id gets its ticket summaries, including requester name and email (`buildTicketInclude()`, `:13-30`). Opening one of those tickets is still refused (`service.ts:45`).
- **F2: no memberships means no scope (Reproduced).** Managers are given `[]` on purpose (`service.ts:32`), and every repository treats `[]` as "no filter" (`prisma-ticket-repository.ts:115`, `prisma-queue-repository.ts:46`, `prisma-dashboard-repository.ts:17`). A non-manager with zero memberships therefore also gets everything. `buildWhere({}, [])` returned `{}`. Every `customer_portal_user` is in this state, because nothing creates memberships for them. `/api/lookups` handles the same case the opposite way (`{ id: { in: [] } }` returns nothing, `src/app/api/lookups/route.ts:8`).
- **F3: internal notes have no read filter (Traced).** Ticket detail includes every comment (`prisma-ticket-repository.ts:35-48`) and `mapComment()` copies `visibility` through without filtering (`src/server/repositories/prisma/helpers.ts:87-103`). The only reason a portal user cannot read internal notes today is that `assertQueueAccess()` refuses them every ticket (`service.ts:45`). Giving a portal user a queue membership would expose internal notes.
- **F4: a missing `AUTH_SECRET` makes tokens forgeable (Traced).** The signing key falls back to the literal at `src/lib/env.ts:1` (`:8`, used at `src/server/auth/session.ts:9-11`). Nothing refuses to start in production without it. A token needs only a valid `sub`; `getCurrentUser()` then loads the role from the database (`src/server/auth/current-user.ts:17-28`). User ids are returned by `/api/lookups` to any logged-in user who shares a queue (`lookups/route.ts:31-51`). In seed data the observer and the manager share `TECH` (`prisma/seed.ts:110,113`), so an observer could mint a manager session if the secret were left unset.
- **F5: logout does not end the session (Traced).** Logout deletes the cookie (`session.ts:39-42`); the JWT stays valid for seven days (`:22`). There is no server-side session table. The mitigating design: role and `isActive` are re-read from the database on every request (`current-user.ts:17-21`), so deactivating a user does cut access.
- **F6: "paused" does not pause (Reproduced).** `resolutionDueAt` is always `createdAt + target` (`sla-engine.ts:90-93`). `isPaused` only swaps the health label and stamps `pausedAt = now` on every recalculation (`:94,100-101`). A high-priority ticket that spent hours in `waiting_on_customer` came back `breached` at the same deadline it had before the pause.
- **F7: SLA health is a write-time snapshot (Reproduced).** The same urgent ticket evaluated at creation and 16 minutes later went `at_risk` to `breached`, but nothing re-evaluates it unless a user writes to the ticket. `runSlaMonitorJob()` only reads the stored health columns (`src/server/jobs/sla-monitor-job.ts:7-18`) and is never called. Side fact: urgent tickets are `at_risk` the moment they are created, because the fixed 30-minute warning window (`sla-engine.ts:77`) is longer than the 15-minute urgent target (`prisma/seed.ts:32`).
- **F8: editing a finished ticket restamps its finish time (Reproduced).** `resolvedAt`, `closedAt` and `escalatedAt` are derived from `nextStatus`, which equals the *current* status when the PATCH does not change status (`service.ts:123,213-215`). Changing only the priority or tags of a resolved ticket sets `resolvedAt = now`. In the check, a ticket resolved at minute 100 (`healthy`) was edited at minute 600 and its resolution health became `breached`.
- **F9: concurrent edits are last-writer-wins (Traced).** `updateTicket()` loads `existing` at `service.ts:91`, validates the transition against it (`:118-120`), and only later opens the transaction (`prisma-ticket-repository.ts:257`). There is no version or `updatedAt` predicate on the `update`. Two PATCHes from `open` (one to `resolved`, one to `escalated`) both pass, both commit, and both audit rows say `previousValue: "open"`.
- **F10: ticket references collide (Reproduced).** `SUP-` plus the last six digits of `Date.now()` (`service.ts:19-21`) repeats for any two creates in the same millisecond and cycles every 1,000,000 ms. `reference` is `@unique` (`schema.prisma:174`), so the second insert fails with a Prisma error, which is not an `AppError` and becomes a 500 (`src/server/api/route-helpers.ts:31-38`).
- **F11: several client errors surface as 500 (Traced).** Malformed JSON (`request.json()` throws before Zod, e.g. `src/app/api/tickets/route.ts:19`), an unknown `requesterId` or `assigneeId` (foreign-key error from `prisma-ticket-repository.ts:186-215`), and F10 all reach the generic branch. Separately, a mutation can commit and then fail in the re-read outside the transaction (`:247-251`, `:341-345`), so the client sees an error for a change that was saved.
- **F12: assignment at creation skips `tickets:assign` (Traced).** `createTicket()` checks only `tickets:create` and queue access (`service.ts:50-51`), but the schema accepts `assigneeId` (`src/server/modules/tickets/schemas.ts:53`) and the repository writes it (`prisma-ticket-repository.ts:195`). Agents cannot reassign on update (`service.ts:100-105`) yet can assign on create. Neither path checks that the assignee belongs to the ticket's queue.
- **F13: escalation records duplicate and never close (Traced).** Any PATCH that carries `escalationReason` while the ticket is (or stays) `escalated` creates another `Escalation` row (`service.ts:232,239-246`). `Escalation.status` defaults to `active` (`schema.prisma:302`) and no code changes it. The `ticket_escalated` audit action is never written.
- **F14: upload intents are unchecked (Reproduced plus Traced).** The route only requires a logged-in user (`src/app/api/uploads/route.ts:10`), so observers and portal users can request one, for any `ticketId`. The storage key keeps path segments from the file name: `"../../etc/passwd"` produced `ticket/<uuid>-../../etc/passwd`. The returned `uploadUrl` (`/api/uploads/local/...`, `src/server/uploads/service.ts:12`) has no route.
- **F15: anyone's public reply stops the first-response clock (Traced).** `shouldCaptureFirstResponse()` looks only at visibility (`workflow.ts:31-36`), not at the author's role. `customer_portal_user` holds `tickets:add-public-reply` (`permissions.ts:50`). `addComment()` also accepts comments on `closed` tickets (`service.ts:251-300` has no status check).
- **F16: seeded SLA snapshots disagree with the engine (Reproduced).** The seed writes health values by hand (`prisma/seed.ts:164-241`). Recomputing them with the engine's own rule, four of six differ (for example SUP-1002 first response: seed `healthy`, engine `breached`, because `firstResponseAt` is "now" and the due time is 60 minutes earlier).

## About these docs

This revision expanded the Markdown docs from 4,950 to 20,224 words (about 4.1x overall, counted with `wc -w` over every tracked `.md` file). The thinnest files grew the most; files whose subject has little code behind it (mainly `docs/ai-workflows/`) were capped and say so. Everything added is limited to what the code supports: line-referenced traces, the findings above, and checks that were actually run. The application is about 4,700 lines including the schema, seed and three test files, and has no Postgres-backed tests, so claims about runtime behaviour under load or concurrency are marked Traced rather than demonstrated. `npm run lint`, `typecheck`, `test` and `build` were **not** run for this revision (no dependencies are installed in this checkout).

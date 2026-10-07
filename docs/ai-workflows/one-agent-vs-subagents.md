# One Agent Vs Subagents

## Current recommendation

Use a single agent plus tools for the earliest architecture and scaffolding stage.

## Why

- the repo is small and tightly coupled right now
- one agent can keep foundational decisions coherent
- subagents become more useful once modules are separated and parallel tasks have clear ownership

## When subagents start making sense

- one agent maps the repo
- one agent implements dashboard/reporting queries
- one agent writes tests for ticket workflow rules
- one agent reviews authorization boundaries

## Current build-stage recommendation

For the current repo state, subagents are still optional rather than necessary.

Why:

- backend and frontend boundaries were still moving together
- a single agent could keep schema, services, routes, and docs aligned
- the overhead of delegation would have been higher than the parallelism gain

Subagents become more valuable once the project grows into independent workstreams such as:

- attachment storage implementation
- notification/background worker implementation
- Postgres-backed integration test expansion
- saved views/reporting enhancements

## Do the proposed workstreams really separate?

Whether one agent or several built this cannot be determined from the repository. What can be checked is the claim that the four future workstreams listed above would parallelise cleanly. The test is file overlap: two workstreams that must both edit the same file will conflict.

| Workstream | Files it would own | Shared files it must also touch |
| --- | --- | --- |
| Attachment storage | `src/server/uploads/*`, `src/app/api/uploads/route.ts`, a new local-upload route | `prisma-ticket-repository.ts` (to write `Attachment` rows), `service.ts` (permission and queue checks) |
| Notification / background worker | `src/server/jobs/*`, `src/server/notifications/*` | `service.ts` (to emit ticket-created, assignment and escalation events, which nothing emits today), possibly `prisma/schema.prisma` (an "already notified" marker) |
| Postgres-backed integration tests | new test files, `vitest.config.ts` | none in `src/` if the tests only read behaviour |
| Saved views / reporting | new module, `prisma-dashboard-repository.ts` | `prisma/schema.prisma` if the `SavedView` shape changes |

Result: only the integration-test stream is truly independent. Attachments and notifications both need `src/server/modules/tickets/service.ts`, and two of the four need `prisma/schema.prisma`. Parallel agents would need an owner for those two files, or a sequencing rule (schema first, service second).

## The coupling numbers behind the original advice

From `grep -rln` over `src/`:

- `src/server/domain/support.ts` is imported by 21 files.
- `src/server/modules/tickets/schemas.ts` is imported by 6.
- `src/server/modules/tickets/service.ts` holds every ticket rule (301 lines) and is the single choke point for ticket behaviour.

That supports the doc's original reasoning ("backend and frontend boundaries were still moving together"): a change to the shared types file touches almost everything, which is the situation in which a single agent, or a single human, keeps things consistent more cheaply than coordination would.

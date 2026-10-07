# Testing Notes

## What tests are included

- unit-style workflow tests for legal and illegal ticket transitions
- unit-style SLA tests for at-risk and paused states
- service-level tests that exercise permission-sensitive ticket behavior using fake repositories

## Why these tests were chosen

These protect the highest-risk backend rules with minimal setup cost. A stronger team usually tests expensive operational behavior first, not just components or happy-path CRUD.

## What this setup does not yet cover

- Prisma repository behavior against a real Postgres database
- full API route tests
- end-to-end browser flows
- background job behavior
- attachment handling

## What a more serious production-grade setup would look like

- dedicated Postgres test database with isolated schema per test run
- repository integration tests for ticket writes, audit logs, and reporting queries
- API tests that verify auth failures, validation failures, and successful mutations
- end-to-end tests for login, create ticket, assign, reply, escalate, resolve, and reopen flows
- performance tests for dashboards and queue backlog queries
- security tests for session handling and upload paths

## What stronger teams notice here

- early tests should anchor behavior-heavy backend rules
- fake repositories are useful for service-level tests, but they do not replace persistence tests
- once async jobs and attachments land, the test pyramid needs another layer

## Checks run for this documentation revision

Dependencies are not installed in this checkout, so `npm test` was not run. Instead, the pure functions below were copied verbatim (TypeScript types removed, nothing else changed) into one scratch `.mjs` file and run with `node --test` on Node 22.16. The script is not committed; anyone can rebuild it from the line ranges given.

| Check | Copied from | Purpose |
| --- | --- | --- |
| C1 | `src/server/modules/shared/sla-engine.ts:23-105` | Does pausing move the resolution deadline? |
| C2 | same | Does stored health go stale with time? |
| C3, C10 | `healthFromDeadline()` (`sla-engine.ts:57-82`) against `prisma/seed.ts:164-241` | Do the seeded health values match the engine? |
| C4 | `src/server/modules/tickets/workflow.ts:4-12` | Count legal and illegal transitions |
| C5 | `buildWhere()` (`src/server/repositories/prisma/prisma-ticket-repository.ts:114-134`), `canAccessQueue()` (`src/server/policies/permissions.ts:66-72`), scope rule (`src/server/modules/tickets/service.ts:32`) | Queue scoping edge cases |
| C6 | `generateTicketReference()` (`service.ts:19-21`) | Reference collisions |
| C7 | storage-key expression (`src/server/uploads/service.ts:7`) | Path segments in upload keys |
| C8, C9 | timestamp derivation (`service.ts:213-220`) plus the SLA engine | Effects of editing finished tickets |

`buildWhere()`'s search clause was shortened to one `OR` branch in the copy; it does not affect any check.

Raw output (the `# C...` lines are the scripts' own `console.log` lines; the policy values are the seed's):

```text
# C1 2026-04-07T20:00:00.000Z paused 2026-04-07T20:00:00.000Z breached 2026-04-07T20:00:00.000Z
# C2 at_risk breached
# C3 breached
# C4 states 7 edges 24 illegal 18 new->closed open->new open->closed pending->new pending->closed waiting_on_customer->new waiting_on_customer->pending waiting_on_customer->closed resolved->new resolved->pending resolved->waiting_on_customer resolved->escalated closed->new closed->pending closed->waiting_on_customer closed->resolved closed->escalated escalated->new
# C5 {} {"queueId":"vip"} false false
# C6 SUP-200123 SUP-200123 distinct in tight loop of 1000: 2
# C7 ticket/20cfc91f-9be2-4517-b67f-d17b4183575b-../../etc/passwd
# C8 2026-04-07T22:00:00.000Z healthy -> breached
# C9 {"resolvedAt":null,"closedAt":"2026-04-07T12:50:00.000Z","escalatedAt":"2026-04-07T12:10:00.000Z"}
# C10 SUP-1001 first engine=breached seed=breached same
# C10 SUP-1001 resol engine=healthy seed=at_risk DIFF
# C10 SUP-1002 first engine=breached seed=healthy DIFF
# C10 SUP-1002 resol engine=healthy seed=at_risk DIFF
# C10 SUP-1003 first engine=breached seed=healthy DIFF
# C10 SUP-1003 resol engine=paused seed=paused same
# tests 10
# pass 10
# fail 0
```

How to read them:

- **C1:** a high-priority ticket created 12:00 UTC has its resolution deadline at 20:00 when open, while paused, and after resuming; after resuming at 22:00 it is `breached`. Pausing changes the label only.
- **C2:** an urgent ticket is `at_risk` at creation and `breached` 16 minutes later with identical inputs. Only the clock changed, and nothing in the app re-runs the engine on a clock.
- **C4:** 24 legal edges out of 42 possible changes; the 18 illegal ones are listed.
- **C5:** a portal user (no memberships) gets an empty `where` (no scope). An agent scoped to `tech` who passes `queueId: "vip"` gets `{"queueId":"vip"}`. In both cases `canAccessQueue()` would have said `false`, so the list and the detail endpoints disagree.
- **C6:** with the clock stubbed, two creates 1,000,000 ms apart get the same reference; 1,000 calls in a tight loop produced 2 distinct values on this run (the number varies by machine and run, but it is always far below 1,000).
- **C7:** the file name's `../` survives into the storage key (the UUID differs on every run).
- **C8:** a ticket resolved at minute 100 is restamped to minute 600 by an edit that does not touch status, and its resolution health flips from `healthy` to `breached`.
- **C9:** `escalated -> closed` closes the ticket without ever setting `resolvedAt`.
- **C10:** four of the six seeded health values differ from what the engine would compute.

## What these checks do not cover

Anything that needs PostgreSQL: transaction rollback, concurrent updates (finding F9), foreign-key failures, the actual JWT verification in `jose`, and the Next.js route wiring. Those findings are labelled "Traced" in `docs/architecture/README.md`.

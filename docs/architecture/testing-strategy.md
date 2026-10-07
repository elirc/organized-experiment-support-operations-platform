# Testing Strategy

## Current approach

Keep testing light but meaningful, with emphasis on backend behavior that often regresses:

- validation tests
- permission/policy tests
- ticket workflow transition tests
- SLA calculation tests
- escalation trigger tests
- a small number of integration-style API/service tests

## Why

Support systems fail in workflow edges more often than in simple CRUD rendering. The most valuable early tests protect rules, not just components.

## Planned tooling

- Vitest for unit and integration-style tests
- test database strategy for Prisma-backed flows
- focused fixtures instead of large factory complexity

## Tests currently included

- workflow rule tests for legal/illegal status transitions
- SLA calculation tests for at-risk and paused behavior
- service-level tests for permission-sensitive ticket behavior

## Why these first

These tests protect the parts most likely to regress during backend-heavy iteration: transition rules, deadline semantics, and permission checks.

## What a more production-grade setup would add later

- repository integration tests against a dedicated Postgres test database
- API contract tests around route handlers
- end-to-end tests for login, ticket creation, assignment, and escalation flows
- performance tests for reporting queries
- security tests around auth/session handling and attachment upload paths

## Test inventory, counted

Three test files, 8 `it` blocks, 13 `expect` calls (counted with `grep -c`). All run under Vitest with `jsdom` (`vitest.config.ts`), although none touches the DOM.

| File | `it` | `expect` | What it pins |
| --- | --- | --- | --- |
| `src/server/modules/shared/sla-engine.test.ts` | 2 | 3 | Urgent ticket 10 min after creation is `at_risk` (`:20-33`); `waiting_on_customer` reports `paused` with reason (`:35-48`). |
| `src/server/modules/tickets/workflow.test.ts` | 4 | 7 | `closed -> resolved` throws, `closed -> open` does not (`:7-13`); first-response capture rule (`:15-19`); escalation reason default (`:21-24`). |
| `src/server/modules/tickets/service.test.ts` | 2 | 3 | Agent sending `queueId` is refused (`:131-140`); first public reply sets `setFirstResponseAt` and audits `comment_added` (`:142-153`). |

What the list in "Current approach" promises versus what exists:

| Promised | Present? |
| --- | --- |
| validation tests | **No.** No test imports a Zod schema. |
| permission/policy tests | **One, indirectly** (the reassignment test). `permissions.ts` has no direct test. |
| ticket workflow transition tests | **Yes**, 2 of the 42 possible status changes (`closed -> resolved`, `closed -> open`). |
| SLA calculation tests | **Yes**, 2 cases. |
| escalation trigger tests | **Partly.** `determineEscalationReason()` is tested; the service path that writes the escalation row is not. |
| integration-style API/service tests | **Service only**, with fake repositories. No route handler is tested. |

## How strong are the existing assertions?

- The reassignment test asserts `rejects.toThrow(AppError)` (`service.test.ts:135-139`). Any `AppError` passes, including a 404 or a queue-access 403. Asserting `code: "ASSIGNMENT_FORBIDDEN"` would pin the actual rule.
- The at-risk test uses an urgent ticket (`sla-engine.test.ts:26`). Urgent tickets are `at_risk` from minute 0 (finding F7), so the test would still pass if "close to deadline" logic were removed and every open ticket were `at_risk`. A medium-priority case near its 120-minute deadline would be discriminating.
- The pause test asserts the label only. It does not assert anything about `resolutionDueAt`, which is how F6 (pause does not extend the deadline) went unnoticed.

## Tests that would have caught the verified findings

Each of these can be written against the existing fakes or as a pure-function test, without Postgres, except where noted.

| Finding | Test to add | Layer |
| --- | --- | --- |
| F1 | `listTickets(agent, { queueId: "other" })` must throw 403 (service), or `buildWhere({ queueId: "vip" }, ["tech"])` must still restrict to `tech` (repository function) | service or pure |
| F2 | `listTickets()` for a non-manager with `queueIds: []` must return nothing | service with a fake that records `accessibleQueueIds` |
| F6 | evaluate the same ticket before and after a pause; the later `resolutionDueAt` must be later by the pause length | pure |
| F7 | a scheduled re-evaluation must change stored health without a user write | needs Postgres or a fake repository for the job |
| F8 | PATCH `{ priority }` on a resolved ticket must leave `resolvedAt` unchanged (`lastUpdateRecord.changes.resolvedAt` in the existing fake) | service |
| F9 | two concurrent PATCHes must not both succeed from the same status | needs Postgres |
| F10 | two `createTicket()` calls in the same millisecond must produce different references | service with a stubbed clock |
| F12 | `createTicket()` with `assigneeId` by an agent must be refused (or the rule documented as intended) | service |
| F13 | PATCH `{ escalationReason }` on an escalated ticket must not request a second escalation (`lastUpdateRecord.escalation`) | service |
| F15 | a portal user's public reply must not set `setFirstResponseAt` | service |

## Running the suite

`npm test` runs `vitest run` (`package.json`). It was **not** run for this documentation revision because dependencies are not installed in this checkout. The pure functions were instead exercised with plain Node; see `docs/learning/testing-notes.md`.

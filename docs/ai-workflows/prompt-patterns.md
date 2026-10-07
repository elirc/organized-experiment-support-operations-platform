# Prompt Patterns

## Weak prompt

"Build the ticket system backend."

Why weak:

- unclear scope
- no invariants
- no success criteria

## Better prompt

"Implement ticket creation and assignment APIs in the existing modular monolith structure. Keep validation in Zod, auth in the policy layer, and workflow logic in server services. Add tests for illegal status transitions and unauthorized reassignment."

## Strong prompt

"In this Next.js + TypeScript support platform, implement the ticket creation, reassignment, and status transition backend flows. Use the existing boundaries: route handlers as transport adapters, Zod schemas at the API boundary, policy helpers for authorization, service layer for workflow rules, Prisma repositories for persistence, and audit log creation on every state-changing mutation. Do not put business logic in React components. Add focused tests for queue visibility, illegal transitions, SLA recalculation after reassignment, and audit entries. Update docs/learning/pr-slices.md and docs/architecture/data-flow.md if the data path changes."

## The strong prompt's requirements, checked against the code

There is no record of which prompts were actually used. What can be checked is whether the code meets what the "strong prompt" asks for:

| Requirement in the strong prompt | Met? | Evidence |
| --- | --- | --- |
| Route handlers as transport adapters | Yes (ticket routes) | `src/app/api/tickets/route.ts:6-24` |
| Zod schemas at the API boundary | Yes | `src/server/modules/tickets/schemas.ts` |
| Policy helpers for authorization | Yes | `src/server/policies/permissions.ts:57-81` |
| Service layer for workflow rules | Yes | `src/server/modules/tickets/service.ts`, `workflow.ts` |
| Audit log creation on every state-changing mutation | Partly | Tags, SLA snapshots and escalation rows are not audited |
| No business logic in React components | Yes | `docs/architecture/frontend-backend-structure.md` |
| Tests for queue visibility | No | No test exercises `listTickets()` or `canAccessQueue()` |
| Tests for illegal transitions | Yes, one case | `src/server/modules/tickets/workflow.test.ts:7-9` |
| Tests for SLA recalculation after reassignment | No | |
| Tests for audit entries | One assertion | `src/server/modules/tickets/service.test.ts:152` |

So even a prompt this specific left the riskiest asks (visibility tests, recalculation tests) unmet. A prompt cannot substitute for checking its own acceptance list.

## A strong prompt for a real fix, built only from verified facts

This is an example of the pattern applied to finding F1 in `docs/architecture/README.md`. Every invariant it names was checked in the code.

> In `src/server/modules/tickets/service.ts`, `listTickets()` (lines 29-34) passes `input.queueId` to the repository without checking it. In `src/server/repositories/prisma/prisma-ticket-repository.ts`, `buildWhere()` (lines 114-134) spreads the membership scope and then the requested `queueId`, so the request replaces the scope. Fix this in the service: when `input.queueId` is set, call `assertQueueAccess(actor, input.queueId)` before the repository call. Do not change `buildWhere()`. Keep the existing behaviour that `support_manager` is unscoped. Add two tests to `service.test.ts` using the existing `FakeTicketRepository`: an agent with `queueIds: ["queue_1"]` requesting `queueId: "queue_2"` gets an `AppError` with `code: "QUEUE_FORBIDDEN"`; a manager requesting any queue does not. Do not touch the empty-membership case (finding F2); that is a separate change.

Why it is strong: it names the exact lines, the layer the fix belongs in, what must not change, the fake to reuse, the assertion (including the error code, which the existing reassignment test omits), and the scope boundary.

# How To Review This Codebase

Review backend-heavy changes in this order:

1. Does the change put business logic in the right layer?
2. Is validation explicit and close to the API boundary?
3. Is authorization enforced server-side?
4. Are workflow transitions legal and audited?
5. Are reporting or list queries indexed and scoped well?
6. Are tests protecting the risky behavior?

A strong review focuses on behavior, safety, and change impact, not just code style.

## The six questions, applied to this codebase

These are the results of asking each question of the actual files. Finding numbers refer to `docs/architecture/README.md`.

| # | Question | Applied to | Result |
| --- | --- | --- | --- |
| 1 | Business logic in the right layer? | All 10 route files | **Pass, one exception.** The other nine routes only authenticate (except the three auth routes themselves), parse and delegate. `src/app/api/lookups/route.ts:8-53` builds its own queue scope and queries Prisma, duplicating (and contradicting, see F2) the scope rule in the services. |
| 2 | Validation explicit and near the boundary? | `src/server/modules/tickets/schemas.ts`, `src/server/uploads/schemas.ts` | **Mostly.** Every body is parsed with Zod right after auth. Gaps: malformed JSON fails before Zod and becomes a 500 (F11); ids are only checked for non-emptiness, so unknown ids become foreign-key 500s; `fileName` is not restricted (F14). |
| 3 | Authorization enforced server-side? | `src/server/modules/tickets/service.ts` | **For writes, yes; for reads, partly.** Every mutation checks role and queue. The list endpoint can be widened (F1, F2) and internal notes are not filtered on read (F3). Upload intents check only login (F14). |
| 4 | Transitions legal and audited? | `workflow.ts`, `service.ts:118-120,147-211` | **Legal per request; audit partial.** Transitions are checked against a stale read (F9). Tag changes, SLA snapshot changes and escalation rows are not audited; `ticket_escalated` and `ticket_closed` are never written. |
| 5 | List queries indexed and scoped well? | `prisma-ticket-repository.ts:114-173`, `prisma-dashboard-repository.ts` | **Scoped incorrectly in two edge cases (F1, F2); indexes partly matched.** Default sort `updatedAt desc` has no matching index without a status filter; search is `ILIKE '%x%'`; dashboards load every ticket. See `docs/architecture/database-design.md`. |
| 6 | Tests protect the risky behavior? | 3 test files, 8 cases | **No for the riskiest paths.** None of F1-F16 would be caught by the existing tests. See `docs/architecture/testing-strategy.md` for the tests that would. |

## A worked review: `TicketService.updateTicket()`

If `src/server/modules/tickets/service.ts:88-249` arrived as a pull request, a strong review would leave comments like these (each tied to a line):

1. **`:91` and `:257` (repository).** "The state you validate against is read outside the transaction. Two PATCHes can both pass `assertValidStatusTransition()` from the same status. Add an `updatedAt` precondition or lock the row." (F9)
2. **`:100`.** "`input.queueId` being present is treated as a reassignment even when it equals the current queue. That is why the unit test passes with the same queue id. Compare against `existing.queue.id`." (Behaviour is safe but the error message is misleading.)
3. **`:213-215`.** "These derive timestamps from the resulting status, so any edit to a resolved/closed/escalated ticket restamps them. Derive from `input.status !== existing.status` instead." (F8)
4. **`:232-246`.** "This creates an escalation row whenever the resulting status is `escalated` and a reason exists, including on unrelated edits that resend the reason. Only create one on the transition into `escalated`." (F13)
5. **`:237`.** "Tags change silently. Add an audit entry with the before and after lists."
6. **`:163-164`.** "Description changes are audited as `updated`/`updated`. If that is deliberate (to keep long text out of the audit table), say so in a comment; otherwise store a diff or a hash."

## A worked review: `buildWhere()`

`src/server/repositories/prisma/prisma-ticket-repository.ts:114-134`:

1. **`:115`.** "`[]` means both 'manager, unscoped' and 'user with no queues'. Use a distinct value for unscoped." (F2)
2. **`:119`.** "This spread replaces the membership scope. Either intersect the requested queue with the allowed set or check access in the service." (F1)
3. **`:123-131`.** "`contains` + `insensitive` across a join to `requester` will scan. Fine for a demo; note it if this is meant to scale."

## Goal / Check

**Goal:** Apply question 3 to `src/app/api/uploads/route.ts` and write the review comment.
**Check:** "This route checks only that a user is logged in (`:10`). It should check `tickets:update` (or a new `attachments:create`) and `assertQueueAccess()` for the `ticketId`, and reject file names containing `/` or `..` before they reach the storage key (`src/server/uploads/service.ts:7`)."

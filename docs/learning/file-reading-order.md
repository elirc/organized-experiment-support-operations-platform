# File Reading Order

This file will be updated as implementation lands. (The implementation has landed. All twelve paths below were checked and exist.)

## Planned order

1. `docs/architecture/major-decisions.md`
2. `prisma/schema.prisma`
3. `src/server/domain/support.ts`
4. `src/server/auth/session.ts`
5. `src/server/policies/permissions.ts`
6. `src/server/modules/tickets/schemas.ts`
7. `src/server/modules/tickets/workflow.ts`
8. `src/server/modules/tickets/service.ts`
9. `src/server/repositories/prisma/prisma-ticket-repository.ts`
10. `src/app/api/tickets/*`
11. `src/features/tickets/tickets-screen.tsx`
12. `src/features/tickets/ticket-detail-screen.tsx`

## What to look for at each step

Line counts from `wc -l`; line references are absolute.

1. **`docs/architecture/major-decisions.md`.** Read Decision 001 and its retrospective at the end of the file. Then read the verified findings in `docs/architecture/README.md`, so you know where the code disagrees with the docs before you start.
2. **`prisma/schema.prisma` (357 lines).** Focus on `Ticket` (172-209), `SlaSnapshot` (276-295) and `AuditLog` (314-330). Note which relations cascade.
   **Check:** can you say what is deleted along with a ticket? (Comments, attachments, tags, links, snapshot, escalations, audit logs.)
3. **`src/server/domain/support.ts` (211 lines).** The enums as `as const` arrays and Zod schemas (3-47) and `AuthenticatedUser` (49-55). Everything the services pass around is typed here, not by Prisma.
4. **`src/server/auth/session.ts` (64 lines).** JWT creation (13-24) and verification (44-63). Then open `src/server/auth/current-user.ts` (40 lines) and notice the token's `role` is never used.
   **Check:** what makes a deactivated user lose access immediately? (`current-user.ts:19`.)
5. **`src/server/policies/permissions.ts` (81 lines).** The matrix (16-51) and the manager special case (66-72).
   **Check:** which role can reply publicly but cannot view the dashboard? (`customer_portal_user`, line 50.)
6. **`src/server/modules/tickets/schemas.ts` (83 lines).** `csvEnumArray()` (11-26) turns `?status=open,pending` into an array; `updateTicketSchema` requires at least one field (71-73).
7. **`src/server/modules/tickets/workflow.ts` (51 lines).** The transition table (4-12) is the whole state machine.
   **Check:** from `waiting_on_customer`, can a ticket go to `pending`? (No.)
8. **`src/server/modules/tickets/service.ts` (301 lines).** Read `updateTicket()` (88-249) slowly. Mark every check, every read, and the line where the repository is called (234).
   **Check:** which line makes editing a resolved ticket restamp `resolvedAt`? (213.)
9. **`src/server/repositories/prisma/prisma-ticket-repository.ts` (425 lines).** `buildWhere()` (114-134) and `updateTicket()` (256-348).
   **Check:** what does `buildWhere({ queueId: "x" }, ["y"])` return? (`{ queueId: "x" }`; finding F1.)
10. **`src/app/api/tickets/*`.** Three files, 78 lines in total. Each handler is auth, parse, delegate.
11. **`src/features/tickets/tickets-screen.tsx` (305 lines).** Query key and fetch (52-63), create mutation (65-82).
12. **`src/features/tickets/ticket-detail-screen.tsx` (262 lines).** Mutations and invalidations (35-60), the status select (169-181).
    **Check:** does the screen know the user's role? (No; it receives only `ticketId`.)

Files worth adding after these twelve: `src/server/modules/shared/sla-engine.ts` (105 lines, pure, easiest to experiment with) and `src/server/api/route-helpers.ts` (40 lines, explains every status code you will see).

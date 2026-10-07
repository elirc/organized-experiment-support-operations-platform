# How To Study This Codebase

Start from the architecture docs, then move from backend boundaries inward:

1. architecture decisions
2. Prisma schema
3. auth and policy layer
4. workflow services
5. API route handlers
6. client-side query hooks and pages

Focus on why business rules live where they do, not just what the UI does.

## What a junior engineer often does wrong

- starts reading only from React pages
- treats API handlers as the main business logic layer
- ignores permission checks during code reading

## What a mid-level engineer should notice

- which rules are centralized versus duplicated
- where typed validation enters the system
- how queue scope changes behavior

## What a senior engineer worries about

- which changes need transactions
- where audit coverage could drift
- what happens when more workflows and roles are added

## Study ladder

Work through these in order. Each Check can be confirmed from the files cited, without running the app.

**Goal 1: name the layers.** For `PATCH /api/tickets/:id`, name the file at each layer from HTTP to SQL.
**Check:** `src/app/api/tickets/[ticketId]/route.ts` (transport) → `src/server/modules/tickets/schemas.ts` (validation) → `src/server/modules/tickets/service.ts` (rules, using `src/server/policies/permissions.ts` and `workflow.ts`) → `src/server/repositories/prisma/prisma-ticket-repository.ts` (persistence).

**Goal 2: find the scope rule.** Where is it decided which tickets an agent can list?
**Check:** `service.ts:32` picks the queue ids; `prisma-ticket-repository.ts:115` turns them into a `where`. Then notice `:119` (finding F1).

**Goal 3: follow one field end to end.** Trace `firstResponseAt` from a comment to the dashboard.
**Check:** `workflow.ts:31-36` decides, `service.ts:270-275` sets the date, `prisma-ticket-repository.ts:361-368` writes it, `service.ts:277-285` recomputes health, the snapshot upsert stores it (`:377-400`), and the dashboard counts `firstResponseHealth` (`prisma-dashboard-repository.ts:68-71`).

**Goal 4: break a rule on paper.** Describe a request sequence that leaves a ticket closed with no `resolvedAt`.
**Check:** PATCH `{ status: "escalated" }` (as a lead), then PATCH `{ status: "closed" }`. `escalated -> closed` is legal (`workflow.ts:11`) and `resolvedAt` is only set when the resulting status is `resolved` (`service.ts:213`).

**Goal 5: reproduce one finding.** Copy `calculateSlaSnapshot()` and its helpers (`sla-engine.ts:23-105`) into a `.mjs` and show F6.
**Check:** the resolution deadline is the same before, during and after `waiting_on_customer`.

**Goal 6: fix one finding.** Write the change for F8 in `service.ts:213-215`.
**Check:** stamp only on transition, for example `changes.resolvedAt = input.status === "resolved" && existing.status !== "resolved" ? now : existing.resolvedAt ? new Date(existing.resolvedAt) : null`, and the same pattern for `closedAt` and `escalatedAt`, keeping the reopen block at `:217-220`.

## Debugging scenarios

| Symptom | Where to look | Why |
| --- | --- | --- |
| Agent sees tickets from a queue they are not in | `prisma-ticket-repository.ts:119` | `?queueId=` replaces the membership scope (F1) |
| New user with no queues sees every ticket | `prisma-ticket-repository.ts:115` | `[]` means unscoped (F2) |
| Same user gets 403 opening a ticket they can see in the list | `service.ts:45` | Detail uses `assertQueueAccess()`, list does not |
| "Internal server error" when creating several tickets quickly | `service.ts:19-21`, `schema.prisma:174` | Reference collision on a unique column (F10) |
| 500 when the request body is not valid JSON | `src/app/api/tickets/route.ts:19` | `request.json()` throws before Zod |
| 500 when assigning to a user id that was just deleted | `prisma-ticket-repository.ts:258` | Foreign-key error, not mapped to 4xx (F11) |
| Agent changes status, gets "Only leads and managers can reassign tickets" | `service.ts:100` | The client sent `queueId` (even unchanged) together with the status |
| Resolution SLA went from healthy to breached after someone added a tag | `service.ts:213` | `resolvedAt` restamped (F8) |
| A ticket that was `paused` comes back `breached` at its original deadline | `sla-engine.ts:90-94` | Pause is a label (F6) |
| Two escalation rows on one ticket | `service.ts:239-246` | Reason resent while already escalated (F13) |
| Everyone gets logged out after a deploy | `src/lib/env.ts:8` | `AUTH_SECRET` differs between deploys (or one used the fallback) |
| A copied session cookie still works after the user logged out | `src/server/auth/session.ts:39-42` | Logout clears one cookie; tokens are not revocable (F5) |

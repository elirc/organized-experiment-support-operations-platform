# Domain Model

## Primary entities

- `User`: internal staff account with role and queue memberships
- `Requester`: customer/person who opened or is affected by tickets
- `Queue`: operational support queue
- `Ticket`: central work item for support operations
- `TicketComment`: public reply or internal note
- `Attachment`: file linked to tickets or comments
- `SlaPolicy`: target definitions for first response and resolution
- `SlaSnapshot`: computed SLA deadlines and health state for a ticket
- `Escalation`: escalation records and reason tracking
- `AuditLog`: operational history, append-only by convention (nothing in the database prevents updates, and rows cascade-delete with their ticket)
- `Tag`: ticket classification label
- `SavedView`: stored filter/view for internal users

## Modeling principles

- tickets are the aggregate center for workflow activity
- comments distinguish public replies from internal notes explicitly
- history is append-only where practical
- workflow state changes are recorded separately from current ticket fields
- permissions depend on both role and queue visibility

## Early status model

- `new`
- `open`
- `pending`
- `waiting_on_customer`
- `resolved`
- `closed`
- `escalated`

## Early priority model

- `low`
- `medium`
- `high`
- `urgent`

## Early follow-up

- define relational schema and indexes
- define workflow transition rules
- define SLA pause/resume semantics
- define escalation triggers

## Current implementation notes

- `Ticket` is the operational aggregate root.
- `TicketComment` stores both public replies and internal notes using explicit visibility.
- `SlaSnapshot` stores current deadline state instead of recalculating only in the UI.
- `Escalation` is a first-class record, not just a status flag.
- `AuditLog` captures state-changing operations such as assignment, status, queue, and priority changes.
- `QueueMembership` supports queue-based visibility and assignment scope.
- `TicketLink` and `mergedIntoTicketId` provide realistic related-ticket modeling without full merge complexity. They are read into ticket detail but no code path writes them, so `linkedTickets` is always empty unless rows are inserted by hand.

## Who writes each entity

Checked by reading every `create`, `update`, `upsert` and `createMany` in `src/`. "Seed only" means rows exist only if `prisma/seed.ts` created them.

| Entity | Written by | Notes |
| --- | --- | --- |
| `Ticket` | `PrismaTicketRepository.createTicket()` / `updateTicket()` / `addComment()` (`src/server/repositories/prisma/prisma-ticket-repository.ts:186,258,362`) | `addComment()` only sets `firstResponseAt`. |
| `TicketComment` | `addComment()` (`:352`) | No edit or delete path. |
| `SlaSnapshot` | create (`:219`) and two upserts (`:290`, `:377`) | One row per ticket, overwritten in place. |
| `Escalation` | `updateTicket()` (`:317`) | Only ever inserted with default `status: active`. |
| `AuditLog` | create (`:233`), `createMany` (`:328`, `:404`) | Seed writes none, so seeded tickets have empty history. |
| `Tag`, `TicketTag` | nested `connectOrCreate` in create/update (`:201-213`, `:262-279`) | New tags always get colour `#0f766e`. |
| `User`, `Queue`, `QueueMembership`, `Requester`, `SlaPolicy` | seed only | No admin endpoints exist. |
| `Attachment`, `SavedView`, `TicketLink` | nothing (not even the seed) | Schema only. |

So the operational aggregate is real (ticket, comments, snapshot, escalations, audit, tags are all written together inside one transaction per mutation), while the reference data around it is static.

## Enum values the code never produces

Counted with `grep -rn '"<value>"' src` excluding `src/server/domain/support.ts` and tests:

- `QueueVisibility`: `internal`, `restricted`, `shared` are never compared anywhere; they are display-only.
- `EscalationReason`: `sla_breach`, `priority_upgrade`, `customer_risk` are never produced by server code. Only `manual` is (`src/server/modules/tickets/workflow.ts:47`); the others arrive only if a client sends them.
- `EscalationStatus`: `acknowledged` and `resolved` are never written; `active` comes from the column default.
- `AuditAction`: 9 of the 16 values are written (`ticket_created`, `ticket_updated`, `status_changed`, `priority_changed`, `queue_changed`, `assignee_changed`, `ticket_reopened`, `comment_added`, `internal_note_added`). The remaining 7 (`ticket_escalated`, `ticket_closed`, `attachment_added`, `requester_updated`, `queue_created`, `queue_updated`, `policy_updated`) have zero writers.
- `TicketStatus.new` can be entered only at creation; no transition leads back to it.

## Invariants: enforced or not?

| Invariant you might assume | Enforced? | Where |
| --- | --- | --- |
| A ticket's status changes only along legal edges | Yes, per request | `workflow.ts:14-25`, called at `src/server/modules/tickets/service.ts:118-120` |
| ...even under concurrent requests | No | Read outside the transaction (finding F9) |
| `resolvedAt` is set iff the ticket was resolved | No | `escalated -> closed` leaves it null; editing a resolved ticket restamps it (F8) |
| `firstResponseAt` marks the first staff reply | No | Any public reply counts, including from a portal user (F15) |
| An assignee belongs to the ticket's queue | No | No check on create or update (F12) |
| One active escalation per ticket | No | F13 |
| Internal notes are internal | Only on write | F3 |
| Every state change is audited | Mostly | Tags, SLA changes and escalations are not |
| Reference is unique | Yes, by the database | but generated with collisions (F10) |

## Exercise ladder: the model

**Goal 1:** List the rows one successful PATCH can touch.
**Check:** `Ticket`, `TicketTag` (delete and recreate), `Tag` (create if new), `SlaSnapshot`, `Escalation`, `AuditLog`, all in one transaction (`prisma-ticket-repository.ts:257-339`).

**Goal 2:** Which entity would you add to make "first response by staff" a real rule?
**Check:** none. The data is already there (`TicketComment.author.role`). The rule belongs in `shouldCaptureFirstResponse()` (`workflow.ts:31-36`), which needs the author's role as a parameter.

**Goal 3:** Give `Escalation` a lifecycle.
**Check:** when a ticket leaves `escalated`, set its `active` escalations to `resolved` with `resolvedAt` inside the same update transaction, and only create a new escalation when the status *changes* to `escalated`.

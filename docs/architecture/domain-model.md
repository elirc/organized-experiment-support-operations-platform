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
- `AuditLog`: immutable operational history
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
- `TicketLink` and `mergedIntoTicketId` provide realistic related-ticket modeling without full merge complexity.

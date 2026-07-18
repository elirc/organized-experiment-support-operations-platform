# Queue and SLA Design

## Queue goals

- group work by business function
- support ownership and visibility boundaries
- support backlog reporting
- allow manual and rules-based assignment

## SLA goals

- track first response and resolution deadlines
- show healthy, at-risk, and breached states
- support paused countdowns for waiting states
- preserve auditability of deadline changes

## Early design direction

- each ticket belongs to one active queue
- queues can reference default SLA policy
- ticket priority influences SLA deadlines
- waiting-on-customer can pause resolution SLA
- escalations are recorded as explicit records, not just status text

## Current SLA implementation

- queues point to a default `SlaPolicy`
- first response and resolution targets are stored per priority band
- `TicketService` recalculates SLA snapshots on create, update, and reply actions
- first public reply captures `firstResponseAt`
- `waiting_on_customer` pauses resolution health
- statuses and priorities affect recalculation centrally, not in the UI

## Current escalation implementation

- escalations are explicit rows in `Escalation`
- status transition to `escalated` creates an escalation record
- escalation reason defaults to `manual` unless explicitly supplied

## Current async workflow design

- SLA monitor job scans for at-risk and breached tickets
- notification service defines ticket-created, assignment, SLA, escalation, and support-summary events
- support summary job produces queue-level operational summaries

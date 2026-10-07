# Queue and SLA Design

## Queue goals

- group work by business function
- support ownership and visibility boundaries
- support backlog reporting
- allow manual and rules-based assignment (only manual assignment exists in code)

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
- `waiting_on_customer` reports resolution health as `paused`, but does not stop or extend the resolution deadline (see "SLA engine, verified" below)
- statuses and priorities affect recalculation centrally, not in the UI

## Current escalation implementation

- escalations are explicit rows in `Escalation`
- status transition to `escalated` creates an escalation record
- escalation reason defaults to `manual` unless explicitly supplied

## Current async workflow design

- SLA monitor job scans for at-risk and breached tickets (a function only: nothing schedules or calls it, and it reads stored health rather than recomputing it)
- notification service defines ticket-created, assignment, SLA, escalation, and support-summary events (console logging only; ticket-created, assignment and escalation notifications are never sent by any code path)
- support summary job produces queue-level operational summaries (also never called)

## SLA engine, verified

The whole engine is one pure function, `calculateSlaSnapshot()` in `src/server/modules/shared/sla-engine.ts:84-105`. It takes the ticket's timestamps, priority, status and the queue's policy, and returns two deadlines and two health labels.

| Rule | Code | What it really does |
| --- | --- | --- |
| Deadlines | `:86-93` | `createdAt + target(priority)`. Nothing else moves them: not pauses, not priority history, not business hours. Changing priority recomputes both deadlines from `createdAt` with the new targets. |
| Health when completed | `:67-69` | `healthy` if the completion time is on or before the deadline, else `breached`. Completion is `firstResponseAt` or `resolvedAt`. |
| Health when open | `:71-81` | `breached` at or past the deadline, `at_risk` within 30 minutes of it, otherwise `healthy`. The 30 minutes is a constant, not part of the policy. |
| Pause | `:94,100-102` | When `status === "waiting_on_customer"`, resolution health is reported as `paused` and `pausedAt` is set to the evaluation time. First-response health is never paused (`:98` passes `false`). |
| Clock | `:85` | `input.now ?? new Date()`. The service always passes `now` (`src/server/modules/tickets/service.ts:70,229,284`). |

Policy targets used in the seed (`prisma/seed.ts:29-36`):

| Priority | First response | Resolution |
| --- | --- | --- |
| low | 240 min | 2,880 min (48 h) |
| medium | 120 min | 1,440 min (24 h) |
| high | 60 min | 480 min (8 h) |
| urgent | 15 min | 120 min (2 h) |

### What the node checks showed

Each of these was run against a verbatim copy of the engine (see `docs/learning/testing-notes.md` for the script and raw output).

- **Pause is a label (finding F6).** High-priority ticket created 12:00 UTC. Evaluated at 13:00 while `open`: resolution due 20:00. Evaluated at 17:00 while `waiting_on_customer`: `paused`, still due 20:00. Evaluated at 22:00 after going back to `open`: `breached`, still due 20:00. Whatever time the ticket spent in `waiting_on_customer` was counted against the team.
- **Health goes stale (F7).** An urgent ticket evaluated at creation returned `at_risk`; the same inputs 16 minutes later returned `breached`. The stored row only changes when someone creates, updates or comments on the ticket.
- **Urgent tickets start at risk.** Because the at-risk window (30 min) is longer than the urgent first-response target (15 min), every urgent ticket is created `at_risk`.
- **Edits restamp completion times (F8).** A ticket resolved at minute 100 was `healthy`. A PATCH that changed only its priority at minute 600 set `resolvedAt` to minute 600 (`service.ts:213`) and the recomputed resolution health was `breached`.

### Where the snapshot is written

| Trigger | Service line | Repository write | Inside the transaction? |
| --- | --- | --- | --- |
| Create | `service.ts:62-71` | `slaSnapshot.create` at `prisma-ticket-repository.ts:219-231` | Yes (`:185-245`) |
| Any PATCH | `service.ts:222-230` | `slaSnapshot.upsert` at `:290-313` | Yes (`:257-339`) |
| Any comment | `service.ts:277-285` | `slaSnapshot.upsert` at `:377-400` | Yes (`:351-415`) |
| Time passing | none | none | n/a |

Note the policy id written to the snapshot is re-read inside the transaction from the ticket's queue (`getQueuePolicyId()`, `:136-147`), while the targets used to compute the deadlines were read before it (`service.ts:126` or `:260`). If a queue's default policy changed between the two reads, the snapshot would carry one policy's id and another policy's deadlines. No code changes policies today, so this is latent.

## Status transitions, verified

From `src/server/modules/tickets/workflow.ts:4-12`: 7 statuses, 24 legal edges, 18 illegal ones (counted by the node check). Staying in the same status is always allowed (`:15-17`).

| From | Legal targets |
| --- | --- |
| `new` | open, pending, waiting_on_customer, resolved, escalated |
| `open` | pending, waiting_on_customer, resolved, escalated |
| `pending` | open, waiting_on_customer, resolved, escalated |
| `waiting_on_customer` | open, resolved, escalated |
| `resolved` | open, closed |
| `closed` | open |
| `escalated` | open, pending, waiting_on_customer, resolved, closed |

Things the table implies that are easy to miss:

- Nothing can return to `new`, and `open`/`pending`/`waiting_on_customer` cannot go straight to `closed`. `escalated` **can** go straight to `closed`, skipping `resolved`, which leaves `resolvedAt` null (checked: `escalated -> closed` produced `resolvedAt: null`).
- `waiting_on_customer -> pending` is illegal while `pending -> waiting_on_customer` is legal.
- A resolved or closed ticket cannot be escalated without reopening it first.
- Only `closed -> open` is audited as `ticket_reopened`; `resolved -> open` is a plain `status_changed` (`service.ts:205`).

## Escalation, verified

- An `Escalation` row is written when the resulting status is `escalated` and a reason exists (`service.ts:232,239-246`). `determineEscalationReason()` returns the explicit reason, else `manual` when the requested status is `escalated`, else `null` (`workflow.ts:38-51`).
- Because the condition uses the *resulting* status, a PATCH that sends `escalationReason` to a ticket that is already escalated creates a second row (F13).
- Nothing sets `Escalation.status` to `acknowledged` or `resolved`, and `ticket_escalated` is never written to the audit log (`grep -rn '"ticket_escalated"' src` returns nothing).
- There is no automatic escalation on breach. `sla_breach` is a valid reason value but only a client can send it.

## Async work, verified

| Piece | File | Called by |
| --- | --- | --- |
| `runSlaMonitorJob()` | `src/server/jobs/sla-monitor-job.ts:6-47` | nothing |
| `runSupportSummaryJob()` | `src/server/jobs/support-summary-job.ts:8-23` | nothing |
| `notifySlaHealth()` / `sendSupportSummary()` | `src/server/notifications/notification-service.ts:45-47,53-55` | only the two jobs above |
| `notifyTicketCreated()` / `notifyAssignmentChanged()` / `notifyEscalation()` | same file `:37-43,49-51` | nothing |

If the monitor job were scheduled as written, it would re-notify the same tickets on every run (no "already notified" marker), it would miss tickets whose stored health is stale (F7), and it loads every matching ticket in one query with no paging (`:7-18`).

## Exercise ladder: SLA

**Goal 1: compute a deadline by hand.** A `medium` ticket in a queue using the seed policy is created at 09:00. When is resolution due?
**Check:** 09:00 + 1,440 min = 09:00 the next day (`sla-engine.ts:90-93`).

**Goal 2: predict a label.** Same ticket, first public reply at 10:45, evaluated at 11:30. What is `firstResponseHealth`?
**Check:** `healthy`. Due 11:00, completed 10:45, and the completed branch (`:67-69`) ignores `now`.

**Goal 3: prove F6 yourself.** Copy `calculateSlaSnapshot()` with its helpers into a `.mjs`, evaluate one ticket as `open`, then as `waiting_on_customer` later, then as `open` again.
**Check:** `resolutionDueAt` is identical in all three results.

**Goal 4: design real pausing.** What extra state does the engine need?
**Check:** accumulated paused time (or a list of pause intervals) stored on `SlaSnapshot`, plus the time the current pause started. On leaving `waiting_on_customer`, add the elapsed pause to the total; compute `resolutionDueAt = createdAt + target + pausedTotal`. Today `pausedAt` is overwritten on every evaluation, so it cannot serve as the pause start.

**Goal 5: make health live.** Where should re-evaluation run?
**Check:** in a scheduled job that recomputes `calculateSlaSnapshot()` for open tickets (not just reads the stored labels), writes changes, and records which transitions were already notified. Querying `resolutionDueAt < now()` directly would also catch stale rows.

## Debugging scenarios

| Symptom | First place to look |
| --- | --- |
| "We met the SLA but the dashboard says breached" on a resolved ticket | Someone edited it after resolving; `resolvedAt` was restamped (`service.ts:213`). Check the audit log for a later `priority_changed` or `ticket_updated`. |
| A ticket waited on the customer for days and is now breached | Pause does not extend the deadline (`sla-engine.ts:90-94`). |
| The dashboard shows `healthy` for a ticket that is obviously late | Nothing has written to it since it went late; health is write-time only. |
| Every new urgent ticket shows `at_risk` | 30-minute window vs 15-minute target (`sla-engine.ts:77`, `prisma/seed.ts:32`). |
| A ticket shows two active escalations | A PATCH with `escalationReason` hit an already escalated ticket (`service.ts:239-246`). |
| Freshly seeded data disagrees with what the engine computes | The seed writes health by hand (`prisma/seed.ts:164-241`); four of six values differ from the engine (F16). |

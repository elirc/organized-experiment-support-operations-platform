# Learning Docs

This folder is for studying the codebase like a stronger backend-focused engineer.

## Goals

- learn how modules fit together
- learn how requests move through the stack
- learn how stronger engineers review workflow-heavy systems
- learn how to read the codebase without getting lost

## Additional study docs

- `testing-notes.md`

## All learning docs

| Doc | Use it for |
| --- | --- |
| `file-reading-order.md` | The twelve files to read first, with what to look for in each and a check per step |
| `how-to-study-this-codebase.md` | A study ladder and debugging scenarios (symptom to line) |
| `how-to-review-this-codebase.md` | The six review questions applied to real files, with results |
| `backend-concepts-to-study.md` | Each concept mapped to where this repo demonstrates it, and where it does not |
| `testing-notes.md` | What the tests cover, plus the Node checks run for these docs and their raw output |
| `pr-slices.md` | The build as five PR-sized slices, with what each slice's code shows today |
| `build-journal.md` | The original journal, with each claim checked against the code |

The architecture docs (`docs/architecture/`) hold the verified findings (F1-F16, in `docs/architecture/README.md`), the line-numbered request traces (`data-flow.md`) and the SLA analysis (`queue-and-sla-design.md`). The learning docs point there rather than repeat them.

## A two-hour path

1. Read `src/server/policies/permissions.ts` and `src/server/modules/tickets/workflow.ts` (132 lines together). They are pure and hold most of the rules.
2. Read `src/server/modules/tickets/service.ts` (301 lines) with Trace 1 from `docs/architecture/data-flow.md` open beside it.
3. Copy `calculateSlaSnapshot()` into a scratch `.mjs` and reproduce finding F6. Seeing the deadline not move teaches more than reading about it.
4. Read the repository's `updateTicket()` (`src/server/repositories/prisma/prisma-ticket-repository.ts:256-348`) and mark where the transaction starts and ends.
5. Answer the ladder in `how-to-study-this-codebase.md`.

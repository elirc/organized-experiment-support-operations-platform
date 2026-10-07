# Review Checklists

## AI-generated code review checklist

- is the module boundary respected?
- are validations explicit?
- are permissions enforced on the server?
- are transitions and side effects audited?
- are names and abstractions understandable to a human maintainer?
- are tests focused on risky behavior instead of only happy paths?

## Human reviewer checklist

- what behavior could regress?
- what assumptions are hidden?
- does the schema support the workflow cleanly?
- is there accidental coupling between UI and backend logic?

## Both checklists, applied to the code as it stands

Whether the code was AI-generated cannot be determined from the repository, so the checklists were simply applied to the files. Finding numbers refer to `docs/architecture/README.md`.

### AI-generated code review checklist

| Question | File(s) | Result |
| --- | --- | --- |
| Is the module boundary respected? | `src/app/api/*`, `src/server/*`, `src/features/*` | **Mostly yes.** Client components import only *types* from `src/server/domain/support.ts` (all five imports are `import type`), so no server code reaches the browser bundle. Exception: `src/app/api/lookups/route.ts` queries Prisma directly. |
| Are validations explicit? | `src/server/modules/tickets/schemas.ts` | **Yes for shapes, no for references.** Lengths and enums are explicit; ids are only `min(1)`, so nonexistent ids reach the database and fail as 500s (F11). |
| Are permissions enforced on the server? | `src/server/modules/tickets/service.ts` | **Writes yes; reads partly** (F1-F3). Upload intents only check login (F14). |
| Are transitions and side effects audited? | `service.ts:147-211`, `prisma-ticket-repository.ts:316-338` | **Partly.** Field changes yes; tags, SLA snapshots and escalation rows no. |
| Are names and abstractions understandable? | whole `src/server` | **Yes.** Service, repository, policy and workflow files are named for what they do. One misleading name: `pausedAt` is overwritten on every evaluation, so it is "last evaluated while paused", not "paused at" (`sla-engine.ts:101`). |
| Are tests focused on risky behavior? | 3 test files | **Aimed at the right modules, too few cases.** None catches F1-F16 (`docs/architecture/testing-strategy.md`). |

### Human reviewer checklist

| Question | Answer from the code |
| --- | --- |
| What behavior could regress? | Ticket timestamps and SLA health on ordinary edits (F8); list scoping (F1, F2). Neither is pinned by a test. |
| What assumptions are hidden? | That `[]` means "all queues" (`prisma-ticket-repository.ts:115`); that only staff post public replies (`workflow.ts:31-36`); that `AUTH_SECRET` is always set (`src/lib/env.ts:8`). |
| Does the schema support the workflow cleanly? | Yes for the core ticket flow. It cannot express a real SLA pause (no accumulated-pause column) or portal ownership (no user-to-requester link). |
| Is there accidental coupling between UI and backend? | No logic coupling. Type coupling only, via `src/server/domain/support.ts`, which is the intended shared contract. |

### Items worth adding to the checklists

Each of these would have caught a verified finding:

- "Does a filter supplied by the client ever replace a filter derived from the user?" (F1)
- "Does an empty list mean 'nothing' or 'everything'? Is that the same in every caller?" (F2)
- "Is every read-side field filtered for the caller's role, not just every write?" (F3)
- "Is any secret given a default value?" (F4)
- "Are timestamps derived from the transition or from the resulting state?" (F8)
- "Is the state that a write validates against read inside the same transaction?" (F9)

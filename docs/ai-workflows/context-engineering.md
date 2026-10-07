# Context Engineering

## Include

- current architecture decision
- relevant schema and service files
- route contract being changed
- permission and workflow constraints
- tests that define expected behavior

## Exclude

- unrelated UI files
- long generated code without the touched boundary
- stale design ideas that were not chosen

## Rule of thumb

AI performs better when the prompt includes the active module boundary and expected invariants, not the entire repo.

## Concrete example from this build

Included:

- Prisma schema
- ticket service contract
- permission constraints
- SLA behavior expectations
- route shape for `/api/tickets`

Excluded:

- unrelated queue UI details while building ticket mutations
- long generated CSS
- every docs file on every pass

## Context bundles derived from the import graph

The "include" list above is the right idea. The bundles below make it concrete for this codebase. They come from `grep -rln '<module>"' src`, i.e. who imports what, so they reflect the real coupling rather than an assumed one.

| Change you are making | Files that must be in context | Why |
| --- | --- | --- |
| SLA rules | `src/server/modules/shared/sla-engine.ts`, its test, `src/server/modules/tickets/service.ts` (the only caller, 3 call sites), `src/server/modules/tickets/repository.ts` (the snapshot type), `prisma/schema.prisma` lines 258-295 | Changing the snapshot shape ripples into the repository's two upserts |
| Status transitions | `src/server/modules/tickets/workflow.ts`, `workflow.test.ts`, `service.ts:118-120,202-220` | `workflow.ts` has exactly one importer besides its test |
| Permissions | `src/server/policies/permissions.ts` and its three importers: the ticket, queue and dashboard services | Adding a role also touches the Prisma enum (`schema.prisma:10-16`) and `userRoles` in `src/server/domain/support.ts:3-9` |
| Ticket list scoping | `service.ts:29-34`, `prisma-ticket-repository.ts:114-134`, and for consistency `prisma-queue-repository.ts:45-46`, `prisma-dashboard-repository.ts:16-17`, `src/app/api/lookups/route.ts:8` | The "`[]` means everyone" rule is repeated in four places |
| Request/response shapes | `src/server/modules/tickets/schemas.ts` (imported by 3 routes, the service, the repository interface and the Prisma repository) | One schema change reaches six files |
| Shared types | `src/server/domain/support.ts` | Imported by 21 files, including all five client components (as types only) |

What to leave out, concretely: `src/components/ui/*` (presentational, no imports from `src/server`), `globals.css`, and the `docs/ai-workflows/` folder itself, none of which affect server behaviour.

The rule of thumb above holds, with one refinement: include every file that repeats an invariant, not just the file you are changing. The scope rule in the fourth row is the example; a change made in one of its four copies leaves the others inconsistent.

# PR Slices

This file tracks the implementation as if it were delivered in reviewable pull requests.

## Slice 1: Architecture foundation and docs

Purpose:

- define project direction
- record first major decision
- create study-oriented docs structure

Files touched:

- `docs/architecture/*`
- `docs/learning/*`
- `docs/ai-workflows/*`

Main risks:

- docs drift if not updated during implementation

Reviewer focus:

- decision clarity
- whether the architecture is realistic and cohesive

Likely follow-up work:

- scaffold application files
- align code structure with written decisions

What a junior reviewer might miss:

- mismatch between documented boundaries and actual code placement

What a stronger reviewer would flag:

- architecture wording that is too vague to constrain implementation

## Slice 2: App scaffold and schema foundation

Purpose:

- establish the actual app stack
- define the relational model and local development setup

Files touched:

- `package.json`
- `docker-compose.yml`
- `.env.example` (not present in the repository)
- `prisma/schema.prisma`
- `prisma/seed.ts`

Main risks:

- schema drift from workflow expectations
- weak index strategy

Reviewer focus:

- whether entities and relations match the intended support workflows
- whether the schema is ready for reporting and audit queries

Likely follow-up work:

- service/repository implementation
- workflow and permission enforcement

What a junior reviewer might miss:

- that enum choices and relation directions constrain future workflow flexibility

What a stronger reviewer would flag:

- missing transactional thinking around future multi-write operations

## Slice 3: Auth, policies, services, and repositories

Purpose:

- make backend workflow logic real and reviewable

Files touched:

- `src/server/auth/*`
- `src/server/policies/*`
- `src/server/modules/*`
- `src/server/repositories/prisma/*`
- `src/app/api/*`

Main risks:

- permission leakage
- business logic slipping into repository code
- audit or SLA drift between write paths

Reviewer focus:

- server-side auth correctness
- centralized permission checks
- explicit workflow transitions
- persistence mapping accuracy

Likely follow-up work:

- background jobs
- notifications
- attachment flows

What a junior reviewer might miss:

- that simple-looking updates can still be multi-step workflow mutations

What a stronger reviewer would flag:

- missing idempotency/transaction boundaries for future async flows

## Slice 4: Internal operations UI

Purpose:

- provide working internal surfaces that exercise the backend boundaries

Files touched:

- `src/app/(app)/*`
- `src/app/login/page.tsx`
- `src/features/dashboard/*`
- `src/features/tickets/*`
- `src/features/queues/*`
- `src/components/*`

Main risks:

- hidden business logic leaking back into client components
- poor mobile behavior for internal workflows

Reviewer focus:

- whether client screens stay thin and API-driven
- whether role-sensitive actions remain backend enforced

Likely follow-up work:

- richer filters and saved views
- attachments and better ticket editing UX

What a junior reviewer might miss:

- that UI convenience should never be confused with authorization

What a stronger reviewer would flag:

- missing optimistic update discipline and query invalidation boundaries

## Slice 5: Risk-focused tests

Purpose:

- lock down behavior-heavy backend rules before feature expansion

Files touched:

- `src/server/modules/**/*.test.ts`

Main risks:

- false confidence from only happy-path tests

Reviewer focus:

- whether tests protect the most operationally expensive regressions

Likely follow-up work:

- Postgres-backed integration tests
- end-to-end workflow coverage

What a junior reviewer might miss:

- that a few high-value tests beat many shallow tests early on

What a stronger reviewer would flag:

- missing route/integration coverage around auth and persistence boundaries

## What each slice's code shows today

The repository arrived as one import commit, so the slices above cannot be checked as separate pull requests. What can be checked is whether each slice's stated risks and reviewer focus are visible in the files it lists. Finding numbers refer to `docs/architecture/README.md`.

| Slice | Stated main risk | Visible in the code? | Evidence |
| --- | --- | --- | --- |
| 1. Docs foundation | Docs drift during implementation | **Yes.** Examples: `.env.example` and `src/types` are named but do not exist; "paused countdowns" and "customer portal users can only access their own tickets" are not implemented. | Corrections made in place in `README.md`, `docs/architecture/*` |
| 2. Scaffold and schema | Schema drift from workflow expectations; weak indexes | **Partly.** Five tables or columns have no code path (`SavedView`, `TicketLink`, `Attachment`, `mergedIntoTicketId`, `editedAt`); two indexes have no query (`Ticket(requesterId, createdAt)`, `AuditLog(action, createdAt)`). | `docs/architecture/database-design.md` |
| 3. Auth, policies, services, repositories | Permission leakage; audit or SLA drift between write paths | **Yes, both.** Leakage on the list path (F1, F2) and unfiltered internal notes (F3). The three write paths compute SLA the same way, but timestamps drift on edits (F8). | `service.ts`, `prisma-ticket-repository.ts` |
| 4. Internal UI | Business logic leaking into client components | **No.** No client component makes a business decision; the cost is that every control is shown to every role. | `docs/architecture/frontend-backend-structure.md` |
| 5. Risk-focused tests | False confidence from happy-path tests | **Yes.** 8 cases; none would catch any of F1-F16. | `docs/architecture/testing-strategy.md` |

## The "stronger reviewer would flag" lines, checked

| Slice | What a stronger reviewer would flag | Present today? |
| --- | --- | --- |
| 1 | Architecture wording too vague to constrain implementation | Some. "Append-only audit" was not specific enough to prevent `onDelete: Cascade` on `AuditLog.ticket` (`prisma/schema.prisma:325`). |
| 2 | Missing transactional thinking for multi-write operations | No; every multi-row write is one interactive transaction. The gap is that the *read* the write depends on is outside it (F9). |
| 3 | Missing idempotency/transaction boundaries for async flows | Not testable yet, because nothing async runs. The monitor job has no "already notified" marker. |
| 4 | Missing optimistic-update discipline and invalidation boundaries | No optimistic updates are used. One invalidation gap: comments do not invalidate the list (`ticket-detail-screen.tsx:58`). |
| 5 | Missing route/integration coverage around auth and persistence | Yes; no route or database test exists. |

## If the slices were redone

A sixth slice would have been worth carving out between 3 and 4: **"read-path authorization"**. Its files would be `src/server/modules/tickets/service.ts:29-47`, `prisma-ticket-repository.ts:114-134` and `helpers.ts:87-103`; its reviewer focus, "can any role see a row it should not?"; and its tests, the F1-F3 cases listed in `docs/architecture/testing-strategy.md`.

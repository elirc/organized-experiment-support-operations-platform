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
- `.env.example`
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

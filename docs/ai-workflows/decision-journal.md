# Decision Journal

## 2026-04-07

- Chose a modular monolith with domain-oriented service layers.
- Preferred a single agent plus tools for the first stage because the repo is still small and tightly coupled.
- Chose signed-cookie auth with seeded internal users instead of adding a heavier auth framework immediately.
- Kept business rules in services and policies, with API routes acting as transport adapters.
- Prioritized AI generation for scaffolding and repetitive structures, while manually supervising auth/session handling, workflow transitions, SLA logic, and tests.

## Each entry, checked against the code

The process parts of these entries (which agent mode was used, what was supervised) cannot be verified from the repository. The design parts can:

| Entry | Checkable part | Verdict |
| --- | --- | --- |
| Modular monolith with service layers | One deployable Next.js app; services in `src/server/modules/*`, wired in `src/server/app-services.ts:11-19` | **Holds.** |
| Single agent plus tools for the first stage | Process only | Not verifiable. |
| Signed-cookie auth with seeded users | `src/server/auth/session.ts`, `prisma/seed.ts:70-103` | **Holds**, with a hard-coded fallback secret (`src/lib/env.ts:1,8`) and no token revocation. See the retrospective in `docs/architecture/major-decisions.md`. |
| Business rules in services and policies; routes as transport adapters | 10 route files | **Holds** except `src/app/api/lookups/route.ts`, which queries Prisma directly. |
| AI for scaffolding; manual supervision for auth/session, transitions, SLA, tests | Process only, but the outcome of those areas is checkable | The supervised areas are where the verified defects are (secret fallback, timestamp restamping, SLA pause, thin tests). See `where-manual-coding-matters-most.md`. |

## Entries a journal for this code would also need

Stated as facts about the current files, not as history:

- SLA state is stored as a write-time snapshot, not computed on read or on a schedule (`src/server/modules/shared/sla-engine.ts`, `src/server/repositories/prisma/prisma-ticket-repository.ts:290-313`).
- The background jobs and notification service are present but not wired to any trigger (`src/server/jobs/*.ts`).
- Customer portal users exist as a role (`src/server/policies/permissions.ts:50`) but not as a working feature.

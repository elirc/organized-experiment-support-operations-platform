# Support Operations Platform

A production-style customer support ticketing system built to practice backend-heavy product engineering with Next.js, TypeScript, PostgreSQL, Prisma, Zod, React Query, and REST APIs.

## What this project emphasizes

- domain modeling for workflow-heavy systems
- explicit auth and role-based permissions
- queue ownership and visibility
- centralized ticket workflow logic
- SLA and escalation handling
- audit/history modeling
- reporting and operational dashboards
- reviewable service/repository boundaries

## Tech stack

- Next.js App Router
- React + TypeScript
- Node.js
- PostgreSQL
- Prisma
- Tailwind CSS
- Zod
- React Query
- Vitest

## Getting started

1. Create a `.env` file. (There is no `.env.example` in the repository.) It needs `DATABASE_URL` (with the bundled compose file: `postgresql://postgres:postgres@localhost:5432/support_ops`) and `AUTH_SECRET`. If `AUTH_SECRET` is missing, sessions are signed with a hard-coded fallback string (`src/lib/env.ts:1,8`), so always set it.
2. Start PostgreSQL with `docker compose up -d`.
3. Install dependencies with `npm install`.
4. Run `npx prisma generate`.
5. Run `npx prisma db push`.
6. Seed demo data with `npm run db:seed`.
7. Start the app with `npm run dev`.

## Demo accounts

All seeded users use the password `Password123!`.

- `agent@support.local`
- `lead@support.local`
- `manager@support.local`
- `observer@support.local`

## Docs

- Architecture: `docs/architecture`
- Learning guide: `docs/learning`
- AI workflow guide: `docs/ai-workflows`

## Current status

The codebase is being built in staged, PR-like slices. The early slices prioritize architecture, schema, auth/RBAC boundaries, ticket workflow logic, and the backend service layer before polishing broader UI coverage.

## What is actually built (verified against the code)

| Area | State |
| --- | --- |
| REST API | 12 handlers across 10 route files under `src/app/api` (auth x3, dashboard, lookups, queues, tickets list/create, ticket get/patch, comments, upload intent) |
| Screens | Login, dashboard, queues, ticket list with create form, ticket detail with status/priority/queue/assignee controls and comments |
| Business rules | Role permissions (`src/server/policies/permissions.ts`), status transitions (`src/server/modules/tickets/workflow.ts`), SLA calculation (`src/server/modules/shared/sla-engine.ts`) |
| Tests | 3 files, 8 test cases, no database tests |
| Present in the schema only | Saved views, ticket links and merges, attachments |
| Defined but never called | The SLA monitor job and the support summary job have no caller, so none of the five notification methods ever runs |

Demo data: 4 users (no portal user), 3 queues, 3 requesters, 3 tickets, 4 comments, 1 SLA policy (`prisma/seed.ts`). The seed writes SLA health values by hand, and four of the six disagree with what the engine computes.

Before relying on this as a reference implementation, read the verified findings in `docs/architecture/README.md`. The most important are a queue-scope bypass on `GET /api/tickets?queueId=...`, SLA "pause" that does not extend deadlines, SLA health that only updates when a ticket is edited, and the hard-coded fallback `AUTH_SECRET`.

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

1. Copy `.env.example` to `.env`.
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

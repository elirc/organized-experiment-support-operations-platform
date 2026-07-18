# Frontend and Backend Structure

## Frontend responsibilities

- route composition
- data fetching and cache coordination via React Query
- forms and user interaction
- table/filter UI
- role-aware presentation

## Backend responsibilities

- auth context resolution
- request validation
- authorization policies
- workflow/state transition enforcement
- queue assignment rules
- SLA calculations
- escalation and audit creation
- reporting queries

## Current folder direction

- `src/app`: Next.js routes and pages
- `src/components`: shared UI and feature components
- `src/features`: domain-focused client/server entry points
- `src/server`: backend modules, services, repositories, policies, jobs
- `src/lib`: shared utilities
- `src/types`: shared types and enums where needed

## Current structure now in code

- `src/app/api/*`: REST transport adapters
- `src/app/(app)/*`: authenticated internal application routes
- `src/app/login/page.tsx`: sign-in entry point
- `src/features/dashboard/*`: dashboard composition
- `src/features/tickets/*`: ticket list/detail React Query screens
- `src/features/queues/*`: queue dashboard view
- `src/server/modules/*`: domain services, schemas, and workflow logic
- `src/server/repositories/prisma/*`: Prisma-backed persistence adapters
- `src/server/auth/*`: session and current-user helpers
- `src/server/policies/*`: explicit permission rules

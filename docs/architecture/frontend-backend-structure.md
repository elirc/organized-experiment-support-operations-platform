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
- `src/types`: shared types and enums where needed (not created; shared types and enums live in `src/server/domain/support.ts`)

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

## What each screen really is

Line counts from `wc -l`. "Server" means a React Server Component that calls a service directly; "client" means a `"use client"` component that calls REST.

| Route | Page file | Renders | Kind | Data source |
| --- | --- | --- | --- | --- |
| `/login` | `src/app/login/page.tsx` (112 lines) | own form | client | `POST /api/auth/login` (`:21`) |
| `/` | `src/app/(app)/page.tsx` (10) | `DashboardOverview` (143) | server | `dashboardService.getSnapshot()` |
| `/queues` | `src/app/(app)/queues/page.tsx` (10) | `QueueOverview` (40) | server | `queueService.listQueues()` |
| `/tickets` | `src/app/(app)/tickets/page.tsx` (5) | `TicketsScreen` (305) | client | `GET/POST /api/tickets`, `GET /api/lookups` |
| `/tickets/[id]` | `src/app/(app)/tickets/[ticketId]/page.tsx` (11) | `TicketDetailScreen` (262) | client | `GET/PATCH /api/tickets/:id`, `POST .../comments`, `GET /api/lookups` |

All `(app)` pages sit under a layout that calls `requireCurrentUser()` and redirects to `/login` when there is no valid session (`src/app/(app)/layout.tsx:9`). There is no `middleware.ts`; protection is per layout and per API route.

## React Query, as configured

- One `QueryClient` per browser session with `staleTime: 30_000` and `refetchOnWindowFocus: false` (`src/components/providers/query-provider.tsx:8-18`).
- Query keys: `["tickets", search, status]` (`tickets-screen.tsx:53`), `["ticket", id]` (`ticket-detail-screen.tsx:26`), `["lookups"]` (both screens).
- Invalidation: ticket update invalidates `["ticket", id]` and the `["tickets"]` prefix (`ticket-detail-screen.tsx:42-43`); comment invalidates only `["ticket", id]` (`:58`); create invalidates `["tickets"]` (`tickets-screen.tsx:80`).
- No optimistic updates. Every mutation waits for the server and then refetches, which is the safe choice for workflow data whose rules live on the server.

## "Role-aware presentation": what the UI actually does with the role

Only one thing: `AppShell` shows the role as a coloured badge (`src/components/layout/app-shell.tsx:18-30,69`). The ticket screens do not receive the user at all (`TicketDetailScreen` takes only `ticketId`, `src/app/(app)/tickets/[ticketId]/page.tsx:3-10`). Consequences, traced from the code (not observed in a browser for this revision):

- An observer sees the full edit panel (status, priority, queue, assignee selects and the comment box), and every change is refused by the server with 403.
- An agent sees the queue and assignee selects and gets `ASSIGNMENT_FORBIDDEN` (`src/server/modules/tickets/service.ts:100-105`) when using them.
- The status select offers all seven statuses (`ticket-detail-screen.tsx:169-181`), including `new`, which is never a legal target.
- The assignee list is every active user who shares a queue with the viewer, of any role (`src/app/api/lookups/route.ts:31-51`), so observers can be chosen as assignees and the server will accept it.

This is the intended split ("UI convenience should never be confused with authorization", `docs/learning/pr-slices.md`), and the server does hold the line. The cost is poor UX, not a security hole. Showing only allowed actions would need the permission list (or the user) passed to the screens; `hasPermission()` in `src/server/policies/permissions.ts:53-55` is pure and could be shared.

## Errors on the way back

`fetchJson()` throws `new Error(body.error ?? body.message ?? "Request failed")` (`src/lib/fetcher.ts:10-16`). The `code` field the API returns (`src/server/api/route-helpers.ts:24-25`) and the Zod `issues` (`:14`) are discarded, so screens can show a message but cannot react to a specific error code or highlight a specific field.

The server pages call services that can throw `AppError` (for example a portal user opening `/`, which lacks `dashboard:view`). There is no `error.tsx` in the app tree, so that surfaces as Next.js's default error page.

## Exercise ladder: the frontend boundary

**Goal 1:** Find every place a client component decides something a server should decide.
**Check:** none decides a business rule. The status options and the assignee list are presentation choices; all enforcement is in `TicketService`. (This is worth confirming yourself with `grep -rn "role" src/features`, which returns only type declarations.)

**Goal 2:** After posting a comment and navigating back, why can the ticket list show stale data?
**Check:** the comment mutation does not invalidate `["tickets"]` (`ticket-detail-screen.tsx:58`), and with `staleTime` at 30 s a cached list is reused without refetching for up to 30 s.

**Goal 3:** Make 403s understandable.
**Check:** return `code` through `fetchJson()` (for example attach it to the thrown error) and map `ASSIGNMENT_FORBIDDEN`, `ESCALATION_FORBIDDEN` and `INVALID_STATUS_TRANSITION` to messages in the detail screen.

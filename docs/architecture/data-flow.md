# Data Flow

This file describes how requests move through the system.

## Intended request path

1. Client calls REST endpoint through a typed API client.
2. Route handler authenticates the session/user context.
3. Request payload is validated with Zod.
4. Authorization policy is checked against role and queue visibility.
5. Domain service executes workflow logic.
6. Repository layer reads/writes through Prisma.
7. Audit and async side effects are recorded.
8. Response DTO is returned to the client.
9. React Query updates client cache from server responses.

## Async workflow design now in code

- `src/server/notifications/notification-service.ts` defines notification contracts
- `src/server/jobs/sla-monitor-job.ts` models SLA warning/breach scanning
- `src/server/jobs/support-summary-job.ts` models scheduled support summary delivery
- `src/app/api/uploads/route.ts` models an upload-intent API for attachment workflows

## Design rules

- no business rules in React components
- minimal logic in route handlers
- validation happens before service execution
- authorization is explicit and reviewable
- database access is concentrated behind repositories/services

## Current implementation path

Example mutation path for ticket update:

1. Client component calls `/api/tickets/[ticketId]` with `PATCH`.
2. Route handler parses JSON and validates with `updateTicketSchema`.
3. Route resolves the authenticated user from the signed session cookie.
4. `TicketService` checks role permission and queue scope.
5. Workflow logic validates status transitions and reassignment rules.
6. SLA snapshot is recalculated in the service.
7. Prisma repository applies persistence changes and writes audit entries.
8. Updated ticket detail is returned as the API response.

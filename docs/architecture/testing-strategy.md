# Testing Strategy

## Current approach

Keep testing light but meaningful, with emphasis on backend behavior that often regresses:

- validation tests
- permission/policy tests
- ticket workflow transition tests
- SLA calculation tests
- escalation trigger tests
- a small number of integration-style API/service tests

## Why

Support systems fail in workflow edges more often than in simple CRUD rendering. The most valuable early tests protect rules, not just components.

## Planned tooling

- Vitest for unit and integration-style tests
- test database strategy for Prisma-backed flows
- focused fixtures instead of large factory complexity

## Tests currently included

- workflow rule tests for legal/illegal status transitions
- SLA calculation tests for at-risk and paused behavior
- service-level tests for permission-sensitive ticket behavior

## Why these first

These tests protect the parts most likely to regress during backend-heavy iteration: transition rules, deadline semantics, and permission checks.

## What a more production-grade setup would add later

- repository integration tests against a dedicated Postgres test database
- API contract tests around route handlers
- end-to-end tests for login, ticket creation, assignment, and escalation flows
- performance tests for reporting queries
- security tests around auth/session handling and attachment upload paths

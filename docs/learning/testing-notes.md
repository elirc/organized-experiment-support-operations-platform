# Testing Notes

## What tests are included

- unit-style workflow tests for legal and illegal ticket transitions
- unit-style SLA tests for at-risk and paused states
- service-level tests that exercise permission-sensitive ticket behavior using fake repositories

## Why these tests were chosen

These protect the highest-risk backend rules with minimal setup cost. A stronger team usually tests expensive operational behavior first, not just components or happy-path CRUD.

## What this setup does not yet cover

- Prisma repository behavior against a real Postgres database
- full API route tests
- end-to-end browser flows
- background job behavior
- attachment handling

## What a more serious production-grade setup would look like

- dedicated Postgres test database with isolated schema per test run
- repository integration tests for ticket writes, audit logs, and reporting queries
- API tests that verify auth failures, validation failures, and successful mutations
- end-to-end tests for login, create ticket, assign, reply, escalate, resolve, and reopen flows
- performance tests for dashboards and queue backlog queries
- security tests for session handling and upload paths

## What stronger teams notice here

- early tests should anchor behavior-heavy backend rules
- fake repositories are useful for service-level tests, but they do not replace persistence tests
- once async jobs and attachments land, the test pyramid needs another layer

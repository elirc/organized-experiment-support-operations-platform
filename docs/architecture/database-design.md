# Database Design

## Goals

- normalize core operational entities
- keep audit trail queryable
- support realistic filtering and dashboards
- use indexes for common support workflows

## Early database themes

- strong enums for status, priority, role, comment visibility, SLA state
- append-only audit/event records for important transitions
- separate requester identity from internal user identity
- support many-to-many queue memberships and ticket tags

## To finalize next

- Prisma schema
- foreign keys and cascades
- index strategy
- attachment metadata shape
- saved view model

## Current schema coverage

- users, queues, queue memberships
- requesters
- tickets, tags, ticket links, merged tickets
- ticket comments and attachments
- SLA policies and SLA snapshots
- escalations
- audit logs
- saved views

## Current index strategy

- ticket queue/status/priority combinations for worklists
- ticket assignee/status for workload views
- requester and ticket timestamps for requester history
- SLA health indexes for breach/at-risk reporting
- audit action/timestamp indexes for timeline queries

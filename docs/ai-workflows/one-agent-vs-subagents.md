# One Agent Vs Subagents

## Current recommendation

Use a single agent plus tools for the earliest architecture and scaffolding stage.

## Why

- the repo is small and tightly coupled right now
- one agent can keep foundational decisions coherent
- subagents become more useful once modules are separated and parallel tasks have clear ownership

## When subagents start making sense

- one agent maps the repo
- one agent implements dashboard/reporting queries
- one agent writes tests for ticket workflow rules
- one agent reviews authorization boundaries

## Current build-stage recommendation

For the current repo state, subagents are still optional rather than necessary.

Why:

- backend and frontend boundaries were still moving together
- a single agent could keep schema, services, routes, and docs aligned
- the overhead of delegation would have been higher than the parallelism gain

Subagents become more valuable once the project grows into independent workstreams such as:

- attachment storage implementation
- notification/background worker implementation
- Postgres-backed integration test expansion
- saved views/reporting enhancements

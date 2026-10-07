# Major Decisions

This file records the major architectural decisions made during the build.

## Decision 001: Use a modular monolith with domain-oriented service layers

Date: 2026-04-07

### Why this matters

Support systems accumulate workflow complexity quickly: permissions, queues, SLA timers, escalations, audit history, reporting, and async notifications. If business rules leak into React components or route handlers, the code becomes hard to review and dangerous to change.

### Options considered

#### Option A: Thin CRUD handlers directly over Prisma

Pros:

- fastest to scaffold
- fewer files at the start

Cons:

- business rules end up duplicated in route handlers and UI
- hard to enforce workflow/state transitions consistently
- weak auditability and permission reviewability
- painful once SLA and escalation logic grows

Likely future pain:

- route files become mini-monoliths
- regressions in status transitions and permissions

#### Option B: Modular monolith with domain modules, service layer, repositories, and policy helpers

Pros:

- strong fit for one team and one deployable application
- centralized workflow and authorization logic
- easier testing of backend rules without UI
- clear path for future job workers and reporting modules

Cons:

- more upfront structure
- requires discipline to keep modules clean

Likely future pain:

- some duplication between service and repository boundaries if over-engineered

#### Option C: Full DDD / CQRS / event-sourced architecture from day one

Pros:

- powerful for complex operational systems
- explicit audit/event model

Cons:

- too heavy for current project scope
- high cognitive overhead for learning and iteration
- easy to build an architecture demo instead of a usable product

Likely future pain:

- velocity loss
- accidental complexity

#### Option D: Microservices split by tickets, users, notifications, and reporting

Pros:

- clean theoretical isolation

Cons:

- unjustified operational complexity
- harder local development and slower learning loop
- auth and transaction boundaries get worse, not better, for this app size

Likely future pain:

- distributed-system problems before product maturity

### Decision

Choose Option B: a modular monolith with domain-oriented service layers.

### Why this beats the others

This gives us the best tradeoff between realism and maintainability. It keeps the system production-shaped while avoiding premature distributed complexity. The key idea is that HTTP handlers become transport adapters, not the home of business rules.

### What junior, mid, and senior engineers notice

Junior engineers often optimize for getting CRUD working quickly and underestimate long-term workflow complexity.

Mid-level engineers usually notice the need to centralize validation, permissions, and transition rules before feature count grows.

Senior engineers worry about change safety, auditability, ownership boundaries, and how the codebase behaves after six months of incremental feature work by multiple people.

### Recommended AI workflow

Best mode for this stage: Single Agent + Tools.

Why:

- the repo is empty, so context is still small
- one agent can make coherent foundational decisions
- subagents would add overhead before there is enough structure to parallelize meaningfully

### Manual vs AI-assisted

AI-assisted:

- scaffolding files and folders
- drafting first-pass docs
- generating boilerplate route/service/repository structure
- generating repetitive schema and DTO shapes

Manual or carefully supervised:

- domain boundaries
- permissions model
- workflow rules
- SLA semantics
- schema constraints and indexes
- tests that prove important operational behavior

### Notes for future slices

- keep transport, validation, authorization, services, and persistence separate
- prefer domain modules over broad technical buckets when business logic grows
- use docs as a permanent decision journal, not a one-time design artifact

## Decision 002: Use signed cookie auth with seeded internal users instead of adding a hosted auth layer now

Date: 2026-04-07

### Why this matters

Auth shapes the whole request path. If we hide identity inside frontend state or skip server-side user context early, the rest of the permission model becomes fake.

### Options considered

#### Option A: Skip real auth and hardcode a current user in the UI

Pros:

- fastest possible scaffold

Cons:

- backend permissions become untrustworthy
- reviewers cannot inspect a real auth boundary
- teaches the wrong habit

#### Option B: Custom signed session cookie with credential login against seeded users

Pros:

- explicit backend auth flow
- easy to understand and review
- keeps role and queue checks server-side
- good learning fit for this stage

Cons:

- not a production-ready identity lifecycle
- missing password reset, MFA, SSO, and account recovery

#### Option C: Add NextAuth/Auth.js immediately

Pros:

- more production-shaped for session lifecycle
- easier provider expansion later

Cons:

- more integration overhead right now
- can distract from the support domain itself

#### Option D: Use Clerk/Auth0/SaaS auth from day one

Pros:

- faster path to polished auth UX
- rich hosted identity features

Cons:

- pulls learning away from backend workflow design
- adds vendor coupling and config overhead

### Decision

Choose Option B for now.

### Why this beats the others

It gives the project a real server-side auth boundary without letting auth integration dominate the build. The important learning goal here is explicit user context, session verification, RBAC, and queue-based authorization. A stronger team could later swap the login provider while keeping policy and service layers intact.

### What junior, mid, and senior engineers notice

Junior engineers often stop at "is someone logged in?"

Mid-level engineers notice that role and queue context must survive the transport boundary and be rechecked on the server.

Senior engineers notice secret handling, session invalidation, stale role data, auditability, and how easy it will be to replace the login provider later.

## Retrospective: the two decisions against the code

The decisions above were written at the start of the build. This section checks how they came out, using only what is in the repository.

### Decision 001 (modular monolith, service layer) held up well

| Promise | Outcome | Evidence |
| --- | --- | --- |
| HTTP handlers are transport adapters | **Yes**, with one exception. Every ticket route is 3-4 lines inside `withRouteHandler()`. `GET /api/lookups` queries Prisma in the route. | `src/app/api/tickets/route.ts:6-24`; `src/app/api/lookups/route.ts:10-53` |
| Centralised workflow rules | **Yes.** Transitions, first-response capture and escalation reasons live in one 51-line file. | `src/server/modules/tickets/workflow.ts` |
| Centralised authorization | **Yes for writes**, weaker for reads (findings F1-F3). Every check goes through `assertPermission()`/`assertQueueAccess()`. | `src/server/policies/permissions.ts:53-81` |
| Backend rules testable without UI | **Yes, and used.** `TicketService` takes repository interfaces, and the service test swaps in fakes. | `src/server/modules/tickets/repository.ts:66-77`, `service.test.ts:85-128` |
| "Some duplication between service and repository" (the predicted pain) | **Visible.** The SLA snapshot upsert is written out twice, field by field (`prisma-ticket-repository.ts:290-313` and `:377-400`), and the queue policy is read in the service and again in the repository (`service.ts:126`, `prisma-ticket-repository.ts:288`). | as cited |

### Decision 002 (signed cookie, seeded users) delivered the learning goal but not the safeguards it named

The decision says senior engineers "notice secret handling, session invalidation, stale role data". Against the code:

| Concern named in the decision | Outcome | Evidence |
| --- | --- | --- |
| Stale role data | **Handled well.** The role in the JWT is ignored; role, memberships and `isActive` are reloaded on every request. | `src/server/auth/current-user.ts:17-28` |
| Secret handling | **Not handled.** A hard-coded fallback secret is used when `AUTH_SECRET` is unset. | `src/lib/env.ts:1,8`; finding F4 |
| Session invalidation | **Not handled.** Logout deletes the cookie; the token stays valid for 7 days. | `src/server/auth/session.ts:22,39-42`; F5 |
| Swappable login provider | **Plausible.** Only `session.ts`, `current-user.ts` and the login route know how identity is established; services receive an `AuthenticatedUser`. | `src/server/domain/support.ts:49-55` |

### What a third decision record should have covered

The repository makes at least two significant choices with no decision record: storing SLA state as a mutable snapshot computed at write time (rather than computing on read or on a schedule), and leaving async work as uncalled functions. Both are reasonable for a first slice, and both are where the verified findings cluster (F6, F7, and the async rows in `docs/architecture/queue-and-sla-design.md`).

# Auth and Permissions

## Roles

- `support_agent`
- `support_lead`
- `support_manager`
- `observer`
- `customer_portal_user`

## Permission design principles

- permissions are explicit, not inferred from UI
- roles define broad capability
- queue membership narrows operational visibility
- customer-facing access is isolated from internal access
- write actions require server-side policy checks

## Early examples

- agents can view and update tickets in permitted queues
- leads can reassign and escalate within broader scope
- managers/admins can manage queues, policies, and staff settings (intended: `queues:manage` exists in the map but no route or service checks it, and there are no queue, policy or staff endpoints)
- observers can read permitted data but cannot mutate
- customer portal users can only access their own visible tickets and replies (intended, **not implemented**: there is no requester-to-user link, and internal notes are returned to every role that can view a ticket; see "Corrections and gaps" below)

## Current implementation

- Auth uses a signed HTTP-only session cookie. The value is an HS256 JWT signed with `AUTH_SECRET`, or with a hard-coded fallback string when that variable is unset.
- Login validates seeded internal user credentials against hashed passwords.
- Every API route resolves the current user on the server.
- Permissions are checked with `assertPermission`.
- Queue visibility is checked with `assertQueueAccess`.
- Managers are global by role.
- Agents, leads, and observers are queue-scoped by membership.
- Reassignment and escalation are reserved for leads and managers in the current implementation.

## The permission matrix as written in code

From `src/server/policies/permissions.ts:16-51`. Y means the action is in that role's list.

| Action | agent | lead | manager | observer | portal user |
| --- | --- | --- | --- | --- | --- |
| `dashboard:view` | Y | Y | Y | Y | |
| `tickets:view` | Y | Y | Y | Y | Y |
| `tickets:create` | Y | Y | Y | | |
| `tickets:update` | Y | Y | Y | | |
| `tickets:assign` | | Y | Y | | |
| `tickets:escalate` | | Y | Y | | |
| `tickets:add-public-reply` | Y | Y | Y | | Y |
| `tickets:add-internal-note` | Y | Y | Y | | |
| `queues:view` | Y | Y | Y | Y | |
| `queues:manage` | | | Y | | |
| **Count** | 7 | 9 | 10 | 3 | 2 |

Queue scope is a separate axis. `canAccessQueue()` returns `true` for every queue when the role is `support_manager` and otherwise checks `actor.queueIds` (`permissions.ts:66-72`). `queueIds` comes from `QueueMembership` rows, re-read on every request (`src/server/repositories/prisma/prisma-user-repository.ts:34,56-69`).

## Session lifecycle, line by line

1. `POST /api/auth/login` parses `{ email, password }` with `loginSchema` (`src/app/api/auth/login/route.ts:8-9`; email must be valid, password at least 8 characters, `src/server/modules/auth/schemas.ts:3-6`).
2. `AuthService.login()` looks the user up by email and compares with bcrypt (`src/server/modules/auth/service.ts:10-12`). Unknown email and wrong password give the same 401 message. An inactive account gets 403, but only *after* the password check succeeds (`:19-24`).
3. `setSessionCookie()` signs an HS256 JWT with `sub = user.id` plus `email`, `name`, `role`, expiring in 7 days (`src/server/auth/session.ts:13-24`), and sets it `httpOnly`, `sameSite: "lax"`, `secure` only in production, `maxAge` 7 days (`:30-36`).
4. On each request `readSessionToken()` verifies the signature and expiry, returning `null` on any failure (`session.ts:44-63`).
5. `getCurrentUser()` ignores the `role` claim in the token. It reloads the user by `sub` and returns `null` if the user is missing or inactive (`src/server/auth/current-user.ts:10-29`). This is the strongest part of the design: role changes, membership changes and deactivation take effect on the next request.
6. Pages call `requireCurrentUser()`, which redirects to `/login` (`current-user.ts:32-39`, used by `src/app/(app)/layout.tsx:9`). API routes call `requireApiUser()`, which throws a 401 `AppError` (`src/server/auth/require-api-user.ts:4-15`).
7. `POST /api/auth/logout` deletes the cookie (`session.ts:39-42`). Nothing is recorded server-side.

## Corrections and gaps (verified against the code)

1. **Portal users are not isolated.** There is no field connecting a `User` to a `Requester` (`prisma/schema.prisma:98-115,148-162`), so "their own tickets" cannot be expressed. Portal users have `tickets:view` (`permissions.ts:50`). With no memberships, the list endpoint shows them every ticket (finding F2 in `docs/architecture/README.md`) while the detail endpoint refuses every ticket. The seed creates no portal user (`prisma/seed.ts:70-103`), so this path is untested.
2. **Internal notes are not filtered on read** (F3). Permission to *write* an internal note is checked (`src/server/modules/tickets/service.ts:254-258`); permission to *read* one is not.
3. **The list filter can widen scope** (F1). `?queueId=` overrides the membership filter in `buildWhere()` (`src/server/repositories/prisma/prisma-ticket-repository.ts:115,119`).
4. **`queues:manage` is unused.** `grep -rn "queues:manage" src` finds only `permissions.ts:14,47`.
5. **`QueueVisibility` does not affect access.** `internal`, `restricted` and `shared` (`schema.prisma:18-22`) are only displayed (`src/features/queues/queue-overview.tsx:15`). A `restricted` queue is as visible as any other to its members, and to managers.
6. **Fallback secret** (F4). `src/lib/env.ts:1,8`. Nothing fails fast when `AUTH_SECRET` is missing.
7. **No revocation** (F5). A copied cookie works for up to seven days after logout, unless the user is deactivated.
8. **Login timing.** `!user || !(await verifyPassword(...))` (`auth/service.ts:12`) skips bcrypt for unknown emails, so response time can reveal whether an email exists. There is no attempt limit.
9. **Assignment rules differ between create and update** (F12). `tickets:assign` guards update (`service.ts:100-105`) but not create (`:50-51`).
10. **Upload intents check only authentication** (F14). `src/app/api/uploads/route.ts:10`.
11. **CSRF relies on `SameSite=Lax`.** Mutations are `POST`/`PATCH` with JSON bodies and there is no CSRF token. Lax cookies are not sent on cross-site `POST`, which is the protection actually in force.

## Exercise ladder: authorization

**Goal 1: read the matrix.** Using only `permissions.ts`, list who can escalate a ticket.
**Check:** `support_lead` and `support_manager` (`permissions.ts:32,43`). The service enforces it at `service.ts:111-116`.

**Goal 2: run the scope rule without a database.** Copy `canAccessQueue()` (`permissions.ts:66-72`) and `buildWhere()` (`prisma-ticket-repository.ts:114-134`) into a scratch `.mjs`. Call `buildWhere({ queueId: "vip" }, ["tech"])`.
**Check:** it returns `{ queueId: "vip" }`. The membership scope is gone.

**Goal 3: fix F1 in the right layer.** Decide where the check belongs.
**Check:** in `TicketService.listTickets()`, call `assertQueueAccess(actor, input.queueId)` when `input.queueId` is set, before reaching the repository. Fixing it only in `buildWhere()` (for example by intersecting) also works, but then the service no longer owns the rule.

**Goal 4: fix F2 without breaking managers.** The repositories use `[]` to mean "all queues".
**Check:** pass `null` (or a flag) for "unscoped" and treat `[]` as "nothing". Then a non-manager with no memberships sees no tickets, matching what `/api/lookups` already does (`lookups/route.ts:8`).

**Goal 5: design portal isolation.** What would `listTickets()` need to know about a portal user?
**Check:** the `Requester` they represent. That needs a schema change (a nullable `requesterId` on `User`, or a join table), a `requesterId` filter in `buildWhere()`, and a `visibility: "public_reply"` filter on comments for that role.

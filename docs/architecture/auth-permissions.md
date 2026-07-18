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
- managers/admins can manage queues, policies, and staff settings
- observers can read permitted data but cannot mutate
- customer portal users can only access their own visible tickets and replies

## Current implementation

- Auth uses a signed HTTP-only session cookie.
- Login validates seeded internal user credentials against hashed passwords.
- Every API route resolves the current user on the server.
- Permissions are checked with `assertPermission`.
- Queue visibility is checked with `assertQueueAccess`.
- Managers are global by role.
- Agents, leads, and observers are queue-scoped by membership.
- Reassignment and escalation are reserved for leads and managers in the current implementation.

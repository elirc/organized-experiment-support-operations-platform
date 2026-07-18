# Prompt Patterns

## Weak prompt

"Build the ticket system backend."

Why weak:

- unclear scope
- no invariants
- no success criteria

## Better prompt

"Implement ticket creation and assignment APIs in the existing modular monolith structure. Keep validation in Zod, auth in the policy layer, and workflow logic in server services. Add tests for illegal status transitions and unauthorized reassignment."

## Strong prompt

"In this Next.js + TypeScript support platform, implement the ticket creation, reassignment, and status transition backend flows. Use the existing boundaries: route handlers as transport adapters, Zod schemas at the API boundary, policy helpers for authorization, service layer for workflow rules, Prisma repositories for persistence, and audit log creation on every state-changing mutation. Do not put business logic in React components. Add focused tests for queue visibility, illegal transitions, SLA recalculation after reassignment, and audit entries. Update docs/learning/pr-slices.md and docs/architecture/data-flow.md if the data path changes."

# Where Manual Coding Matters Most

## Code carefully by hand or with tight supervision

- permission rules
- ticket workflow transitions
- SLA pause/resume semantics
- escalation triggers
- data model constraints and indexes
- integration tests for risky operational flows

## Safe areas for heavier AI generation

- scaffolding
- repetitive DTOs
- docs first drafts
- route and form boilerplate
- simple table/filter UI shells

## Examples from this build

Needed close supervision:

- preventing secret leakage from shared env helpers
- keeping queue access checks server-side
- validating status transitions before persistence
- ensuring SLA recalculation stays outside React components

Safe to generate first and review:

- repeated API route wrappers
- CRUD-ish form shells
- card/table UI structure
- initial documentation drafts

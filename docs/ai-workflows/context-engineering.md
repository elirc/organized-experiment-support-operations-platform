# Context Engineering

## Include

- current architecture decision
- relevant schema and service files
- route contract being changed
- permission and workflow constraints
- tests that define expected behavior

## Exclude

- unrelated UI files
- long generated code without the touched boundary
- stale design ideas that were not chosen

## Rule of thumb

AI performs better when the prompt includes the active module boundary and expected invariants, not the entire repo.

## Concrete example from this build

Included:

- Prisma schema
- ticket service contract
- permission constraints
- SLA behavior expectations
- route shape for `/api/tickets`

Excluded:

- unrelated queue UI details while building ticket mutations
- long generated CSS
- every docs file on every pass

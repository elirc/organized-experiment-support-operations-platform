# Future Risks

## Known risk areas

- permission drift between UI assumptions and backend policy rules
- workflow complexity growing faster than current state model
- reporting queries becoming expensive without read-model tuning
- SLA semantics changing once real business rules are introduced
- attachment storage/security concerns
- notification delivery and idempotency
- audit volume growth

## Mitigation approach

- centralize policies and state transitions
- keep dashboard queries isolated and reviewable
- document decisions as they are made
- write tests around operationally risky behaviors

## Current known gaps

- attachments currently expose an upload-intent contract, but not a real blob storage implementation
- notification and job logic is intentionally mocked to console-oriented flows rather than a durable queue/worker setup
- saved views exist in the schema but do not yet have UI or API coverage
- current auth is intentionally simple and should be swapped for a fuller identity solution if this became a real product

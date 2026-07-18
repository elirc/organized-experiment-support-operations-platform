# Decision Journal

## 2026-04-07

- Chose a modular monolith with domain-oriented service layers.
- Preferred a single agent plus tools for the first stage because the repo is still small and tightly coupled.
- Chose signed-cookie auth with seeded internal users instead of adding a heavier auth framework immediately.
- Kept business rules in services and policies, with API routes acting as transport adapters.
- Prioritized AI generation for scaffolding and repetitive structures, while manually supervising auth/session handling, workflow transitions, SLA logic, and tests.

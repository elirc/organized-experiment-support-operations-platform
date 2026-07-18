# How To Review This Codebase

Review backend-heavy changes in this order:

1. Does the change put business logic in the right layer?
2. Is validation explicit and close to the API boundary?
3. Is authorization enforced server-side?
4. Are workflow transitions legal and audited?
5. Are reporting or list queries indexed and scoped well?
6. Are tests protecting the risky behavior?

A strong review focuses on behavior, safety, and change impact, not just code style.

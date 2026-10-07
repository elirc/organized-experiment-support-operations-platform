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

## How the "close supervision" areas came out

Whether these areas were hand-written or supervised cannot be verified. What can be checked is the state of each area in the code. Finding numbers refer to `docs/architecture/README.md`.

| Area named above | State in the code | Evidence |
| --- | --- | --- |
| Permission rules | Write checks sound; read checks have gaps | F1, F2, F3 |
| Ticket workflow transitions | Sound table; timestamps derived wrongly; checks against a stale read | `workflow.ts:4-25`; F8, F9 |
| SLA pause/resume semantics | **Not implemented beyond a label** | F6 |
| Escalation triggers | Manual only; duplicates possible; never closed | F13 |
| Data model constraints and indexes | Constraints mostly right; audit cascade contradicts "append-only"; two indexes unused | `docs/architecture/database-design.md` |
| Integration tests for risky flows | None exist | `docs/architecture/testing-strategy.md` |

And the four "needed close supervision" examples:

| Example | Outcome | Evidence |
| --- | --- | --- |
| Preventing secret leakage from shared env helpers | **Leak avoided, weak default kept.** `src/lib/env.ts` holds both `publicEnv` and `serverEnv`; the only importers are a server layout (`src/app/layout.tsx:6`) and `src/server/auth/session.ts:4`, so the auth secret is not bundled for the browser. But the file supplies a hard-coded fallback secret (`env.ts:1,8`), and nothing (such as the `server-only` package) stops a client component from importing it in future. | F4 |
| Keeping queue access checks server-side | **Yes**, all checks are in services. The gaps are in what the server checks, not where. | F1, F2 |
| Validating status transitions before persistence | **Yes** (`service.ts:118-120` runs before `:234`) | |
| Keeping SLA recalculation out of React components | **Yes.** No component computes SLA; they display stored values. | `grep -rn calculateSlaSnapshot src` finds only `sla-engine.ts`, its test and `service.ts` |

The pattern is consistent: the *placement* rules (which layer owns what) held everywhere, while the *semantic* rules inside those layers (pause, timestamps, read scoping) are where the defects are. That is the honest lesson for deciding where manual attention pays off: code review of layer boundaries is cheap and was enough here; correctness of the rules themselves needed tests that do not exist.

# Reusable Skills

## Current view

This stage does not need a custom reusable skill yet.

If the project grows, a reusable skill could help with:

- PR slice documentation updates
- decision journal formatting
- backend review checklist application

## Status, and what a review skill would need

No skill files exist in the repository (there is no `.claude/`, `skills/` or similar directory), which matches "does not need a custom reusable skill yet".

If the third bullet ("backend review checklist application") were built, the verified findings suggest what it should check mechanically. Each line below is a search that finds a real problem in this codebase today:

| Check | Search | Finds |
| --- | --- | --- |
| Empty list treated as "no filter" | `grep -rn "length > 0 ?" src/server/repositories` | Three repositories (finding F2) |
| Client filter spread after a scope filter | read `buildWhere()`-style functions for a later spread of the same key | `prisma-ticket-repository.ts:119` (F1) |
| Secrets with defaults | `grep -rn "process.env.*??" src` | `src/lib/env.ts:8` (F4); it also matches `:4`, a harmless app-name default |
| Non-`AppError` failures reaching the 500 branch | `grep -rn "throw new Error" src/server` | Four plain `Error` throws in the ticket repository (`:143,250,344,420`) |
| Writes validated against a read outside the transaction | read every service method that loads, checks, then calls a repository write | `service.ts:91` then `prisma-ticket-repository.ts:257` (F9) |

This is deliberately short. Anything more detailed would be designing a tool that does not exist.

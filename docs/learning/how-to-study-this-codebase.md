# How To Study This Codebase

Start from the architecture docs, then move from backend boundaries inward:

1. architecture decisions
2. Prisma schema
3. auth and policy layer
4. workflow services
5. API route handlers
6. client-side query hooks and pages

Focus on why business rules live where they do, not just what the UI does.

## What a junior engineer often does wrong

- starts reading only from React pages
- treats API handlers as the main business logic layer
- ignores permission checks during code reading

## What a mid-level engineer should notice

- which rules are centralized versus duplicated
- where typed validation enters the system
- how queue scope changes behavior

## What a senior engineer worries about

- which changes need transactions
- where audit coverage could drift
- what happens when more workflows and roles are added

# Review Checklists

## AI-generated code review checklist

- is the module boundary respected?
- are validations explicit?
- are permissions enforced on the server?
- are transitions and side effects audited?
- are names and abstractions understandable to a human maintainer?
- are tests focused on risky behavior instead of only happy paths?

## Human reviewer checklist

- what behavior could regress?
- what assumptions are hidden?
- does the schema support the workflow cleanly?
- is there accidental coupling between UI and backend logic?

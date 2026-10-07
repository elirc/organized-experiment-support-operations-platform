# AI Workflows

This folder explains how to use AI productively while building and reviewing this project.

## Goals

- use AI to accelerate scaffolding and repetition
- keep humans responsible for architecture and correctness
- teach prompt quality through realistic examples

## What these docs can and cannot tell you

The files in this folder describe how AI was meant to be used during the build. The repository contains one import commit and no prompts, transcripts or agent logs, so **none of the process claims here can be verified**: not which agent mode was used, which prompts were written, or which code was generated versus hand-written.

This revision therefore did not add process history. Where a file was expanded, the additions are things that can be checked against the code today:

| File | What was added |
| --- | --- |
| `review-checklists.md` | Both checklists applied to real files, with results |
| `where-manual-coding-matters-most.md` | Each "needed close supervision" item checked against the code |
| `decision-journal.md` | Each journal entry checked against the code |
| `prompt-patterns.md` | The "strong prompt"'s requirements compared with what exists; a prompt for one real fix, built from verified invariants |
| `context-engineering.md` | Context bundles derived from the actual import graph |
| `one-agent-vs-subagents.md` | Which proposed workstreams really have disjoint files |
| `reusable-skills.md` | Short; the honest answer is that no skill exists, plus the checks such a skill would need |

These files were capped deliberately. Expanding them further would mean inventing a build history.

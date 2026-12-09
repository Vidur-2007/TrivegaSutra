# Agent prompt changelog

Every revision of a prompt in this folder bumps its `version` header and adds an entry here: the date, the prompt and version, the edge case or real failure that caused it, what changed, and the result before and after. Only real failures observed in runs or tests are recorded.

Format:

```
## YYYY-MM-DD · <prompt> v<n> → v<n+1>
Edge case / failure: …
Change: …
Before: …
After: …
```

## 2026-12-09 · baseline
All seven prompts created at version 1: guard, mastermind, workhorse-schedule, workhorse-budget, workhorse-checklist, workhorse-risks, devils-advocate.

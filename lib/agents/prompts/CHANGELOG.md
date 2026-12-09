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
All seven prompts created at version 1: guard, mastermind, workhorse-schedule, workhorse-budget, workhorse-checklist, workhorse-risks, devils-advocate. `translator` v1 added the same day.

## 2026-12-09 · devils-advocate v1 → v2
Edge case / failure: first live hero run (college fest, 500 guests, ₹2,00,000). In round 2 the reviewer raised two new **major** objections, "risk r5 food safety lacks mitigation task" and "risk r1 rain has no mitigation task", although both risks had mitigations in the risks list. It also re-raised "No crowd control plan" as a **blocker** after the Workhorse had updated r2's mitigation. Each round added new majors, so the loop never converged; health went 20 → 35, and the run hit the runner's 240 s limit during round 3.
Change: a mitigation in the risks list counts as handled unless it needs advance booking, payment or permission; explicit severity definitions with "when unsure, choose the lower severity"; from round 2 on, check earlier objections first and raise new ones only for blockers or for majors the latest revision introduced; added the real Open-Meteo `weather` input with "never guess a forecast".
Before: not approved after 3 rounds, health 20 → 35, > 240 s.
After: approved in round 2, health 67 → 97, 40 s. Three real objections fixed (budget line out of range, missing seminar-hall task, tight vendor window), one minor buffer note kept.

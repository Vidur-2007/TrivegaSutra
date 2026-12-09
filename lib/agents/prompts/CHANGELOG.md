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

## 2026-12-09 · replan v1, parser v1 (new)
`replan` (Mastermind explains a replan and, for `custom` changes, picks the steps; the affected-steps map in code decides every other kind) and `parser` (free text in English, Hindi or Telugu → form fields; empty values mean "not said") added at version 1.
Live check of `parser` v1 (gemini-3.5-flash-lite): English workshop text, Hindi wedding text ("अगले शनिवार", "5 लाख") and Telugu birthday text ("50 వేలు") all filled every required field correctly, with "next Saturday" resolved to 2026-12-12; 1.0–3.5 s.

## 2026-12-09 · edge cases E1–E9 (no prompt change)
Edge cases: all of E1–E9 ran through `try.ts --case` (E7 through the parser). All passed their expectations without a prompt change. One failure pattern was in code, not in a prompt: in E4b (20,000 guests) and E8 (Groq key empty) the reviewer's objection "sound vendor and caterer due on the event day" stayed open for three rounds, and health fell in round 3 (90 → 75, 90 → 80). The cause: the engine's due dates treat an event-day task as 0 days long, so its prerequisites were due on the event day. Fixed in `nodes/workhorse.ts` (`dueDates`): event-day tasks occupy the event day, so prep work is due the day before at the latest.
Before (E4b): 65 → 90 → 75, the vendor-on-event-day objection open in every round.
After (E4b): 65 → 90 → 90; no task is due on the event day; what remains is the reviewer's judgment that police intimation two days ahead is late for 20,000 people, a real caveat.
Note: these runs used fallbacks, because the free-tier daily quota of gemini-3.5-flash (20 requests per model per day) was used up during the morning; the Mastermind and reviewer ran on Groq gpt-oss-120b or gemini-3.5-flash-lite.

## 2026-12-09 · workhorse-budget v1 → v2, workhorse-checklist v1 → v2
Failure found in the prompt review (phase 3a): both steps receive `brief` (the Mastermind's summary, constraints and assumptions) in their input JSON, but neither prompt listed it, so the model was given a field it was told nothing about. The checklist prompt also did not say how due dates follow from event-day tasks, which made the reviewer's "vendor due on the event day" objections hard to act on (see the E1–E9 entry).
Change: `brief` added to Inputs in both prompts; the checklist rule on due dates now says each task is due as late as its dependents allow, prerequisites of an event-day task are due the day before at the latest, and bookings, permissions and purchases should be dependencies of the event-day task that needs them.
Before: documented inputs did not match the payload sent by `nodes/workhorse.ts`.
After: Inputs match the payload field for field. Live hero run after the change: see STATUS.md "Phase 3a timings".

# lib/engine + app/api — STATUS (session B)

Updated 10:12 IST, end of phase 1. `npx vitest run lib/engine app/api` → 69 tests pass.

## Done (real)

| Module | What it does | Tests |
|---|---|---|
| `checks.ts` | all 24 checks of spec 02 §2.5, real values in evidence, never throws | clean draft passes all; each check fires on a crafted draft; evidence text; cycle path; skip without playbook |
| `health.ts` | 100 − 25/10/3 per open blocker/major/minor, floor 0 | arithmetic, fixed/waived ignored, round-1 draft = 40 |
| `quantities.ts` | spec 02 §2.1 formulas, rounded up, one rule note per quantity ("planning estimate") | 500-guest fest hand-computed, minimums, multi-day |
| `budget.ts` | LP (javascript-lp-solver, ships its own types) with bounds from proposal + playbook, contingency max(5 %, playbook, proposal) rounded up to ₹100, exact ₹100 rounding, infeasible → shortfall + 3 options | sum exact, bounds, budget checks pass, priority, contingency absorbs, infeasible options |
| `schedule.ts` | per-space placement, fixed items stay, shrink-before-fixed, setup/teardown, buffers, meal/break every N h, overflow pack + shrink | overlap removed, setup/teardown, fixed, meals, overflow, multi-day |
| `checklist.ts` | graphology graph, backward pass, critical path, cycles (Tarjan), clamp to today | DAG dates, critical path, cycles, clamp, fractional days |
| `diff.ts` | by id: added/removed/changed for schedule, budget lines, contingency, checklist, risks, quantities, input; objection link | identical, all sections, objection link |
| `graph.ts`, `util.ts` | task graph + cycles; time, ₹ (lakh grouping), IST today, label matching | via the above |
| `app/api/health` | providers configured/missing, live/replay mode, version | — |
| `app/api/plan` | NDJSON (seq/ts), dev contract validation, 10 s `system` heartbeat, abort, safe `run.failed`, replay mode, maxDuration 300, Node runtime | 400 validation, caps, NDJSON ends in run.completed, replay, safe failure, 429 |
| rate limit + caps | token bucket 6/min per IP (`x-forwarded-for`), 429 + Retry-After; caps from `LIMITS`; 16 KB body cap on /api/plan | yes |

Verified with `curl -N`: events arrive one by one, 200–500 ms apart (Step-0 agent stub), 60 lines ending in `run.completed`, no contract warnings in the server log.

## Still stubbed
- `export.ts` (`toCsv`, `toIcs`): Step-0 version (English headers, no ICS folding, no event VEVENT). Phase 2 item.
- Routes `/api/replan`, `/api/parse`, `/api/translate` and `lib/tools/weather.ts`: phase 2.

## Notes for session C (calling the engine)
- `runChecks`: one objection per failed check (`obj-r{version}-{checkId}`); several offending items are listed in `evidence` (up to 3) and all in `affectedIds`. Checks that need a playbook (`budget.range`, `budget.food_realistic`, `quantities.match`) only run when `draft.playbook` is set. Set `draft.today` in tests.
- `schedule.buffer` does not apply to setup → first item or last item → teardown.
- Category matching (budget ↔ playbook, coverage) is loose: exact name, containment, or a shared word of 4+ letters. Use playbook category names where possible.
- Accessibility checks look for words in task title/category/rationale: ramp / wheelchair / step-free; interpreter / sign language / captions; large print / braille / audio programme; quiet / sensory room.
- `allocateBudget`: the objective deviates from the spec's literal Σ priority × amount ÷ typical, which on its own fills small categories to their max first and leaves catering at its minimum. Order of weight: (1) a priority-weighted common share of each line's gap to typical, (2) the spec's term up to typical, (3) above typical by priority. Money the bounds cannot absorb stays in contingency.
- `computeDueDates`: a date that would be in the past becomes today and `CLAMP_NOTE` is appended to the task rationale (see contract request).
- Thrown errors in agents: give them `code` (`[a-z_.]`) and `safeMessage` to pass a user-facing message through `run.failed`; anything else becomes a generic message.

## Blocked
- Nothing in my paths.
- **Typecheck currently fails in session A's folder**: `components/plan/room/AgentGraph.tsx(117)`: `colorMode` is not a prop of `ReactFlow` in the installed @xyflow/react. Not touched.

## Contract requests
1. `Task.dueClamped?: boolean` (optional, additive) so the UI can flag a clamped due date without parsing the rationale.

## Dependency requests
- None.

## Environment
- `.env.local` has no keys on this machine, so `/api/health` reports `mode: "replay"` and `/api/plan` streams `replayRun`. Live mode turns on once a key is set (or force replay with `ENGINE_MODE=replay`).

## Known bugs
- None known.

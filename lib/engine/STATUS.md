# lib/engine + app/api — STATUS (session B)

Updated 10:50 IST, phase 3a (feature freeze). Session B is **done**. Algorithms: [README.md](README.md).

## Definition of done (master §12 + spec 02 §5)

- [x] `npm run typecheck` passes; `npm run test` passes (22 files, 206 tests at 10:47, all sessions)
- [x] Every P0 item B owns works against the other parts' real code: live `/api/plan` runs C's LangGraph graph end to end (college fest 56 s, workshop 38 s, birthday 50 s; all < 90 s locally)
- [x] All 24 checks of spec 02 §2.5 implemented, each with a passing and a failing test (`checks.test.ts`)
- [x] Replay mode works with no keys (`ENGINE_MODE=replay`, keys blanked): health `replay`, pages 200, `/api/plan` streams the recording tagged `mode: "replay"`, the Agent Room shows "Replay of a recorded run" (`replay.test.ts` + a `next start` check on :3100)
- [x] STATUS.md current
- [x] `git log --name-only` for B's commits shows only `app/api/**`, `lib/engine/**`, `lib/tools/**`
- [x] `scripts/check-branches.sh`, `scripts/check-size.sh`, `scripts/check-secrets.sh` pass
- [ ] Hero input within 90 s **on Vercel**: not measured by B (needs the participant's deploy)

## Phase 3a checks (10:37–10:50)

Five requests back to back against the dev server (live keys, one IP):

| Request | Result | Time | Plan |
|---|---|---|---|
| college fest sample | run.completed | 56 s | approved_with_caveats, health 90 |
| workshop sample | run.completed | 38 s | approved, health 97 |
| birthday sample | run.completed | 50 s | approved_with_caveats, health 90 |
| E1: 500 guests, ₹20,000 | run.completed | 49 s | **infeasible**, options "Reduce guests to 90 to fit ₹20,000", "Raise the budget to ₹1,11,000 for 500 guests" (no drop option: dropping every non-essential line still cannot cover the shortfall) |
| replan, guests → 700 | run.completed | 21 s | **still the fixture** (guests 500): `runReplan` in lib/agents is the stub — for session C |

Scanned all five responses and every new server log line for `AIza…`, `gsk_…`, `sk-…`, `api key`, `Bearer`, `Unauthorized`, `PERMISSION_DENIED`, `invalid_api_key`: **none**. The only provider text in the log is C's one-line fallback notice, e.g. `[llm] Checklist: groq → gemini (failed: RateLimitQuotaExhaustedError 429 rate_limit_exceeded)` (21 lines over the 4 runs: the Groq free-tier quota was exhausted, so the runs fell back to Gemini).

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
| `export.ts` | `toCsv`: UTF-8 BOM, CRLF, headers + priority/status in EN/HI/TE, translated task text from `plan.translations`, sorted by due date, formula-injection guard. `toIcs`: RFC 5545, CRLF, 75-octet folding that never splits a UTF-8 character, escaped text, event VEVENT in UTC (IST − 5:30), one all-day VEVENT per dated task, UID from plan + task id | BOM, escaping, formulas, localized, CRLF, folding, unfold round-trip, UTC times, multibyte folding |
| `app/api/replan` | NDJSON stream like /api/plan; `runReplan(req)`; replay mode → `replayRun`; shares the plan bucket (6/min); 512 KB body cap | validation, stream, replay |
| `app/api/parse` | `parseRequest(text, language)`; free text ≤ 1 000 chars; result validated against `ParseResultSchema` but returned as the parser gave it (no zod defaults, so the form only highlights fields really parsed); safe errors (`AgentRunError` → 422 with its code, anything else → 502) | yes |
| `app/api/translate` | English or a language the plan already has → answered from the plan (`mode: "cached"`); replay mode → no model call; else `translatePlan`, merged with existing translations. Response `{ translations, mode }` | yes |
| `lib/tools/weather.ts` | `getWeatherRisk(city, date, { venueType?, today?, signal? })` → `{ available: true, place, summary, precipitationProbabilityMax, temperatureMax/Min, risk? }` or `{ available: false, note }`; never throws; 16-day forecast range checked before any call; 30-min cache per city + date; Risk when rain ≥ 40 % or max ≥ 38 °C and venue not indoor | mocked fetch: risk, fair/indoor, cache, range, unknown city, service down |
| `lib/tools/http.ts` | `fetchJson`: 8 s timeout per attempt, 1 retry on network/429/5xx with backoff, 1 MB body cap | 404 no retry, size cap |
| rate limit + caps | token bucket per IP (`x-forwarded-for`): plan + replan share 6/min, parse + translate 20/min; 429 + Retry-After; caps from `LIMITS`; body caps 16 KB (plan), 8 KB (parse), 512 KB (replan, translate) | yes |
| performance | `runChecks` + `healthScore` on 40 items / 60 tasks with failures: **~4.5 ms** worst of 5 (budget 50 ms) | `perf.test.ts` |

Verified with `curl -N`: events arrive one by one, 200–500 ms apart (Step-0 agent stub), 60 lines ending in `run.completed`, no contract warnings in the server log.

## Still stubbed
- Nothing in lib/engine, lib/tools or app/api.

## Fixed after reports
- 10:16 `placeSchedule` (reported by session C): when a space overflowed the window it packed every item from the opening (DJ night 17:30 → 10:10). It now pulls only the tail earlier, as little as needed; packing is the last resort. Regression tests added.

## Route log (item 6, dev server on :3000)
- 10:28: every /api/* response so far is 200, except one deliberate 400 from my own validation test and one client abort. No contract warnings. A live-mode /api/plan run streams 60 events to `run.completed` in 21 s — still C's fixture replay (`modelsUsed: fixture:*`) because `lib/agents/index.ts` has not switched to the real graph yet.

## Extra task (11:30–11:55): instant what-if simulator — done
- `lib/engine/simulate.ts` (exported from `@/lib/engine`, tests in `simulate.test.ts`):
  - `simulate(input, playbook)` → `{ quantities, budget, feasible, shortfall, perGuest, minimumBudget }`. The budget is `allocateBudget` run with the playbook's categories and default priorities (3 when a category has none). `minimumBudget` is the smallest multiple of ₹100 that covers Σ playbook per-guest minimums × guests plus contingency.
  - `budgetCurve(input, playbook, guestSteps)` → sorted, de-duplicated `{ guests, minimumBudget, typicalBudget }[]`.
  - `suggestSavings(budget, input, playbook)` → up to 5 `{ id, category, amount, reason }`, largest first. It suggests a line above the playbook typical (saving down to typical) and a contingency above max(8 %, playbook share). Uses playbook numbers only (planning estimates).
- `POST /api/check` with body `{ plan, input }` (a full `Plan` or a `PlanDraft`) → `{ checks, objections, healthScore }`. Uses the playbook for the event type when the plan has none. Same error envelope as the other routes; 512 KB cap; shares the 20 per minute light rate limit. Tests in `app/api/check/route.test.ts`.
- `/simulator` (`app/(site)/simulator/page.tsx` and `components/simulator/`): the server loads the playbooks, then the browser computes everything with `lib/engine` (no model calls). It has its own en/hi/te strings in `components/simulator/strings.ts`, an aria-live summary sentence, a table behind each chart, status shown with an icon and text, and reduced motion is respected. Checked at 375 px.
- Tests: 14 files, 134 tests pass across `lib/engine`, `lib/tools` and `app/api`.

### Session A: two things to do
1. Add a nav link to `/simulator` in the site header (label "What-if" / "क्या होगा अगर" / "ఒకవేళ").
2. Read the `/plan` query parameters into the event form: `type` (EventType), `guests`, `budget` (whole ₹), `hours` (event length from a 09:00 start, so endTime = 09:00 + hours) and `venue` (indoor/outdoor/mixed). The simulator's "Plan this with the three agents" button links to `/plan?type=…&guests=…&budget=…&hours=…&venue=…`.

## Notes for session A (UI)
- Import exports from `@/lib/engine/export` (not `@/lib/engine`) in client components, so the LP solver and graphology stay out of the browser bundle.
- `/api/translate` returns `{ translations, mode }` where `translations` is the full per-language map; read `translations[lang][key]`.
- `/api/parse` errors: 422 `{ error: { code: "guard.*", message } }` = the text was refused (show the message); 502 = try again or use the form.

## Notes for session C (calling the engine)
- `runChecks`: one objection per failed check (`obj-r{version}-{checkId}`); several offending items are listed in `evidence` (up to 3) and all in `affectedIds`. Checks that need a playbook (`budget.range`, `budget.food_realistic`, `quantities.match`) only run when `draft.playbook` is set. Set `draft.today` in tests.
- `schedule.buffer` does not apply to setup → first item or last item → teardown.
- Category matching (budget ↔ playbook, coverage) is loose: exact name, containment, or a shared word of 4+ letters. Use playbook category names where possible.
- Accessibility checks look for words in task title/category/rationale: ramp / wheelchair / step-free; interpreter / sign language / captions; large print / braille / audio programme; quiet / sensory room.
- `allocateBudget`: the objective deviates from the spec's literal Σ priority × amount ÷ typical, which on its own fills small categories to their max first and leaves catering at its minimum. Order of weight: (1) a priority-weighted common share of each line's gap to typical, (2) the spec's term up to typical, (3) above typical by priority. Money the bounds cannot absorb stays in contingency.
- `getWeatherRisk(city, date, { venueType })` from `@/lib/tools`: pass `venueType` so indoor events get a summary but no Risk. Use `risk` as is (source `weather`) and `summary` for the Devil's Advocate message; when `available: false`, `note` says why.
- `computeDueDates`: a date that would be in the past becomes today and `CLAMP_NOTE` is appended to the task rationale (see contract request).
- Thrown errors in agents: give them `code` (`[a-z_.]`) and `safeMessage` to pass a user-facing message through `run.failed`; anything else becomes a generic message.

## Blocked
- Nothing. (Around 10:00 the typecheck briefly failed in session A's `components/plan/room/AgentGraph.tsx`; it was green again by 10:12.)

## Contract requests
1. `Task.dueClamped?: boolean` (optional, additive) so the UI can flag a clamped due date without parsing the rationale.

## Dependency requests
- None.

## Environment
- Keys are now configured (`/api/health` → `mode: "live"`). `ENGINE_MODE=replay` forces the recorded run.

## Known bugs
- None known.

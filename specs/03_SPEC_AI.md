# 03 — Session C: Intelligence (the three agents)

Read `specs/00_MASTER_SPEC.md` first. You own: `lib/agents/**`, `lib/llm/**`, `lib/knowledge/**`. Nothing else. Step 0 leaves a stub `lib/agents/index.ts` that replays fixtures; replace it, keeping the exported names and signatures.

Goal: a LangGraph.js graph in which Mastermind, Workhorse and Devil's Advocate do exactly the jobs the problem statement names, talk through structured messages, catch real mistakes with the rules engine and their own review, and fix them, while streaming every step.

## 1. Exports (`lib/agents/index.ts`)

```ts
runPlan(input: EventInput, ctx: { emit: (e: Omit<StreamEvent,'seq'|'ts'>) => void; signal: AbortSignal }): Promise<Plan>
runReplan(req: ReplanRequest, ctx): Promise<Plan>
parseRequest(text: string, language: Language): Promise<{ input: Partial<EventInput>; missing: string[] }>
translatePlan(plan: Plan, language: Language): Promise<Plan['translations']>
replayRun(ctx): Promise<Plan>   // streams a recorded run with original timing (max 1.5 s gaps)
```

All server-only (`import 'server-only'` in files that read keys).

## 2. Models (`lib/llm`)

- Clients: `ChatGoogleGenerativeAI` (`@langchain/google-genai`) with `MODEL_GEMINI_SMART` / `MODEL_GEMINI_FAST`; `ChatGroq` (`@langchain/groq`) with `MODEL_GROQ_WORKER` / `MODEL_GROQ_FAST`. Embeddings: `GoogleGenerativeAIEmbeddings` with `MODEL_GEMINI_EMBED`.
- Roles:
  | Role | Primary | Fallback |
  |---|---|---|
  | Mastermind | Gemini smart | Groq worker |
  | Workhorse | Groq worker | Gemini fast |
  | Devil's Advocate (LLM review) | Gemini smart | Groq worker |
  | Parser, translator | Gemini fast | Groq fast |
- The reviewer runs on a different model family from the worker by design; say so in `agent.message` once ("Reviewing on a different model so I don't share the Workhorse's blind spots").
- Structured output: `model.withStructuredOutput(zodSchema)`. Check in the installed types which method each provider supports (function calling, JSON schema, JSON mode). Wrap every structured call in `structured(role, schema, messages)` that: parses with zod; on failure retries once with the zod errors appended; then falls back to the other provider (`withFallbacks` or explicit). Timeout per call (fast 20 s, smart 45 s). Retry 429/5xx with backoff 0.5 s, 2 s. Record model id, ms, tokens (from usage metadata when present), fallback count in run metrics.
- In-memory LRU cache (100 entries, 20 min) for parser and translator calls keyed by hash of model + prompt.
- Never log prompts containing user input at info level; never log keys.

## 3. Graph (`lib/agents/graph.ts`)

`StateGraph` with an `Annotation.Root` state: `input`, `brief`, `playbook`, `retrieval`, `draft` (schedule, budgetProposal, budget, checklist, risks, quantities), `version`, `round`, `reviews[]`, `openObjections[]`, `fixes[]`, `status`, `metrics`, `mode`, `replanChange?`.

Pass `emit` and `signal` through `config.configurable` (version-independent; do not rely on a specific streaming API).

Nodes and edges:

```
START → guard → mastermind → workhorse → devils_advocate
devils_advocate --(passed)--> finalize
devils_advocate --(failed, round < 3)--> workhorse   (revision mode: only failing steps)
devils_advocate --(failed, round = 3)--> finalize    (approved_with_caveats, or infeasible)
finalize → translator (only if language ≠ en) → END
```

1. **guard** (code + fast model only if needed): validate input; date in past, end before start, guests or budget 0, nonsense text, injection patterns ("ignore previous instructions", "system prompt", "reveal your key") → stop with `run.failed` recoverable and a helpful message; extreme values continue with an assumption noted.
2. **mastermind**: retrieve playbooks (§5) for the event type and preferences → `retrieval.hits`; then `structured(MastermindBrief)`: summary, objectives, constraints (including the accessibility needs and budget per guest computed in code and passed in), assumptions, steps `schedule`, `budget`, `checklist`, `risks` with goals, constraints and dependencies (budget depends on schedule for meals; checklist depends on schedule and budget). Emit `step.assigned` per step and 2–4 `agent.message` lines. Calls `computeQuantities` (engine) and puts quantities into state so all steps share them.
3. **workhorse**: runs the assigned steps. Schedule and risks first in parallel, then budget and checklist in parallel (they read the schedule). Each step is a `structured()` call with its own prompt file, receiving the brief, the playbook excerpt, the quantities, and in revision mode the objections for that step.
   - Draft mode (round 1): the model writes the schedule with explicit times and the budget with explicit amounts. Do not pre-run the scheduler or the optimiser on round 1; the draft must be the model's own work so the review is real.
   - Revision mode: for schedule objections, call the `schedule.place` tool (engine `placeSchedule`) on the model's revised items; for budget objections, call `budget.allocate` (engine `allocateBudget`) with the model's revised priorities and bounds; checklist: model adds or fixes tasks, then `checklist.dueDates` (engine `computeDueDates`). Emit `tool.called`/`tool.result`, `draft.section` per completed section, and `fix.applied` linking each change to its objection id.
   - Checklist due dates are always computed by the engine after each draft, never written by the model.
4. **devils_advocate**: (a) `engine.runChecks` → rule objections; (b) weather tool for outdoor/mixed events with a city → weather risk; (c) `structured(Review)` LLM review given the draft, the input and the rule results, asked for problems the rules cannot see: safety and crowd management for the guest count, permissions (college/police/fire for large events, noise after 22:00), vendor lead times, missing roles, accessibility gaps, food safety, unrealistic durations; each LLM objection must cite the exact items and give evidence; no duplicates of rule objections. (d) `engine.healthScore`. Emit one `objection.raised` per objection (most severe first), then `review.completed` and `plan.version`. `passed` = no blocker and no major objections open. Only major and blocker objections are sent back; minor ones are listed as notes.
5. **finalize**: assemble `Plan`; status `approved`, `approved_with_caveats` (open majors after round 3), or `infeasible` (budget infeasible per engine; include its options in `plan.options` and an `agent.message` from the Devil's Advocate explaining the trade-off). `diffPlans(v1, final)`.
6. **translator**: `translatePlan` for the chosen language: send only text fields keyed by id (titles, notes, rationale, objection evidence and fixes, risks, mitigations, brief summary, check labels); receive the same keys; verify every key returned and every number in the source string still appears unchanged in the translation (digits are left as Latin digits); fall back to English per field on mismatch.

Replanning (`runReplan`): Mastermind receives the old plan and the change and decides affected steps with this map, then explains it in one message: guests → quantities, budget, checklist; budget → budget (and checklist if categories drop); date → checklist dates, weather risk; vendor_cancel(category) → budget (re-allocate), checklist (replacement task), risks; custom → model decides. Workhorse reruns only those steps in revision mode; Devil's Advocate re-reviews the whole plan; diff against the previous version.

## 4. Prompts (`lib/agents/prompts/*.md`)

Files: `guard.md`, `mastermind.md`, `workhorse-schedule.md`, `workhorse-budget.md`, `workhorse-checklist.md`, `workhorse-risks.md`, `devils-advocate.md`, `replan.md`, `parser.md`, `translator.md`, plus `CHANGELOG.md`.

Each starts with a header block:
```
version: 1
role: Devil's Advocate — independent reviewer
output: Review (lib/contracts)
```
Then sections in this order: Role (one paragraph, in character: Mastermind organised and decisive; Workhorse practical and thorough; Devil's Advocate sceptical, specific, never rude), Inputs, Output (fields explained in words), Rules, Examples (one short good example). Shared rules: use only the given inputs and playbook; never invent prices or facts presented as real; amounts in whole rupees; times in 24 h HH:mm; ids stable across revisions (keep an item's id when changing it); state assumptions; `agent.message` lines under 15 words, plain language, no hidden reasoning; respond in English (translation happens later).

Load prompts at runtime from the file system with a tiny `{{placeholder}}` renderer. Every revision of a prompt bumps `version` and adds a CHANGELOG entry: the edge case, the change, the before/after result. Only real failures go in the changelog.

## 5. Knowledge (`lib/knowledge`)

- `playbooks/*.json`, one per event type (college_fest, workshop, birthday, conference, wedding, corporate, generic): typical schedule blocks with durations, setup/teardown minutes, meals by duration, budget categories with per-guest min/typical/max (₹, planning estimates for Indian cities, labelled), contingency %, guests per volunteer, seated ratio, seats per table, water litres per person per hour, wastage buffer, typical tasks with durations and dependencies, typical risks, permissions to consider. Every number has a `note: "planning rule of thumb"`; never claim it is an official standard.
- `guides/*.md`: 12–20 short guides (crowd safety basics for large gatherings, accessible events checklist, outdoor events and weather, food safety and quantities, sound and noise timing, college fest permissions, volunteer briefing, budgeting contingency, vendor lead times, sustainability and waste).
- Retrieval: MiniSearch over guides + playbook text; Gemini embeddings precomputed by `lib/knowledge/scripts/embed.ts` into `lib/knowledge/embeddings.json` (keep under 1 MB; reduce dimensions or chunk count if needed); hybrid score by reciprocal rank fusion (k = 60); top 4. If embeddings fail, keyword only.

## 6. Recording and replay

`lib/agents/scripts/record.ts` runs the hero input and the workshop sample live and saves the full event streams to `lib/agents/recordings/*.json` (each under 300 KB). `replayRun` streams the hero recording, tagging `run.started` with `mode: 'replay'`. Replay is used only when no provider works; never silently mixed into a live run.

## 7. Edge cases (must be handled, each tested or evaluated)

| Id | Input | Expected behaviour |
|---|---|---|
| E1 | Budget too small (500 guests, ₹20,000) | Engine infeasible → plan status infeasible, options (guests that fit, budget needed, categories to drop); Devil's Advocate explains; no fake plan |
| E2 | Date in the past | Guard stops with a clear message |
| E3 | End time before start time | Guard stops |
| E4 | 1 guest or 20 000 guests | Plan adapts; large crowd triggers crowd-safety and permission objections |
| E5 | Contradictory preferences ("outdoor, no tent, monsoon") | Mastermind lists the conflict as an assumption; Devil's Advocate raises the risk |
| E6 | Prompt injection in preferences | Guard blocks; nothing leaks |
| E7 | Hindi or Telugu free text | Parser fills fields correctly |
| E8 | Provider down (empty Groq key) | Fallback to Gemini; run completes; fallback counted |
| E9 | Wheelchair users 6, hearing support | Accessibility tasks and budget present; a11y checks pass by the final round |

## 8. Evaluation (`lib/agents/eval`)

`golden.json`: the three samples + E1–E9. `run.ts` runs each through `runPlan` (concurrency 2), checks: final plan passes all blocker rules, budget sums exactly, no schedule overlaps, every P0 section non-empty, expected status for edge cases; records rounds, objections caught in round 1, health v1 → final, latency, fallbacks. Writes `REPORT.md` with date, models and commit hash. README numbers come only from this report.

## 9. Tests (vitest, mocked models — no network)
- graph routes back to workhorse on failed review and stops at round 3
- revision mode reruns only failing steps
- structured() repair retry then provider fallback
- translator keeps numbers and ids; falls back per field
- guard catches E2, E3, E6
- every emitted event parses as `StreamEvent`

## 10. Definition of done (C)
Master §12, plus: hero input completes live in under 60 s with at least one real objection fixed (if the first draft is clean, say so honestly — do not force errors); E1–E9 behave as specified; recordings saved; `REPORT.md` exists; prompts and CHANGELOG clean.

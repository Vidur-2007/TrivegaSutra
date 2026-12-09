# lib/agents — STATUS (session C)

Owner: session C (`lib/agents/**`, `lib/llm/**`, `lib/knowledge/**`).

Event ownership (Step 0): agents emit `run.started` and everything up to the end of the run, and put
run metrics in `plan.metrics`. The route (B) emits `run.completed` / `run.failed` and assigns `seq`/`ts`.
A guard stop throws `AgentRunError` (`code`, `safeMessage`, `recoverable`), which B's `safeFailure()` forwards.

## Library APIs used (read from the installed type definitions, 9 Dec 2026)

Installed: `@langchain/langgraph` 1.7.7, `@langchain/core` 1.5.3, `@langchain/google-genai` 2.3.9, `@langchain/groq` 1.3.3, `zod` 4.6.

**LangGraph** (`node_modules/@langchain/langgraph/dist/graph/*.d.ts`)
- State: `Annotation.Root({ field: Annotation<T>, list: Annotation<T[]>({ reducer, default }) })`. A plain `Annotation<T>()` is a `LastValue` channel. The state type is `typeof State.State`, the update type is `typeof State.Update`.
- Graph: `new StateGraph(State).addNode(name, fn).addEdge(START, "guard").addConditionalEdges(source, (state) => key, pathMap?).compile()`.
- Node signature: `(state, config: LangGraphRunnableConfig) => Partial<State>`. `LangGraphRunnableConfig` extends core `RunnableConfig`, which has `configurable?: Record<string, any>`, `signal?: AbortSignal` and `recursionLimit?: number`.
- We pass `emit`, `signal` and the metrics collector through `config.configurable` and do not depend on any streaming API (spec 03 §3). The loop is bounded by `round`, and `recursionLimit` is set as a second guard.

**Gemini** (`@langchain/google-genai/dist/chat_models.d.ts` and `.js`)
- `new ChatGoogleGenerativeAI({ model, apiKey, temperature, maxOutputTokens, maxRetries, json?, thinkingConfig? })`.
- `withStructuredOutput(schema, { name?, method?: "jsonSchema" | "functionCalling", includeRaw? })`. The default (no method) sets `responseSchema` with `responseMimeType: application/json`. `jsonMode` throws. We use the default.
- Usage: `AIMessage.usage_metadata { input_tokens, output_tokens, total_tokens }`, mapped from `usageMetadata.promptTokenCount` etc.

**Groq** (`@langchain/groq/dist/chat_models.d.ts`, `utils/groq-schema.js`)
- `new ChatGroq({ model, apiKey, temperature, maxTokens, maxRetries, timeout })`.
- `withStructuredOutput(schema, { name?, method?: "functionCalling" | "jsonMode" | "jsonSchema", includeRaw? })`. The default is `jsonSchema` (strict) only for `openai/gpt-oss*` models, and `functionCalling` otherwise. Strict mode turns every optional field into required plus nullable, so **the LLM-facing schemas in `lib/agents/schemas.ts` have no optional fields** (empty string or empty array instead).
- Usage: the same `usage_metadata` on the raw `AIMessage`.

**Structured output pipeline** (`@langchain/core/dist/language_models/structured_output.js`)
- With `includeRaw: true` the runnable returns `{ raw: AIMessage, parsed }`. `parsed` is `null` when the provider parser fails, and no exception is thrown. `structured()` then extracts the JSON from `raw` (tool-call args or content) and validates it with zod itself, so it can send the zod issues back in the repair retry.

## Phase 3a (feature freeze) — 9 Dec, 11:40–12:00 IST

### Agent graph (copied from README.md)

```mermaid
flowchart TD
    IN["Event input<br/>type · date · budget · guests<br/>city · venue · accessibility"] --> G{"Guard<br/>(code + fast-model screen)"}
    G -- "past date, end before start,<br/>zero guests or budget, injection" --> STOP["Stop with a<br/>helpful message"]
    G -- "valid" --> M["Mastermind<br/>retrieve playbook · brief · 4 steps"]
    M -- "computeQuantities()" --> Q[("Quantities<br/>shared by all steps")]
    M --> WS["Workhorse · Schedule"]
    M --> WR["Workhorse · Risks"]
    WS --> WB["Workhorse · Budget"]
    WS --> WC["Workhorse · Checklist"]
    WB --> D
    WC --> D
    WR --> D
    D["Devil's Advocate<br/>1. 24 rule checks (code)<br/>2. Weather (Open-Meteo)<br/>3. LLM review (Gemini)<br/>4. Health score (code)"]
    D -- "blocker or major open,<br/>rounds 1-2" --> REV["Workhorse revision<br/>only failing steps<br/>schedule.place · budget.allocate · checklist.dueDates"]
    REV --> D
    D -- "passed" --> F["Finalize<br/>approved"]
    D -- "round 3, majors open" --> F2["Finalize<br/>approved with caveats"]
    D -- "budget infeasible" --> F3["Finalize<br/>infeasible + options"]
    F --> T["Translator<br/>(if Hindi or Telugu)"]
    F2 --> T
    F3 --> T
    T --> OUT["Plan"]
```

Replan enters the same loop: `START → replan (Mastermind: affected-steps map) → Workhorse (only those steps) → Devil's Advocate → … → finalize`, diff from the previous version.

### Hero timings (live, `try.ts --case S1`, 11:42 IST)
The Gemini smart model's free-tier quota (20 requests per day) was used up, so every call ran on the fallbacks.
- **Approved, health 45 → 90 → 100, 40.6 s total**: guard 0.1 s; Mastermind 3.8 s; Workhorse draft 11.4 s (schedule and risks, then budget and checklist, in parallel); review 1: 2.1 s; revision 1 (3 steps): 9.1 s; review 2: 2.0 s; revision 2 (checklist): 5.7 s; review 3: 6.4 s. 14 LLM calls, 12 tool calls.
- Under 60 s without further changes. The time saved this phase came from the cooldown: a model whose quota is used up is tried last instead of first, which removes about 3 s of failed calls per agent call. The Groq output cap fell from 8,192 to 4,000 tokens because Groq counts input plus `max_tokens` against its 8,000 tokens per minute, so every Groq request was refused as too large (413).
- Re-recorded hero (`recordings/hero.json`, 11:55): approved with caveats, 80 → 90 → 90, 33.3 s, 88 events, 89 KB.

### One provider missing
- `GROQ_API_KEY` empty: **completes through the fallback**. "Groq is not configured; using Gemini." Approved with caveats, 55 → 90 → 90, 36.7 s, 12 fallbacks, all on gemini-3.5-flash-lite.
- `GEMINI_API_KEY` empty: **fails cleanly**. `run.failed` gets `llm_failed` with the safe message "The AI models did not return a usable answer. Please try again in a moment." The cause: Groq's free-tier **daily** limit for gpt-oss-120b (200,000 tokens) was used up by today's runs ("tokens per day (TPD): Limit 200000, Used 198858"). With Groq tokens available, a Groq-only run uses the same code path as the Groq-primary Workhorse calls that succeeded all morning.

### Prompt review
All 10 prompts read: header (`version`, `role`, `output`), Role, Inputs, Output, Rules, Example. Inputs checked against the JSON each node sends. `workhorse-budget` and `workhorse-checklist` did not list `brief`, which they receive; both are now v2, and the checklist prompt now says how event-day tasks set due dates (CHANGELOG). The other prompts matched their payloads field for field.

### Eval (final)
`lib/agents/eval/REPORT.md`: the main table is the last full run with model quota (11:30, commit `700dbc8`): **12/14, and 14/14 with the labelled E8/E9 rerun**; median plan latency 35.2 s. Two phase 3a re-runs (11:47, 8/14; 11:52, 5/14) are listed below it with their commits. Both were stopped by **daily** free-tier quotas, not by plan quality: gemini-3.5-flash 20/20 requests, gemini-3.5-flash-lite 500/500 requests, Groq gpt-oss-120b about 199k/200k tokens. The quotas reset at about 13:30 IST.

**Participant: until about 13:30 IST no live AI run can succeed with these keys, and the live app is affected too if Vercel uses the same keys.** For the judges, either set Replay mode (`ENGINE_MODE=replay`, which streams `recordings/hero.json`), add a key with quota or billing, or wait for the reset. Failed live runs end cleanly with `llm_failed` and a safe message.

### Definition of done (master §12 + spec 03 §10)
- [x] `npx tsc --noEmit -p .` passes; the 76 tests in lib/agents, lib/llm and lib/knowledge pass. Full suite: 264/265 at 11:55; the one failure was A's `plan.test.tsx` arrow-key test timing out at 21 s while the eval ran in parallel, and it passes alone (8/8).
- [x] P0 items work against the other parts' real code: B's route calls `runPlan`, `runReplan`, `replayRun`, `parseRequest` and `translatePlan` (B's route tests pass); A's UI renders the live events.
- [x] STATUS.md current (this file).
- [x] `git log --name-only` for session C commits shows only `lib/agents/**`, `lib/llm/**`, `lib/knowledge/**` (checked at 11:50).
- [x] `scripts/check-branches.sh`, `check-size.sh` (.git 3.4 MB) and `check-secrets.sh` pass.
- [x] Hero input completes live in under 60 s with real objections fixed (45 → 90 → 100 in 40.6 s; fixes linked by `fix.applied`).
- [x] E1–E9 behave as specified: each passed through `try.ts --case` (phase 2) and in the 11:30 eval with the labelled rerun; the phase 3a re-runs were stopped by quota (see above).
- [x] Recordings saved: hero and workshop, each under 300 KB; `replayRun` streams the hero recording.
- [x] `lib/agents/eval/REPORT.md` exists, with date, models and commit hash.
- [x] Prompts and CHANGELOG clean: 10 prompts with headers; every CHANGELOG entry names the failure and its before/after.

## Done (phase 1)
- **lib/llm**: clients from env (`MODEL_*`, never hardcoded); role → primary/fallback table (spec 03 §2); `structured()` with zod validation plus semantic checks, one repair retry carrying the zod issues, provider fallback, 429/5xx backoff (0.5 s, 2 s), timeouts (fast 20 s, smart 45 s), metrics (model, ms, tokens, fallbacks, cache hits), LRU cache (100 entries, 20 min) for parser and translator. Errors carry only a safe message.
- **lib/knowledge**: playbooks `college_fest`, `workshop`, `birthday`, `generic` (every number labelled a planning rule of thumb; the hero numbers match the fixture: 1,100 portions, 1,375 L water, 309 chairs, 20 volunteers); 6 guides; MiniSearch retrieval (top 4). Types without a playbook use `generic`.
- **lib/agents/prompts**: `guard`, `mastermind`, `workhorse-schedule`, `workhorse-budget`, `workhorse-checklist`, `workhorse-risks`, `devils-advocate`, `translator` (each v1, with header, Role, Inputs, Output, Rules, Example) and `CHANGELOG.md`. They are loaded at runtime from disk, falling back to `bundle.generated.ts` on serverless. After editing a prompt run `npx tsx lib/agents/scripts/bundle-text.ts`; a test fails when the bundle is stale.
- **lib/agents/graph.ts**: guard → mastermind → workhorse → devils_advocate → (send back ≤ 3 rounds) → finalize → translator (if not en) → END.
  - guard: code checks for E2 (date in the past), E3 (end before start), budget 0, E6 (injection patterns in EN/HI/TE); the fast model is asked only about odd free text; extreme values continue with notes.
  - mastermind: playbook and guide retrieval → `retrieval.hits`; `computeQuantities` (engine) → `draft.section quantities`; brief with code-computed constraints (budget per guest, every accessibility need); 4 steps with fixed ids and dependencies.
  - workhorse: draft mode runs schedule and risks in parallel, then budget and checklist in parallel; the model writes the times and amounts, and code sums the budget total. Revision mode reruns only the failing steps, then `schedule.place`, `budget.allocate` (LP) and `checklist.dueDates` (engine); `fix.applied` links each change to its objection id.
  - devils_advocate: `engine.runChecks` plus a cross-model LLM review (Gemini when the worker is Groq); LLM objections cite real ids, and rule duplicates are dropped; objection ids stay stable across rounds; `healthScore` comes from the engine.
  - finalize: status approved / approved_with_caveats / infeasible (engine options mapped to replan changes); diff v1 → final, merged with the fix links; `plan.metrics`.
  - translator: only text fields go to the model, keyed by path; a translation is accepted only when every number in the source appears unchanged, otherwise that field stays English.
- **lib/agents/scripts/try.ts**: colour runner (`npx tsx --conditions=react-server lib/agents/scripts/try.ts --sample college_fest --lang te`).
- **Tests (mocked models, no network)**: loop back and stop at round 3; a fix in round 2 linked to its objection with health 75 → 100; only failing steps rerun; E1 infeasible with the real engine; guard E2, E3, E6; translator keeps numbers with per-field fallback; structured() repair, then fallback, then a safe error; every emitted event parses as `StreamEvent`. 40 tests in lib/agents, lib/llm and lib/knowledge.

## Done (phase 2)
1. **Revision mode** wired to the engine tools (`schedule.place`, `budget.allocate`, `checklist.dueDates`); `fix.applied` links each change to its objection (model-edited ids preferred, one added item per objection); finalize merges the engine diff with the fix links.
2. **Devil's Advocate v2**: evidence quotes exact ids, times and amounts; rule duplicates dropped; topics permissions, crowd safety, accessibility, food safety; real weather via `getWeatherRisk` for outdoor or mixed venues with a city (added to the risks with source `weather`); severity calibration and converging later rounds (CHANGELOG).
3. **runReplan** (`graph.ts runReplanGraph`, `nodes/replan.ts`, prompt `replan` v1): the affected-steps map (guests → quantities, budget, checklist; budget → budget, plus checklist if categories drop; date → checklist dates by the engine only, weather re-checked by the reviewer; vendor_cancel → budget, checklist, risks with the cancelled category's ids; custom → the model decides). The Mastermind explains in one message; only those steps rerun; the Devil's Advocate re-reviews the whole plan; the diff runs from the previous version; the plan keeps its id and the version goes up. Changes are validated (guard codes, `replan.invalid_change`).
4. **parseRequest** (`parse.ts`, prompt `parser` v1): English, Hindi, Telugu; every field validated on its own; a code reader for ₹ amounts (lakh, crore, thousand, Devanagari and Telugu digits) and guest counts fills gaps and corrects lakh slips; code-only without a provider; injection stops with `guard.injection`. **translatePlan** tests: every field by id, other languages kept, English kept where numbers change.
5. **Knowledge**: playbooks for all six types plus generic (conference, wedding, corporate added); 12 guides; `lib/knowledge/scripts/embed.ts` → `embeddings.json` (47 docs, 256 dims, 90 KB, `gemini-embedding-2`); hybrid retrieval with RRF (k = 60), keyword-only when no vector is available; stale vectors are ignored by content hash.
6. **Edge cases E1–E9**: `lib/agents/eval/golden.json`, `try.ts --case <id>`; all pass. One code fix (event-day prerequisites due the day before at the latest). See CHANGELOG.
7. **Recordings**: `scripts/record.ts` → `lib/agents/recordings/{hero,workshop}.json`; `replayRun` streams the hero recording (mode `replay`, real gaps capped at 1.5 s); the fixture is the last resort.
8. **Eval**: `lib/agents/eval/run.ts` (`--concurrency`, default 2; use 1 on free-tier keys) → `lib/agents/eval/REPORT.md`.

Tests (mocked models, no network): 76 in lib/agents, lib/llm and lib/knowledge (replan map per kind, dates-only replan, vendor_cancel ids, custom steps, replan model failure, invalid changes; parser EN/HI/TE, lakh slips, code-only fallback; translatePlan; RRF and embeddings freshness; recordings valid and replayable; daily-quota cooldown; event-day due dates). Full repo suite: 26 files, 248 tests passing at 11:25.

Also: `lib/llm` routes now end with Gemini fast for the Mastermind and reviewer (third fallback), no backoff on a used-up daily quota, and a 10 min cooldown for an exhausted model (30 s after a rate limit).

## Live numbers
- Hero recording (11:2x IST, all on gemini-3.5-flash-lite because of the quota): approved with caveats, health 87 → 90 → 90, 49.3 s, 3 rounds, 81 events, 73 KB. The best live hero run today, on gemini-3.5-flash before the quota ran out, was **approved in 40.0 s, health 67 → 97**, 13 LLM calls, 2 rounds. Re-record after the quota resets (`npx tsx --conditions=react-server lib/agents/scripts/record.ts hero`) for a stronger replay.
- Workshop recording: **approved, health 45 → 90 → 100**, 51.0 s, 3 rounds, 83 events, 75 KB.
- Eval (`lib/agents/eval/REPORT.md`, 11:30 IST, concurrency 1, smart model out of quota): **12/14** in the full run, 14/14 counting the labelled E8/E9 rerun (per-minute 429s after 12 back-to-back runs). Median plan latency 35.2 s, slowest 48.6 s; 24 objections raised in round 1 across 7 plans; health rose after a revision in 6 of them.
- Typical latencies: Mastermind 5–6 s on gemini-3.5-flash (3–7 s on fallbacks); Workhorse draft phase about 7 s; review 3.5–6 s; hybrid retrieval 0.6–0.8 s (embedding the query); parser 1–3.5 s.

## Models and quotas (for the participant)
- Chosen ids (put them in Vercel and in docs/DECISIONS.md / .env.example): `MODEL_GEMINI_SMART=gemini-3.5-flash`, `MODEL_GEMINI_FAST=gemini-3.5-flash-lite`, `MODEL_GEMINI_EMBED=gemini-embedding-2`, `MODEL_GROQ_WORKER=openai/gpt-oss-120b`, `MODEL_GROQ_FAST=openai/gpt-oss-20b`. gemini-3.8-flash was rejected (51–82 s per call).
- **Free-tier limits hit today**: gemini-3.5-flash allows **20 requests per day per model** (it was used up by about 11:00 IST; it resets at midnight Pacific, about 13:30 IST). A plan uses 3–5 smart calls, so that is about 5 plans a day. Groq's free tier returns 429 (per-minute tokens) on parallel Workhorse calls and 413 for the Mastermind prompt. The run survives on gemini-3.5-flash-lite, but for the demo either enable billing on the Gemini key or set `MODEL_GEMINI_SMART=gemini-3.5-flash-lite`.
- `openai/gpt-oss-20b` (Groq fast) echoes the schema instead of answering (json_validate_failed); it is only a fallback.

## In progress / blocked
- Nothing blocked. `index.ts` serves the real graph for `runPlan`, `runReplan`, `parseRequest` and `translatePlan`; `replayRun` streams the hero recording.

## Notes for session A (UI) and session B (route)
- Replan events: `run.started` has `mode: "replan"`; the Mastermind emits one message saying what changes, `draft.section quantities` (when guests change) and `step.assigned` **only for the affected steps**; the Workhorse emits `draft.section` only for the rerun sections; the Devil's Advocate re-reviews everything. The returned plan **keeps its id**, `version` = previous + 1, and `diff.fromVersion` = the previous version. Replan change notes are not objections: no `fix.applied` for them. Bad changes throw `AgentRunError` (`replan.invalid_change`, `guard.date_past`, `guard.injection`, …).
- `parseRequest` may throw `AgentRunError("guard.injection")`; otherwise it never fails on a model error (code-only reading).
- Event semantics: `objection.raised` is emitted for every open objection each round. The **id stays the same** while the same problem persists, so update the card by id. `fix.applied.objectionId` names the card to turn green. `plan.version` is emitted after each review, and once more by `system` at finalize with `diff`.
- The guard and finalize speak as `agent: "system"`. A guard stop throws `AgentRunError` with `code` (e.g. `guard.date_past`, `guard.time_order`, `guard.injection`, `guard.budget_zero`), `safeMessage` and `recoverable: true`; B's `safeFailure()` already forwards these.
- Translation keys (`plan.translations[lang]`): `brief.summary`, `brief.objectives.<i>`, `brief.constraints.<i>`, `brief.assumptions.<i>`, `brief.steps.<stepId>.goal`, `schedule.<id>.{title,space,ownerRole,notes,rationale}`, `budget.lines.<id>.{category,rationale}`, `checklist.<id>.{title,category,ownerRole,rationale}`, `risks.<id>.{title,category,mitigation}`, `quantities.notes.<i>`, `reviews.<round>.summary`, `objections.<id>.{title,evidence,suggestedFix}`, `checks.<checkId>.label`, `options.<i>.label`, `diff.<i>.reason`.

## Contract requests
- none

## Dependency requests
- none

## Known bugs / issues for other sessions
- **Session B, `placeSchedule`**: when it inserts an automatic tea break into a space with a long gap, it packs the following items from the opening and ignores their intended start. Repro: main stage `09:00–09:30 Inauguration`, `17:30–19:00 DJ night`, `19:00–19:30 Prize distribution` in the 09:00–20:00 college-fest window gives `auto-break 09:40–10:00`, **DJ night 10:10–11:40**, **Prize distribution 11:50–12:20**. This matters for the hero demo, because revision mode calls this tool to fix schedule objections. Expected: items keep their intended start when it is free (as the file header says).
- **Session B, `computeDueDates`**: an event-day task counts as 0 days long, so its prerequisites (book the caterer, book the sound vendor, police intimation) get `due = event date`. Session C works around it in `nodes/workhorse.ts` (`dueDates`: event-day tasks passed as 1 day long), so the plan is right either way; a fix in the engine would let the `checklist.past_due` and coverage checks see the same rule. Also, due dates are the latest possible dates (backward pass), and the reviewer sometimes calls them late (for example police intimation two days before a 20,000-person event); an "earliest sensible" buffer for permission tasks would remove that caveat.

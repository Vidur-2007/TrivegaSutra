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

## In progress
- `index.ts` still serves the Step-0 fixture replay. It switches to `runPlanGraph` once a full **live** run completes (phase-1 rule).

## Blocked
- **Live run: `.env.local` does not exist yet** (no keys, no `MODEL_*` IDs; see docs/DECISIONS.md "Models: Pending"). Participant: create `.env.local` with `GEMINI_API_KEY`, `GROQ_API_KEY` and the five `MODEL_*` ids (run `node scripts/list-models.mjs` to list the models). Session C then runs try.ts live, records latencies here and switches index.ts.

## Notes for session A (UI) and session B (route)
- Event semantics: `objection.raised` is emitted for every open objection each round. The **id stays the same** while the same problem persists, so update the card by id. `fix.applied.objectionId` names the card to turn green. `plan.version` is emitted after each review, and once more by `system` at finalize with `diff`.
- The guard and finalize speak as `agent: "system"`. A guard stop throws `AgentRunError` with `code` (e.g. `guard.date_past`, `guard.time_order`, `guard.injection`, `guard.budget_zero`), `safeMessage` and `recoverable: true`; B's `safeFailure()` already forwards these.
- Translation keys (`plan.translations[lang]`): `brief.summary`, `brief.objectives.<i>`, `brief.constraints.<i>`, `brief.assumptions.<i>`, `brief.steps.<stepId>.goal`, `schedule.<id>.{title,space,ownerRole,notes,rationale}`, `budget.lines.<id>.{category,rationale}`, `checklist.<id>.{title,category,ownerRole,rationale}`, `risks.<id>.{title,category,mitigation}`, `quantities.notes.<i>`, `reviews.<round>.summary`, `objections.<id>.{title,evidence,suggestedFix}`, `checks.<checkId>.label`, `options.<i>.label`, `diff.<i>.reason`.

## Contract requests
- none

## Dependency requests
- none

## Known bugs / issues for other sessions
- **Session B, `placeSchedule`**: when it inserts an automatic tea break into a space with a long gap, it packs the following items from the opening and ignores their intended start. Repro: main stage `09:00–09:30 Inauguration`, `17:30–19:00 DJ night`, `19:00–19:30 Prize distribution` in the 09:00–20:00 college-fest window gives `auto-break 09:40–10:00`, **DJ night 10:10–11:40**, **Prize distribution 11:50–12:20**. This matters for the hero demo, because revision mode calls this tool to fix schedule objections. Expected: items keep their intended start when it is free (as the file header says).

# lib/agents: the planning agents

This folder is server-only. The routes call `runPlan`, `runReplan`, `replayRun`, `parseRequest` and `translatePlan` from `index.ts`. With no provider key set, the run functions replay a recording.

## Module map

| Path | What it does |
| --- | --- |
| `index.ts` | Public entry: plan, replan, replay, parse and translate. |
| `graph.ts` | The LangGraph `StateGraph`: guard → mastermind (or replan) → workhorse ⇄ devil's advocate → finalize → translator. |
| `state.ts` | Graph state annotation, `Draft`, `initialState`. |
| `context.ts` | Run context (emit, signal, metrics), plus the `say`, `started` and `runTool` event helpers. |
| `errors.ts` | `AgentRunError`: a typed error with a code and a user-facing message. |
| `schemas.ts` | Zod schemas for every model output. |
| `prompts.ts`, `prompts/` | Versioned prompt files and their loader and renderer. |
| `parse.ts` | Free text → partial `EventInput` (model extraction plus rule fallbacks). |
| `translate.ts` | Batched plan translation (Hindi, Telugu). |
| `replay.ts`, `recordings/` | Replay of recorded runs (`ENGINE_MODE=replay`) and of the contract fixture. |
| `util.ts` | Small shared helpers (time, money, ids, `omit`). |
| `nodes/guard.ts` | Input checks: rules first, then a model check when needed. |
| `nodes/mastermind.ts` | Picks the playbook, retrieves knowledge, writes the brief. |
| `nodes/replan.ts` | Applies an organiser change and marks the affected steps. |
| `nodes/workhorse.ts` | Drafts the sections or revises the failing ones. |
| `nodes/workhorse-steps.ts` | One writer per section (schedule, budget, checklist, risks). |
| `nodes/workhorse-changes.ts` | Links each fix to the item that changed. |
| `nodes/devils-advocate.ts` | Engine checks plus the model review, giving objections. |
| `nodes/finalize.ts` | Assembles the final `Plan`. |
| `nodes/translator.ts` | Translates the final plan. |
| `eval/` | Golden cases and the eval runner (`npx tsx eval/run.ts`). |
| `scripts/` | `record.ts` (records hero runs), `bundle-text.ts` (bundles prompts and playbooks), `try.ts` (one live run). |
| `STATUS.md` | Session C status and the definition of done. |

Related folders:

- `lib/llm/`: model clients, routing (`env.ts`), the `structured()` call with fallback and repair, the cache and embeddings.
- `lib/knowledge/`: playbooks and knowledge retrieval (BM25 plus embeddings, fused with RRF).

## Tests

`npx vitest run lib/agents lib/llm lib/knowledge`. Every model call in the tests is mocked; no test uses the network.

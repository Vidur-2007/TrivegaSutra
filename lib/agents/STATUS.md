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

## Done
- (Step 0) stub exports

## In progress
- lib/llm, lib/knowledge, prompts, graph, runner, tests

## Blocked
- **Live run: `.env.local` does not exist yet** (no keys, no `MODEL_*` IDs; see docs/DECISIONS.md "Models: Pending"). Everything is built and tested with mocked models until the keys arrive.

## Contract requests

## Dependency requests
- none

## Known bugs

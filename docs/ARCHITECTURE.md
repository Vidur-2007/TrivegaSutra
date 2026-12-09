# Architecture

TRIVEGA SUTRA is a single Next.js 16 app written in TypeScript. The browser talks to route handlers in the same app. The handlers run a LangGraph.js graph of three agents, which call Gemini and Groq for reasoning, a deterministic engine for every number, and Open-Meteo for weather. There is no database. A plan lives in the browser tab and leaves it only as an export.

## 1. System

```mermaid
flowchart LR
  subgraph Browser
    UI["Next.js pages<br/>/ · /plan · /how-it-works"]
    Store["zustand run store<br/>(reduces NDJSON events)"]
  end
  subgraph Server["Next.js route handlers (Node.js runtime)"]
    Plan["/api/plan · /api/replan"]
    Other["/api/parse · /api/translate · /api/check · /api/health"]
  end
  subgraph Agents["lib/agents: LangGraph.js StateGraph"]
    G[guard] --> M[Mastermind]
    M --> W[Workhorse]
    W --> D[Devil's Advocate]
    D --> F[finalize]
  end
  Engine["lib/engine<br/>checks · LP budget · scheduler · due dates · health · diff"]
  Know["lib/knowledge<br/>playbooks: MiniSearch + precomputed embeddings"]
  LLM["lib/llm structured()<br/>zod · retry · fallback · cooldown"]
  Gemini[(Gemini API)]
  Groq[(Groq API)]
  Meteo[(Open-Meteo)]

  UI -- "POST JSON" --> Plan
  Plan -- "NDJSON stream" --> Store --> UI
  UI --> Other
  Plan --> Agents
  M --> Know
  W --> Engine
  D --> Engine
  D --> Meteo
  M & W & D --> LLM
  LLM --> Gemini
  LLM --> Groq
```

Rules:
- Every total, overlap, quantity, due date and health score is computed in `lib/engine`, in plain TypeScript with no network. Models plan, explain, review and translate; they never produce a number that reaches the user.
- API keys are read only on the server (`lib/llm/env.ts`). Every model and weather call happens server-side.

## 2. Agent graph and the send-back loop

Source: `lib/agents/graph.ts`, `specs/03_SPEC_AI.md` §3.

```mermaid
flowchart TD
  START((start)) -->|plan| guard
  START -->|what-if| replan
  guard -->|input invalid or injection| failed([run.failed])
  guard --> mastermind["Mastermind<br/>retrieve playbook · brief · 4 steps"]
  replan["replan<br/>affected steps only"] --> workhorse
  mastermind --> workhorse["Workhorse<br/>schedule · budget · checklist · risks<br/>engine tools on revision"]
  workhorse --> da["Devil's Advocate<br/>1. 24 rule checks in code<br/>2. LLM review on another model family<br/>3. weather"]
  da -->|passed| finalize
  da -->|"objections, round < 3<br/>(send back failing steps only)"| workhorse
  da -->|"round = 3"| finalize
  finalize -->|language = en| END((end))
  finalize -->|hi or te| translator --> END
```

- **guard** checks the input in code (date in the past, end before start, zero guests or budget) and screens free text for prompt injection.
- **Mastermind** retrieves the event playbook and writes a brief with constraints, then assigns four steps.
- **Workhorse** drafts each step as structured data. On revision it repairs only the failing steps, using the engine's schedule placer and LP budget allocator.
- **Devil's Advocate** runs two layers:
  - the deterministic checks (`lib/engine/checks.ts`);
  - a model review on a different family from the Workhorse (Gemini reviews Groq's work), with the real Open-Meteo forecast as input.

  Each failure becomes an objection with evidence and affected ids. The health score is 100 − 25 per blocker − 10 per major − 3 per minor.
- The loop runs **at most 3 rounds**. After round 3 the plan is "approved with caveats", or "infeasible" if the playbook minimums exceed the budget (options computed in code).
- **finalize** fixes the version and computes the diff. **translator** translates only text fields; a field whose numbers change in translation stays in English.

## 3. NDJSON event flow

`/api/plan` and `/api/replan` answer with `application/x-ndjson`, one `StreamEvent` per line (schema in `lib/contracts/schemas.ts`). The route assigns `seq` and `ts`, and it alone emits `run.completed` or `run.failed`.

```mermaid
sequenceDiagram
  participant B as Browser (lib/client)
  participant R as /api/plan
  participant A as Agent graph
  B->>R: POST EventInput (zod-validated)
  R-->>B: run.started
  A-->>B: agent.started · agent.message · retrieval.hits · step.assigned
  A-->>B: tool.called / tool.result · draft.section
  A-->>B: objection.raised · review.completed (health)
  A-->>B: fix.applied · plan.version  (repeated per round)
  R-->>B: run.completed {plan, metrics}  or  run.failed {code, message, recoverable}
```

The browser reduces each event into the zustand store (`lib/client/runStore.ts`). The Agent Room, health score and plan tabs render from that store. Cancelling aborts the fetch, and the server sees `request.signal` abort. A replan that fails restores the previous plan.

## 4. Fallback and replay

| Layer | What happens on failure |
|---|---|
| `structured(role, schema, messages)` in `lib/llm` | Parse with zod. On a parse failure, retry once with the errors appended, then switch provider. Timeouts are 20 s (fast) and 45 s (smart). 429 and 5xx get backoff of 0.5 s, then 2 s. A model whose quota is used up goes on cooldown and is tried last. |
| Provider order | Mastermind and reviewer: Gemini smart → Groq worker → Gemini fast. Workhorse: Groq worker → Gemini fast. Parser and translator: Gemini fast → Groq fast. |
| Whole run fails | `run.failed` with a safe message and `recoverable: true`. The UI keeps the form and offers "Try again". |
| No keys configured, or `ENGINE_MODE=replay` | `engineMode()` (`app/api/_lib/http.ts`) selects **Replay**: a recorded real run (`lib/agents/recordings/hero.json`) is streamed with its original timing, labelled "Replay" in the Agent Room. |
| Weather | `lib/tools/weather.ts` never throws. It caches for 30 minutes, and outside the 16-day forecast range it says so instead of guessing. |
| Browser without the API (UI development) | `NEXT_PUBLIC_USE_MOCKS=true` replays the fixture stream in the browser. |

## 5. Folder map and owners

Three Claude Code sessions built the app in parallel on the single branch `main`, each committing only its own paths (master spec §5).

| Path | What it holds | Owner |
|---|---|---|
| `specs/`, `prompts/` | Master spec, part specs, phase prompts | Participant |
| `package.json`, configs, `lib/contracts/` | Dependencies, zod contract, fixtures | Session 0 (Step 0) |
| `scripts/` | check-branches, check-size, check-secrets, smoke, pre-push | Session 0 |
| `README.md`, `PROMPTS.md`, `docs/` | Documentation | Session 0 |
| `app/layout.tsx`, `app/globals.css`, `app/(site)/**` | Pages: landing, `/plan`, `/how-it-works` | Session A (web) |
| `components/**`, `lib/i18n/**`, `lib/client/**`, `lib/a11y/**`, `public/**` | UI, three languages, stream client, accessibility | Session A |
| `app/api/**` | Route handlers, rate limit, NDJSON streaming | Session B (API) |
| `lib/engine/**`, `lib/tools/**` | Deterministic engine, weather | Session B |
| `lib/agents/**`, `lib/llm/**`, `lib/knowledge/**` | Graph, agent prompts, model wrapper, playbooks and retrieval | Session C (AI) |
| `lib/analytics`, `lib/intel`, `lib/recovery` and their pages | Simulator, Insights, live recovery, Intelligence Suite (added after the core) | Added by the sessions in the last phase; see each STATUS.md |

Each session keeps a STATUS file: `app/(site)/STATUS.md`, `lib/engine/STATUS.md`, `lib/agents/STATUS.md`.

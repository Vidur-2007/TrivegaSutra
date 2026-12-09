# Decisions

Step-0 decisions (session 0, 9 Dec 2026). Newest at the bottom of each section.

## Tooling versions (installed in Step 0)

| Area | Package | Version |
|---|---|---|
| Framework | next / react / react-dom | 16.5.1 / 19.3.1 / 19.3.1 (Turbopack) |
| CSS | tailwindcss (via `@tailwindcss/turbopack` loader, no postcss config) | 4.3.3 |
| UI | shadcn CLI 4.x, style `radix-nova`, base color neutral, Radix primitives via `radix-ui` | — |
| Agents | @langchain/langgraph / core / google-genai / groq | 1.7 / 1.5 / 2.3 / 1.3 |
| Validation | zod | 4.6 |
| Tests | vitest / jsdom / @testing-library/jest-dom | 5.1 / 31 / 8 |

## Package substitutions and additions

- **No package names had to be substituted.** Every package in the Step-0 list resolved under its given name.
- **`@types/node` raised from `^20` to `^22`** (same dev-install command). vitest 5 needs `@types/node` `^22 || >=24` as a peer, and the scaffold pinned `^20`. Node on this machine is v22.
- **`cn`, `radix-ui`, `shadcn`, `tw-animate-css`** were added by the official `shadcn init`/`add` commands. `cn` is shadcn's own class-merge helper (repo `shadcn-ui/cn`, a drop-in for clsx + tailwind-merge); `lib/utils.ts` re-exports it. `clsx` and `tailwind-merge` remain installed as the spec asks.
- shadcn's default base is now Base UI. Spec §4 says Radix, so init ran with `--base radix --preset nova`.

## Next.js configuration

- **`cacheComponents` and `partialPrefetching` turned OFF** (the Next 16.5 scaffold turns them on). Reasons:
  1. Under Cache Components, Next rejects any `runtime` route-segment export, but spec 02 §1 requires `export const runtime = 'nodejs'` on route handlers.
  2. Under Cache Components, prerendering fails on timestamps and random values (`new Date()`, `Math.random()`) in server code unless the code is wrapped in Suspense or `connection()`. Three parallel sessions writing server code would hit this constantly.
  The classic model (dynamic by default for route handlers that read the request) is what the specs assume.
- `app/page.tsx` from the scaffold moved to `app/(site)/page.tsx`; `/plan` and `/how-it-works` are placeholders for session A.

## Contracts (`lib/contracts`)

Additive, optional fields beyond master §8 (allowed by §8 "Step 0 may add optional fields"):

| Where | Field | Why |
|---|---|---|
| `EventInput` | `venueCapacity?` | check `input.capacity` (spec 02 §2.5) needs a stated capacity |
| `ScheduleItem` | `fixed?` | `placeSchedule` keeps fixed-time items fixed (spec 02 §2.3) |
| `Task` | `eventDay?` | due-date rule "unless they are event-day tasks" (spec 02 §2.4) |
| `Objection` | `title?` | Agent Room card title (spec 01 §3.2) |
| `Review` | `summary?` | one-line verdict for the feed |
| `Plan` | `diff?`, `criticalPath?`, `metrics?` | Changes tab; critical path from the engine; metrics travel with the plan |
| `Plan.options` | `{ label, change? }[]` | infeasible options must trigger a replan from a button (spec 01 §3.3) |
| `run.started.mode` | adds `'replay'` | spec 02 §1 and spec 03 §6 tag recorded runs `mode: 'replay'`; master lists only plan/replan, so this is a superset |
| `LIMITS` | constant | input caps from spec 02 §1 shared by form, routes and guard |

Types for engine I/O that spec 02 names but does not define: `Playbook`, `BudgetProposal`, `ScheduleRules`, `PlanDraft` (adds optional `playbook` and `today` so `runChecks(plan, input)` keeps its signature but can run playbook checks and deterministic tests), `CheckResult`.

**Event ownership between route and agents** (both specs mention it; this settles it):
agents (C) emit `run.started` and every event up to the end of the run, and return the `Plan` with `plan.metrics`;
the route (B) assigns `seq`/`ts`, emits the `system` heartbeat, and emits the terminal `run.completed { plan, metrics: plan.metrics }` or `run.failed`.
`EmittedEvent` (= `StreamEvent` without `seq`/`ts`, distributed over the union) is the type of `ctx.emit`.

**Fixture health scores: 40 → 97, not 61 → 96.** The Step-0 prompt asked for health 61 then 96, but spec 02 §2.6 fixes the formula: 100 − 25 per open blocker − 10 per open major − 3 per open minor. The three round-1 objections the prompt names are, per spec 02 §2.5, `schedule.overlap` (blocker), `budget.over` (blocker) and `schedule.setup` (major), which gives 100 − 25 − 25 − 10 = **40**. A score of 96 cannot be produced by the formula at all, because 4 is not a sum of 25s, 10s and 3s. Round 2 leaves one minor LLM note (help desk), which gives **97**. We kept the fixture consistent with the engine so that mock mode and real runs show the same kind of numbers. `lib/contracts/contracts.test.ts` asserts the formula. Landing copy that says "health 96" (spec 01 chapter 5) should use 97 or a real recorded value.

## Models

**Pending: `.env.local` was not present at Step 0**, so the live model lists could not be fetched. Model IDs are never picked from memory (master §4).
To finish: create `.env.local` with `GEMINI_API_KEY` and `GROQ_API_KEY`, run `node scripts/list-models.mjs`, choose the five IDs by the rules below, append them to `.env.local`, fill `.env.example`, and record them here.

| Variable | Rule | Chosen | Reason |
|---|---|---|---|
| `MODEL_GEMINI_SMART` | newest stable Gemini Flash (not preview/experimental) | — | — |
| `MODEL_GEMINI_FAST` | newest stable Flash-Lite | — | — |
| `MODEL_GEMINI_EMBED` | current embedding model (`embedContent`) | — | — |
| `MODEL_GROQ_WORKER` | strongest Groq model with reliable JSON / structured output | — | — |
| `MODEL_GROQ_FAST` | small, fast Groq model | — | — |

## Repository

- One branch, `main`; remote `origin` = `https://github.com/Vidur-2007/TrivegaSutra.git`. The pre-push hook (source `scripts/pre-push`, installed in `.git/hooks/pre-push`) refuses any remote ref except `refs/heads/main`, then runs check-branches, check-size and check-secrets.
- `.gitattributes` forces LF for `*.sh`, because `core.autocrlf=true` on this machine would otherwise break the scripts and the hook.
- Specs and prompts were already in the working folder (no `~/trivega-kit`), so they are committed from `specs/` and `prompts/` as they are.

# Prompts: a two-minute guide

TRIVEGA SUTRA was built with Claude Code from prompts in three layers. Each layer is a file in this repo.

| Layer | What it is | Files |
|---|---|---|
| 1. Specs | What to build: product, rules, shared contract, ownership, definition of done. Every session read these first. | [specs/00_MASTER_SPEC.md](specs/00_MASTER_SPEC.md), [01_SPEC_WEB](specs/01_SPEC_WEB.md), [02_SPEC_API](specs/02_SPEC_API.md), [03_SPEC_AI](specs/03_SPEC_AI.md) |
| 2. Phase prompts | When and in what order: timed prompts sent to the three parallel sessions (A web, B API and engine, C AI) | [prompts/PROMPT_1.md](prompts/PROMPT_1.md), [PROMPT_2](prompts/PROMPT_2.md), [PROMPT_3](prompts/PROMPT_3.md); the log of prompts sent is in [docs/PROMPT_LOG.md](docs/PROMPT_LOG.md) |
| 3. Agent system prompts | How each agent thinks at run time: versioned markdown, loaded by the graph | [lib/agents/prompts/](lib/agents/prompts/), with [CHANGELOG.md](lib/agents/prompts/CHANGELOG.md) |

## 1. Specs: one excerpt

From [specs/00_MASTER_SPEC.md](specs/00_MASTER_SPEC.md) §1, the principles every part follows:

> 1. **No agent does arithmetic that reaches the user.** Totals, overlaps, quantities, due dates and the health score are computed in code (`lib/engine`). LLMs plan, reason, explain and translate.
> 2. **No planted mistakes.** The objections shown are real problems found in real drafts. If a draft is clean, the Devil's Advocate says so and still reviews risks.

The spec also fixes the shared zod contract (§8), the folder each session owns (§5) and the definition of done (§12). Because the contract existed before any session started, three sessions could build against it at the same time.

## 2. Phase prompts: one excerpt

From [prompts/PROMPT_2.md](prompts/PROMPT_2.md), Block A (web session, phase 2). Every phase prompt has the same shape: owned paths, the git rules verbatim, then numbered work in priority order.

```text
Phase 2 for session A. Same ownership and rules as before: only app/layout.tsx, app/globals.css,
app/(site)/**, components/**, lib/i18n/**, lib/client/**, lib/a11y/**, public/**.

GIT RULES (non-negotiable)
- This repository has exactly one branch: main. Never create, check out, or push any other branch.
...
Use the real /api/plan now (mocks off). If the API returns something the UI does not expect, log
request, response and field in STATUS.md, handle it gracefully, keep going.

In this order:
1. Remaining plan tabs: Risks (matrix + list with source badges), Quantities (cards with rule notes), ...
```

## 3. Agent system prompts: structure and one excerpt

Each agent node has its own file: [guard](lib/agents/prompts/guard.md), [mastermind](lib/agents/prompts/mastermind.md), [workhorse-schedule](lib/agents/prompts/workhorse-schedule.md), [workhorse-budget](lib/agents/prompts/workhorse-budget.md), [workhorse-checklist](lib/agents/prompts/workhorse-checklist.md), [workhorse-risks](lib/agents/prompts/workhorse-risks.md), [devils-advocate](lib/agents/prompts/devils-advocate.md), [replan](lib/agents/prompts/replan.md), [parser](lib/agents/prompts/parser.md), [translator](lib/agents/prompts/translator.md).

Every one follows the same structure:

| Part | Purpose |
|---|---|
| Header | `version`, `role`, `output` (the zod schema the reply must parse against) |
| `## Role` | Who the agent is and what it must not do |
| `## Inputs` | Every field of the JSON it receives, matching the payload sent by the node in code |
| `## Output` | The exact JSON fields and their meaning |
| `## Rules` | Edge cases, severity definitions, what is computed in code instead |
| `## Example` | One valid output |

Excerpt from [devils-advocate.md](lib/agents/prompts/devils-advocate.md) (v2):

```text
version: 2
role: Devil's Advocate — independent reviewer
output: Review (lib/contracts), via ReviewOut (lib/agents/schemas.ts)
...
- Every objection must cite real items from the draft by id and quote their actual values.
  No vague objections ("consider safety").
- Never duplicate a failed rule check from `ruleResults` ...
- Severity: `blocker` only when the event cannot run safely or legally as planned ...
  When unsure, choose the lower severity.
- Never invent problems to look thorough. If the draft is sound, return an empty `objections` array.
```

## Real iterations (before → after)

From [lib/agents/prompts/CHANGELOG.md](lib/agents/prompts/CHANGELOG.md) and [docs/PROMPT_LOG.md](docs/PROMPT_LOG.md). Only failures seen in real runs are recorded.

**1. devils-advocate v1 → v2: the review loop never converged.**
- **Failure:** in the first live hero run (college fest, 500 guests, ₹2,00,000), the reviewer raised new "major" objections in every round, including risks that already had mitigations.
- **Change:**
  - A mitigation in the risks list counts as handled.
  - Explicit severity definitions, with "when unsure, choose the lower severity".
  - From round 2, check earlier objections first.
  - Real Open-Meteo weather as an input, with "never guess a forecast".
- **Before:** not approved after 3 rounds, health 20 → 35, over 240 s.
- **After:** approved in round 2, **health 67 → 97, 40 s**.

**2. workhorse-budget and workhorse-checklist v1 → v2: inputs did not match the payload.**
- **Failure:** both steps received `brief` in their JSON, but neither prompt described it. The checklist prompt also didn't say how due dates follow from event-day tasks, so the reviewer kept raising "vendor due on the event day".
- **Change:** `brief` added to Inputs. Prerequisites of an event-day task are due the day before at the latest.
- **After:** the documented inputs match `nodes/workhorse.ts` field for field.

**3. Edge cases E1–E9: the fix belonged in code, not in a prompt.**
- **Failure:** in E4b (20,000 guests), "sound vendor and caterer due on the event day" stayed open for three rounds. The cause was the engine treating event-day tasks as 0 days long.
- **Change:** `dueDates` in `nodes/workhorse.ts` now makes event-day tasks occupy the event day.
- **Before:** health 65 → 90 → 75.
- **After:** health 65 → 90 → 90; no prerequisite task falls due on the event day.

**4. Step 0 foundation prompt: a follow-up after the first commit ([PROMPT_LOG](docs/PROMPT_LOG.md)).**
- **Failure:** on Windows, `git commit -- <paths>` dropped the scripts' executable bits, and process substitution failed silently in Git Bash. As a result, `check-branches` and `check-size` checked nothing.
- **Change:** both scripts were rewritten in a `fix(scripts)` commit.

## Where to look next

- Model routing, retries and fallbacks: [specs/03_SPEC_AI.md](specs/03_SPEC_AI.md) §2, implemented in `lib/llm/structured.ts`.
- Evaluation of the prompts on 14 golden cases: [lib/agents/eval/REPORT.md](lib/agents/eval/REPORT.md).
- Architecture: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

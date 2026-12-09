# TRIVEGA SUTRA — त्रिवेग सूत्र · త్రివేగ సూత్ర

**Live demo: https://trivega-sutra.vercel.app/** · Repo: https://github.com/Vidur-2007/TrivegaSutra · [Prompts guide](PROMPTS.md) · [Architecture](docs/ARCHITECTURE.md)

*The Intelligence Behind Every Event. Three minds in motion, one vision in perfection.*

An AI event planner. You enter the event type, date, budget and guests; three agents (Mastermind, Workhorse and Devil's Advocate) plan, check and fix a schedule, a budget split and a checklist on screen. Every number in the plan is computed in code.

Built solo on 9 December 2026 for PromptWars x Syntax Squad (Hack2skill), "The Agent Trio — AI Event Planner".

## Screenshots

| Landing | Agent Room | Plan |
|---|---|---|
| ![Landing story](docs/screenshots/landing.webp) | ![Agent Room with objections and fixes](docs/screenshots/agent-room.webp) | ![Plan tabs: schedule, budget, checklist](docs/screenshots/plan.webp) |

| What-if diff | Telugu on a phone | Accessibility panel |
|---|---|---|
| ![What-if replan diff](docs/screenshots/what-if.webp) | ![Plan page in Telugu at 375 px](docs/screenshots/mobile-telugu.webp) | ![Accessibility options](docs/screenshots/accessibility.webp) |

| Insights | Live event recovery | Event Intelligence Suite |
|---|---|---|
| ![Insights dashboard on sample data](docs/screenshots/insights.webp) | ![Live mode: incident report and recovery](docs/screenshots/live.webp) | ![Event Intelligence Suite on sample data](docs/screenshots/suite.webp) |

| Data Lab |
|---|
| ![Data Lab: 32 data-science models on sample data](docs/screenshots/lab.webp) |

Screenshots are from the production build, except the Data Lab shot, which is from the dev server. The Agent Room and What-if shots replay a recorded real run (labelled "Replay" on screen). Insights, Live, Suite and Data Lab open on sample data, with a switch to your own plan.

## The problem

> Organising an event, whether it's a college fest, workshop or birthday party, means deciding the schedule, splitting a limited budget and keeping track of many small tasks. … problems like overspending, clashing timings or forgotten items often show up too late. A single AI can draft a plan quickly, but it may not catch its own mistakes.

The full statement is in [specs/00_MASTER_SPEC.md](specs/00_MASTER_SPEC.md) §1. It helps student organisers, workshop hosts and families planning a party in India: people with a fixed rupee budget, no event planner and little time. It works in English, Hindi and Telugu, and the plans account for guests with disabilities.

## How the three agents work together

```mermaid
flowchart LR
  I[Your event] --> M["Mastermind<br/>breaks the job into<br/>schedule · budget · checklist · risks"]
  M --> W["Workhorse<br/>drafts each step"]
  W --> D["Devil's Advocate<br/>24 rule checks in code<br/>+ review on another model<br/>+ real weather"]
  D -->|"objections with evidence<br/>(max 3 rounds)"| W
  D -->|passed| P[Checked plan]
  E["Deterministic engine<br/>LP budget · scheduler · due dates · health"] -.-> W
  E -.-> D
```

- **Mastermind** reads the request and retrieves the matching event playbook. It writes a brief with constraints (budget per guest, accessibility needs) and assigns four steps.
- **Workhorse** drafts each step as structured JSON. On a revision it fixes only the failing steps, using the engine's schedule placer and a linear-program budget allocator.
- **Devil's Advocate** checks in two layers:
  1. 24 deterministic rule checks in code: sums, overlaps, setup and teardown, buffers, meal gaps, due dates, coverage, accessibility tasks.
  2. A review of safety, permissions, vendor lead times and weather.

  It sends failed work back with objections that quote the real values, for example "Main stage: 'DJ night' 17:30–19:00 overlaps 'Prize distribution' 18:30–19:00".
- **The loop:** the Workhorse fixes, the Devil's Advocate re-checks, for at most 3 rounds. The health score is 100 − 25 per blocker − 10 per major − 3 per minor, so you see the plan improve round by round. After round 3 the plan is "approved with caveats", with the open issues listed. If the budget cannot cover the minimums, the plan is "infeasible", with options computed in code.
- **Cross-model review:** the reviewer runs on a different model family from the worker (Gemini reviews Groq's drafts), so it does not share the worker's blind spots.
- **Deterministic engine:** no model does arithmetic that reaches you. See [lib/engine/README.md](lib/engine/README.md).

Full diagrams (system, agent graph, NDJSON event flow, fallback and replay): [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Features

**P0** is what the brief requires and the spec marks as core.

- **Event form (P0).**
  - Type, date and times, budget in ₹ with lakh formatting, and guests.
  - Optional city, venue type and preferences.
  - Accessibility needs: wheelchair users, hearing, visual, quiet room.
  - Sample chips, including "College fest · 500 · ₹2,00,000".
- **Agent Room, live (P0).**
  - Avatars, the agent graph with the send-back edge, and a message feed with tool calls.
  - Red objection cards with evidence, which turn green when fixed.
  - Health score per round, a round counter, and a metrics strip (LLM calls, tool calls, models, fallbacks).
- **Plan tabs (P0).**
  - **Schedule:** timeline per space, with a list view.
  - **Budget:** donut chart and table, contingency highlighted.
  - **Checklist:** computed due dates, dependencies, ticks saved in the browser.
  - **Risks:** severity × likelihood matrix, with weather.
  - **Quantities:** labelled "planning estimate".
  - **Accessibility:** what the plan does for the stated needs.
  - **Changes:** version diff, each change linked to the objection that caused it.
  - "Why?" on every block, line and task.
- **Status banner (P0).** Approved, approved with caveats, or infeasible. Infeasible offers buttons ("Reduce to N guests", "Increase budget to ₹X") that start a replan.
- **What-if replanning.** Change guests, budget or date, or mark "a vendor cancels". Only the affected steps rerun, and the diff shows what moved.
- **Exports.** PDF (print stylesheet), checklist CSV, calendar `.ics`, copy summary, read aloud.
- **Describe it instead.** Free text or voice in English, Hindi or Telugu fills the form.
- **Pages beyond the brief, no AI needed.**
  - `/simulator`: instant budget and guest what-if.
  - `/insights`: Monte Carlo budget risk, sensitivity, critical path.
  - `/live`: event-day incident recovery.
  - `/suite`: 24 partial event-intelligence tools.
  - `/lab`: Data Lab, 32 data-science models for forecasting, queues, cost, vendors, engagement and risk.
  - `/how-it-works`: the pipeline explained.

**Languages.** English, हिन्दी and తెలుగు:
- Every interface string is in all three. A test checks that the three dictionaries have identical keys.
- Plan content is translated by a translator step. Numbers are checked to survive translation; a field whose numbers change stays in English.
- Money is always shown as ₹ with Indian grouping.

**Accessibility options** (person icon in the top bar):
- text size 100, 115 or 130 %;
- high contrast;
- reduce motion;
- easy-read font (Atkinson Hyperlegible);
- simple view;
- read aloud;
- voice input.

The target is WCAG 2.2 AA: a skip link, landmarks, labelled controls, 44 px touch targets, a keyboard path through the main flow, status shown with an icon and text, and a table behind every chart. Agent colours measure 4.69–8.81:1 on the dark theme, 5.45–6.43:1 on the light theme and 9.28–12.96:1 in high contrast (`app/(site)/STATUS.md`).

## Data Lab

`/lab` holds 32 predictive, optimisation and anomaly-detection models that help an organiser decide before and during an event. They are plain TypeScript in [lib/datasci/index.ts](lib/datasci/index.ts) and run in the browser in milliseconds:
- no AI calls and no server round trip;
- inputs are the plan (the sample plan by default, or your own) and numbers you type;
- Monte Carlo runs use a fixed seed, so the same inputs give the same answer.

| # | Model | Method |
|---|---|---|
| **Attendance & demand** | | |
| 1 | Attendance prediction ("expected 489, likely 464–513") | Binomial no-show model plus the variance of past no-show rates; 80 % range |
| 2 | Registration velocity | 3-day moving average, least-squares trend, z-score change points, days to capacity, best channel |
| 3 | No-show risk by segment | Logistic model on paid, reminded and days ahead; totals only, never per person |
| 4 | Session demand | Interest-weighted share of the crowd across parallel sessions vs room capacity |
| 5 | Walk-in estimate | Event-type rate × public promotion × open entry |
| **Crowd, queue & venue** | | |
| 6 | Queue waiting time and counters needed | M/M/c queueing (Erlang C) |
| 7 | Crowd density heatmap | Zone × 30-minute occupancy grid from the schedule |
| 8 | Venue utilisation | Average, peak and idle share per zone, with plain-language alerts |
| 9 | Crowd movement | Markov chain between session, food, networking and exit |
| 10 | Entrance and exit load | Triangular arrival curve into a fluid queue; gates needed, exit rush |
| **Budget & finance** | | |
| 11 | Expense anomalies | Robust z-score (median absolute deviation), playbook range, duplicate entries |
| 12 | Final cost prediction | Estimate at completion: blend of plan and burn rate by % done; overrun drivers |
| 13 | Budget risk simulator | Monte Carlo, 2,000 runs, with catering, overtime and transport shocks; P(over budget) |
| 14 | Vendor price benchmark | Price per guest placed within a range; percentile and verdict |
| 15 | Revenue and sponsorship forecast | Low, expected and high attendance × tickets, expected sponsorship, stalls |
| 16 | Break-even analysis | Cost-volume-profit: tickets needed, margin, cost and revenue per attendee, days to break even |
| **Vendors & logistics** | | |
| 17 | Vendor reliability | Beta-Binomial posterior for late and cancelled jobs; short histories trusted less |
| 18 | Delivery delay | Empirical median and 90th percentile; "ask for delivery by" date |
| 19 | Inventory demand | Per-guest rate × attendance with 95 % safety stock |
| 20 | Food consumption and waste | Monte Carlo newsvendor: expected waste, chance of running short |
| 21 | Volunteer allocation | Greedy assignment by skill and availability, no overlapping shifts, balanced hours |
| **Attendee behaviour & engagement** | | |
| 22 | Engagement score | Weighted, normalised index per session and overall |
| 23 | Session drop-off | Logistic score on length, the slot after a meal, and closeness to the end |
| 24 | Satisfaction predictor | Linear model; shows each factor's contribution |
| 25 | Feedback topics | Term-frequency clustering of free-text feedback |
| 26 | Sentiment trend | Lexicon sentiment by hour; flags sudden drops |
| 27 | Attendee journey clusters | k-means on visits to workshops, talks, competitions, performances and food |
| **Risk & operations** | | |
| 28 | Event risk probability | Likelihood 1–5 mapped to a probability; P(at least one risk) |
| 29 | Risk propagation | Breadth-first search over the task dependency graph; slack absorbed off the critical path |
| 30 | Critical-path risk | PERT durations (triangular 0.8×, 1×, 1.6×), Monte Carlo, 1,500 runs; P(not ready), most-often-critical tasks |
| 31 | Weather impact | Rain chance × outdoor share: attendance, cover needed, indoor-plan trigger |
| 32 | Incident pattern mining | Frequency by category × time of day; recurring problems flagged |

**Honest about inputs.** A plan does not contain daily registrations, vendor history, past delays, feedback or incident logs. Those cards start with sample values marked "Sample input: replace it with your own numbers". Priors, such as no-show and walk-in rates, Markov transition odds, satisfaction weights and the likelihood-to-probability map, are exported constants and labelled on each card. The models are not trained on real event data.

The Data Lab is linked from the header, the empty plan panel, Insights and Suite. Tests: [lib/datasci/datasci.test.ts](lib/datasci/datasci.test.ts) and [components/lab/Lab.test.tsx](components/lab/Lab.test.tsx).

## Accuracy: what is computed and what is estimated

Computed in code, with unit tests ([lib/engine/README.md](lib/engine/README.md)):
- budget lines that add up to the total to the rupee;
- the LP budget split;
- schedule placement with buffers, setup and teardown;
- due dates from a backward pass over the task graph, and the critical path;
- quantities (food = guests × meals × 1.1, water, chairs, volunteers, first-aid kits);
- the health score and the plan diff.

`runChecks` plus `healthScore` on a 40-item schedule with 60 tasks takes about 5 ms.

Labelled **planning estimate**: the per-guest cost ranges and quantity rules. They come from event playbooks (rules of thumb for Indian cities), not vendor quotes or official standards.

Real data: the weather risk uses the Open-Meteo forecast for the city and date. Beyond its 16-day range, the app says the forecast is not available yet.

## Evaluation results

From [lib/agents/eval/REPORT.md](lib/agents/eval/REPORT.md), run on **9 December 2026, 06:00 UTC (11:30 IST)**, commit `700dbc8`, concurrency 1. The golden set has 14 cases: 3 samples and edge cases E1–E9.

- **12 of 14 passed in the full run.** E8 and E9 hit free-tier 429s after twelve back-to-back runs, then **both passed on rerun** (E9 in 28.3 s, E8 in 45.2 s).
- 7 plans produced: median latency **35.2 s**, slowest **48.6 s**.
- **24 objections** raised in round 1 across all plans. Health rose after a revision in 6 plans.
- Edge cases handled as designed:
  - The budget too small for 500 guests (₹20,000) came out infeasible, with options.
  - The date in the past, end before start, and prompt injection were stopped by the guard.
  - Hindi free text parsed 9 fields; Telugu parsed 7 fields, with 1 missing.
- Earlier that day, with the smart Gemini model's quota still available, the hero college fest was **approved in 40.0 s, health 67 → 97** ([CHANGELOG](lib/agents/prompts/CHANGELOG.md), devils-advocate v2).

## How it was built

Built with **Claude Code**. Three parallel sessions worked in one folder on the **single branch `main`**, each owning fixed paths:
- **A:** web UI, languages, accessibility;
- **B:** API routes, engine, weather;
- **C:** agents, model wrapper, knowledge.

A session 0 set up the foundation and wrote these docs. Each session committed only its own folders (`git commit -- <paths>`). A pre-push hook rejects any branch other than main, a repo over 8 MB, or anything that looks like a key. The ownership map is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#5-folder-map-and-owners).

Work was driven by written specs and timed phase prompts:
- [specs/00_MASTER_SPEC.md](specs/00_MASTER_SPEC.md) (product, rules, contract, definition of done);
- part specs [01 web](specs/01_SPEC_WEB.md), [02 API](specs/02_SPEC_API.md), [03 AI](specs/03_SPEC_AI.md);
- phase prompts [PROMPT_1](prompts/PROMPT_1.md), [PROMPT_2](prompts/PROMPT_2.md), [PROMPT_3](prompts/PROMPT_3.md).

Each session reported progress in a STATUS file: [web](app/(site)/STATUS.md), [engine](lib/engine/STATUS.md), [agents](lib/agents/STATUS.md). Decisions are recorded in [docs/DECISIONS.md](docs/DECISIONS.md).

## Key prompts

The full guide is [PROMPTS.md](PROMPTS.md). Three excerpts:

From the Devil's Advocate system prompt ([v2](lib/agents/prompts/devils-advocate.md)):
> Every objection must cite real items from the draft by id and quote their actual values. No vague objections ("consider safety"). … Never invent problems to look thorough. If the draft is sound, return an empty `objections` array and say so in `summary`.

From the master spec, a principle every session follows:
> No agent does arithmetic that reaches the user. Totals, overlaps, quantities, due dates and the health score are computed in code (`lib/engine`).

From every phase prompt:
> This repository has exactly one branch: main. … Commit only your own folders: git commit -m "<type>(<part>): <message>" -- <your paths>.

## Tech stack

- **App:** Next.js 16 (App Router), TypeScript strict, React 19, Tailwind CSS v4, shadcn/ui (Radix), Motion, Recharts, `@xyflow/react`, zustand.
- **Agents:** LangGraph.js, `@langchain/google-genai`, `@langchain/groq`, zod.
- **Engine:** `javascript-lp-solver`, `graphology`, `date-fns`.
- **Retrieval:** MiniSearch plus precomputed Gemini embeddings.
- **Tests:** Vitest, Testing Library, jsdom.
- **Hosting:** Vercel.

Free services only:
- **Gemini API:** `gemini-3.5-flash`, `gemini-3.5-flash-lite`, `gemini-embedding-2`.
- **Groq API:** `openai/gpt-oss-120b`, `openai/gpt-oss-20b`.
- **Open-Meteo:** geocoding and forecast.
- **Web Speech API:** in the browser.
- **Vercel:** Hobby plan.

## Run locally

Requirements: Node.js 20.9 or newer. A free Gemini key, a free Groq key, or both. With either one, the other provider's roles fall back. With neither, the app runs in Replay mode, which streams a recorded real run.

```bash
git clone https://github.com/Vidur-2007/TrivegaSutra.git
cd TrivegaSutra
npm install
cp .env.example .env.local   # add your keys
npm run dev                  # http://localhost:3000
```

| Variable | Use |
|---|---|
| `GEMINI_API_KEY`, `GROQ_API_KEY` | Model providers (server only) |
| `MODEL_GEMINI_SMART`, `MODEL_GEMINI_FAST`, `MODEL_GEMINI_EMBED`, `MODEL_GROQ_WORKER`, `MODEL_GROQ_FAST` | Model IDs (values in `.env.example`) |
| `ENGINE_MODE=replay` | Optional: force Replay mode |
| `NEXT_PUBLIC_USE_MOCKS=true` | Optional: replay the fixture stream in the browser for UI work |

```bash
npm run typecheck   # tsc --noEmit
npm run test        # Vitest: 294 tests in 37 files, models mocked, no network
npm run build && npm run start
scripts/smoke.sh    # posts the sample event to /api/plan, expects run.completed
```

## Limitations

- **Costs are planning estimates**, not quotes. Real prices vary by city, season and vendor.
- **Free tiers set the pace.**
  - `gemini-3.5-flash` allows 20 requests per day. When a quota is used up, the roles fall back to other models, and the reviewer can be harsher in the last round.
  - When every quota is gone, a run fails with a "try again" message.
  - The rate limit is held in memory per server instance.
- **The review is a model's judgement.** The 24 rule checks are exhaustive for what they cover. The review of safety and permissions is a second opinion, not legal advice; check local rules.
- **The evaluation is small.** 14 cases written by the builder show that the pipeline behaves as designed. They do not measure plan quality on real events.
- **Translations are machine-made.** Hindi and Telugu have not been reviewed by a native-speaker editor. In Hindi plans, some budget categories and checklist titles can stay in English.
- **No accounts and no saved plans.** A plan lives in the open tab; export it to keep it.
- **Weather** only within the 16-day forecast range.
- **Data Lab models use labelled assumptions**, not models trained on past events. Their outputs are decision aids until you replace the sample inputs with your own records. The Data Lab and Suite are in English only.

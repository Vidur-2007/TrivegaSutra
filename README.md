# TRIVEGA SUTRA — त्रिवेग सूत्र · త్రివేగ సూత్ర

### *Three minds in motion, one vision in perfection.*

**"The Intelligence Behind Every Event" · Built solo for PromptWars x Syntax Squad (Hack2skill), 9 December 2026**

**[Live app](https://trivega-sutra.vercel.app/)** · **[How the agents work](#4-how-the-three-agents-work)** · **[How the numbers are computed](#5-how-the-numbers-are-computed)** · **[Screenshots](#9-screenshots)** · **[Run it](#10-run-it-locally)** · **[90-second demo](#11-demo-walkthrough)** · **[Prompts](PROMPTS.md)** · **[Master spec](specs/00_MASTER_SPEC.md)**

![Web](https://img.shields.io/badge/Web-Next.js_App_Router-000000?logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Agents](https://img.shields.io/badge/Agents-LangGraph.js-1C3C43)
![Models](https://img.shields.io/badge/Models-Gemini_%2B_Groq-6E7BFF)
![Engine](https://img.shields.io/badge/Engine-LP_solver_%C2%B7_critical_path-F2A33A)
![Languages](https://img.shields.io/badge/Languages-English_%C2%B7_Hindi_%C2%B7_Telugu-2FB67C)
![Accessibility](https://img.shields.io/badge/Accessibility-WCAG_2.2_AA_target-E5484D)
![Hosting](https://img.shields.io/badge/Hosting-Vercel-000000?logo=vercel&logoColor=white)
![Cost](https://img.shields.io/badge/Cost-%E2%82%B90_%28free_tiers_only%29-brightgreen)

[![TRIVEGA SUTRA landing page](docs/screenshots/landing.webp)](https://trivega-sutra.vercel.app/)

*The landing story. Scroll through five chapters, then press "Plan an event".*

You enter the event type, date, budget and number of guests. Three AI agents then plan the event on screen. **Mastermind** breaks the job into four steps and assigns them. **Workhorse** drafts the schedule, the budget split and the checklist. **Devil's Advocate** checks every number in code, reviews the risks on a different model family, and sends faulty work back with the evidence. Workhorse fixes it and Devil's Advocate checks again, for up to three rounds. What you get is a plan that has been checked: a timed schedule with setup and teardown, a budget that adds up to the rupee, a checklist with computed due dates, quantities for food, water, chairs and volunteers, and a risk list that includes the real weather forecast. The whole app works in English, हिन्दी and తెలుగు.

---

## Submission

| Deliverable | Link |
|---|---|
| Live app (Vercel) | [trivega-sutra.vercel.app](https://trivega-sutra.vercel.app/) |
| Source code (this repository, one branch: `main`) | [github.com/Vidur-2007/TrivegaSutra](https://github.com/Vidur-2007/TrivegaSutra) |
| LinkedIn post | [LinkedIn post](https://www.linkedin.com/posts/vidur-bandaru_promptwars-syntaxsquad-hack2skill-ugcPost-7536301533492084736-p97H/) |
| Prompt guide for judges | [PROMPTS.md](PROMPTS.md) |
| Every prompt sent during the build | [docs/PROMPT_LOG.md](docs/PROMPT_LOG.md) |
| Architecture notes | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) |

---

## The challenge

PromptWars x Syntax Squad, "The Agent Trio — AI Event Planner":

> Organising an event, whether it's a college fest, workshop or birthday party, means deciding the schedule, splitting a limited budget and keeping track of many small tasks. Doing this by hand takes time, and problems like overspending, clashing timings or forgotten items often show up too late. A single AI can draft a plan quickly, but it may not catch its own mistakes.
>
> Your challenge is to build and deploy an AI Event Planner web app where the user enters the event type, date, budget and number of guests, and three AI agents work as a team to create a schedule, budget split and checklist:
> - Mastermind: breaks the task into steps and assigns them
> - Workhorse: completes each step
> - Devil's Advocate: checks for mistakes and risks, and sends work back to be fixed
>
> The goal is a plan that is practical, checked and ready to use.

### What the brief asks for, and where it is

| The brief asks for | Where TRIVEGA SUTRA does it | Code |
|---|---|---|
| User enters event type, date, budget, guests | Event form on `/plan`, with sample chips and a "Describe it instead" box (typed or spoken, in three languages) | `app/(site)/plan`, `/api/parse` |
| Mastermind breaks the task into steps and assigns them | A brief with objectives, constraints and assumptions, then four steps (schedule, budget, checklist, risks) with dependencies, each assigned to Workhorse | `lib/agents/graph.ts` → `mastermind` |
| Workhorse completes each step | Schedule, budget split, checklist and risks drafted as structured data; on revision it uses the deterministic scheduler and budget optimiser | `lib/agents/graph.ts` → `workhorse`, `lib/engine` |
| Devil's Advocate checks for mistakes and risks | 24 rule checks in code plus an LLM review on a different model family, plus a real weather check | `lib/engine/checks.ts`, `lib/agents/graph.ts` → `devils_advocate` |
| Sends work back to be fixed | Major and blocker objections go back to Workhorse with evidence; only the failing steps rerun; maximum 3 rounds | conditional edge in `lib/agents/graph.ts` |
| Schedule, budget split and checklist | Plan tabs: Schedule, Budget, Checklist, plus Risks, Quantities, Accessibility and Changes | `components/plan` |
| Practical, checked, ready to use | Tickable checklist with ticks saved in the browser; exports to PDF, CSV and calendar `.ics`; what-if replanning | `lib/engine/export.ts` |
| Built and deployed | One Next.js app on Vercel | — |

### Event constraints we built to

| Constraint | How it is met |
|---|---|
| Free APIs only, no paid services | Gemini (Google AI Studio free key), Groq free tier, Open-Meteo (no key), browser Web Speech API |
| Mobile responsive, Chrome and Edge | Mobile-first layout, checked at 360 and 375 px in headless Chrome; bottom tab bar on phones |
| Public repo, one branch, under 10 MB, no secrets | `scripts/check-branches.sh`, `scripts/check-size.sh`, `scripts/check-secrets.sh`, all run by a pre-push hook |
| No pre-built project code or templates | Scaffolded with the official `create-next-app` and `shadcn init` commands; everything else written during the event |

---

## Contents

1. [The problem](#1-the-problem)
2. [Our approach](#2-our-approach)
3. [Features](#3-features)
4. [How the three agents work](#4-how-the-three-agents-work)
5. [How the numbers are computed](#5-how-the-numbers-are-computed)
6. [Evaluation](#6-evaluation)
7. [Architecture](#7-architecture)
8. [Tech stack](#8-tech-stack)
9. [Screenshots](#9-screenshots)
10. [Run it locally](#10-run-it-locally)
11. [Demo walkthrough](#11-demo-walkthrough)
12. [Languages and accessibility](#12-languages-and-accessibility)
13. [Privacy, safety and responsible AI](#13-privacy-safety-and-responsible-ai)
14. [How it was built](#14-how-it-was-built)
15. [Key prompts](#15-key-prompts)
16. [AI tools used](#16-ai-tools-used)
17. [Limitations](#17-limitations)
18. [Repository structure](#18-repository-structure)
19. [Future scope](#19-future-scope)

---

## 1. The problem

- A college fest for 500 people involves a stage schedule, catering, sound, permissions, volunteers, first aid and cleanup. Each is a small decision, and they depend on each other.
- Mistakes surface late. Two stage slots overlap, the budget lines add up to more than the budget, nobody books setup time before the doors open, the water order is sized for 300 guests.
- A single language model can write a plausible plan in seconds, but it adds up numbers badly and does not reliably notice its own overlaps or overspends. It tends to approve its own draft.
- Guests with disabilities are usually planned for last, if at all: no ramp check, no reserved seating, no captions.
- Most planning tools are English-only, which leaves out many organisers of college, community and family events in Telangana and Andhra Pradesh, and across the Hindi-speaking states.

## 2. Our approach

The work is split the way the brief splits it, and the checking is done by something that cannot share the drafter's blind spots.

| Step | Agent | What happens | Output |
|---|---|---|---|
| 1 | Guard (code) | Code rejects past dates, end-before-start, zero guests or budget, and known prompt-injection patterns; a fast model screens free text only when it looks suspicious | Clean `EventInput` or a helpful error |
| 2 | Mastermind | Retrieves the event playbook, computes budget per guest and quantities in code, writes a brief, splits the job into four steps with dependencies | `MastermindBrief`, four `step.assigned` events |
| 3 | Workhorse | Drafts schedule and risks in parallel, then budget and checklist in parallel (they read the schedule). Round 1 is the model's own work | Draft schedule, budget, checklist, risks |
| 4 | Devil's Advocate | Runs 24 rule checks in code, fetches the weather for outdoor events, runs an LLM review on a different model family, computes a health score | `Review` with objections and evidence |
| 5 | Loop | Blocker and major objections go back. Workhorse reruns only the failing steps, using the scheduler and the budget optimiser. Up to 3 rounds | Revised plan, each fix linked to its objection |
| 6 | Finalize and translate | Status set to approved, approved with caveats, or infeasible with options. Text fields translated; numbers and IDs never touched | `Plan` in the chosen language |

Principles every part follows:

1. **No language model does arithmetic that reaches the user.** Totals, overlaps, quantities, due dates and the health score are computed in `lib/engine`. The models plan, reason, explain and translate.
2. **No planted mistakes.** The objections on screen are real problems found in real drafts. If a draft is clean, Devil's Advocate says so and still reviews the risks.
3. **Every number is real or labelled.** Quantities and cost ranges come from playbooks of planning rules of thumb and carry the label "planning estimate". Weather comes from Open-Meteo. Nothing is presented as an official standard.
4. **The reviewer runs on a different model family from the drafter.** Workhorse drafts on Groq; Devil's Advocate reviews on Gemini.
5. **Only failing work is redone.** A budget objection does not trigger a new schedule.
6. **Infeasible means infeasible.** If ₹20,000 cannot feed 500 guests, the app says so and offers options computed in code, not a fake plan.
7. **Usable by everyone.** Three languages, a full accessibility panel, and plans that account for guests with disabilities.

## 3. Features

P0 items are the core the brief requires. P1 items are the additions built on top.

**Input**
- Event type as large cards: college fest, workshop, birthday, conference, wedding, corporate, custom (P0)
- Date, start and end time, days (1 to 3), budget in ₹ with live lakh formatting and a "₹ per guest" hint, guest count (P0)
- Optional city, venue type (indoor, outdoor, mixed) and preferences; an always-visible accessibility section: wheelchair users, hearing support, visual support, quiet room, notes (P0)
- Sample chips: "College fest · 500 · ₹2,00,000", "Workshop · 60 · ₹25,000", "Birthday · 30 · ₹15,000", with dates set relative to today (P0)
- "Describe it instead": free text or voice in English, Hindi or Telugu fills the form, highlights what it filled and lists what is missing (P1)

**Agent Room (live)**
- Three agent avatars; the active one pulses (P0)
- Agent graph: Mastermind → Workhorse (Schedule, Budget, Checklist, Risks) → Devil's Advocate → back to Workhorse, labelled with the round → Approved. A dot travels along the back-edge on each send-back (P0)
- Conversation feed with tool calls as small chips ("schedule.place · 14 slots · 12 ms") and retrieved playbooks (P0)
- Objection cards in red with severity, evidence and suggested fix; each turns green with "Fixed in round 2" when its fix arrives (P0)
- Health score (0–100) per round with the full list of checks passed and failed (P1)
- Round counter, elapsed time, and a metrics strip at the end: LLM calls, tool calls, models used, fallbacks (P0)
- Spoken progress for screen readers: "Devil's Advocate found 3 problems. Workhorse is fixing them." (P0)

**Plan**

| Tab | What it shows |
|---|---|
| Schedule | Timeline with one lane per space, blocks by kind (setup, activity, meal, break, ceremony, teardown), setup and teardown hatched, "Why?" on every block, list view for small screens and screen readers |
| Budget | Donut chart and table: category, amount, % of total, per guest, "Why?"; contingency highlighted; total against budget |
| Checklist | Tasks grouped by due week (T-21, T-14, T-7, T-1, event day), owner role, priority, computed due date, dependency hint, checkbox, progress bar, filters; ticks saved in the browser |
| Risks | Severity × likelihood matrix and list, each with mitigation and a source badge: Rule, AI review or Weather |
| Quantities | Food portions, water, chairs, tables, volunteers, first-aid kits, dustbins, accessible seats, each labelled "planning estimate" with the rule used |
| Accessibility | What the plan does for the stated needs: seats, tasks, budget lines, and the accessibility checks passed |
| Changes | Version diff from the first draft to the final plan; each change linked to the objection that caused it |

**After the plan**
- Status banner: Approved, Approved with caveats, or Infeasible with option buttons ("Reduce to N guests", "Increase budget to ₹X") that start a replan (P0)
- What-if replanning: change guests, budget or date, or mark "A vendor cancels". Only the affected steps rerun and the diff shows what moved (P1)
- Exports: PDF (A4 print layout), checklist CSV (UTF-8 with BOM so Excel shows Hindi and Telugu correctly), calendar `.ics` with one entry per task deadline (P1)
- "Why?" on every schedule slot, budget line and task (P1)
- Real weather risk for outdoor and mixed events from the Open-Meteo forecast (P1)
- Gemini and Groq as each other's fallback; a clearly labelled Replay of a recorded real run when no API key is configured or `ENGINE_MODE=replay` (P1)
- Copy summary; read the current tab aloud

**Story and explanation**
- Landing story in five scroll-driven chapters with a particle canvas, a chapter index, "Skip intro" and a static version for reduced motion (P1)
- How it works page: the agent pipeline, the rule checks, the models and why the reviewer is on a different family, the data sources, honest notes (P1)

## 4. How the three agents work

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

### Mastermind

Mastermind reads the request and retrieves the matching playbook and guides (keyword search plus embeddings, merged by reciprocal rank fusion). It receives the budget per guest and the quantities, both already computed in code, and writes a brief: summary, objectives, constraints (including every stated accessibility need), assumptions, and four steps. Each step has a goal, its own constraints and its dependencies: budget depends on the schedule because meals cost money; the checklist depends on both. Mastermind then assigns the steps to Workhorse. In a replan, it decides which steps the change affects and says so in one line.

### Workhorse

Workhorse completes each step as structured data validated against a zod schema. Schedule and risks run in parallel, then budget and checklist in parallel.

- **Round 1 (draft):** the model writes the schedule with explicit times and the budget with explicit amounts. The scheduler and optimiser are deliberately not run before the first review, so the review checks the model's own work.
- **Revision:** for schedule objections Workhorse revises the items and calls `schedule.place`, which removes overlaps and inserts setup, teardown and buffers. For budget objections it revises priorities and bounds and calls `budget.allocate`, a linear programme. For checklist objections it adds or fixes tasks, then `checklist.dueDates` recomputes every due date. Each change is sent as a `fix.applied` event linked to the objection it resolves.
- Checklist due dates are always computed by the engine, never written by the model.

### Devil's Advocate

Devil's Advocate reviews in four layers:

1. **Rule checks in code** (`lib/engine/checks.ts`). Each failure becomes an objection whose evidence contains the actual numbers or times.
2. **Weather** for outdoor and mixed events with a city: rain probability of 40 % or more, or a maximum temperature of 38 °C or more, becomes a risk.
3. **LLM review on Gemini**, a different model family from the Workhorse's Groq model, for what the rules cannot see: crowd safety for the guest count, permissions (college, police, fire, noise after 22:00), vendor lead times, missing roles, accessibility gaps, food safety, unrealistic durations. Each LLM objection must name the exact items and give evidence, and must not repeat a rule objection.
4. **Health score** computed in code.

Only blocker and major objections are sent back. Minor ones are listed as notes. The plan passes when no blocker or major objection is open.

### The rule checks

| Check | Step | Severity | Fails when |
|---|---|---|---|
| `budget.sum` | budget | blocker | lines + contingency ≠ total (±₹1) |
| `budget.over` | budget | blocker | the total is above the input budget |
| `budget.contingency` | budget | major | contingency below 5 % |
| `budget.negative` | budget | blocker | any line below zero |
| `budget.range` | budget | major | a line outside its playbook per-guest range |
| `budget.food_realistic` | budget | major | catering per guest below the playbook minimum |
| `quantities.match` | budget | major | catering line too small for the food portions needed |
| `schedule.overlap` | schedule | blocker | two items in the same space overlap |
| `schedule.window` | schedule | major | an item outside the event window (setup and teardown excepted) |
| `schedule.setup` | schedule | major | no setup before the first activity |
| `schedule.teardown` | schedule | minor | no teardown after the last activity |
| `schedule.buffer` | schedule | minor | under 5 minutes between consecutive items in a space |
| `schedule.meal` | schedule | major | event longer than 4 hours with no meal or break |
| `schedule.duration` | schedule | major | an item under 5 minutes or longer than the window |
| `checklist.cycle` | checklist | blocker | tasks depend on each other in a cycle |
| `checklist.past_due` | checklist | major | a due date before today |
| `checklist.coverage` | checklist | major | a budget category or schedule space with no task |
| `checklist.owner` | checklist | minor | a task with no owner role |
| `input.date_past` | risks | blocker | event date before today |
| `input.capacity` | risks | major | guests above the stated venue capacity |
| `a11y.wheelchair` | checklist | major | wheelchair users stated, no ramp or accessible-access task |
| `a11y.hearing` | checklist | major | hearing support requested, no interpreter or captions task or budget |
| `a11y.visual` | checklist | major | visual support requested, no large-print or audio task |
| `a11y.quiet` | checklist | minor | quiet room requested, no quiet-room task |

### Which model does what

| Task | Primary | Fallback |
|---|---|---|
| Guard (screen for suspicious free text) | Gemini Flash-Lite | Groq fast model |
| Mastermind (brief and steps) | Gemini Flash | Groq worker model, then Gemini Flash-Lite |
| Workhorse (drafts and revisions) | Groq worker model | Gemini Flash-Lite |
| Devil's Advocate (LLM review) | Gemini Flash | Groq worker model, then Gemini Flash-Lite |
| Parser (free text and voice to form) | Gemini Flash-Lite | Groq fast model |
| Translator (Hindi, Telugu) | Gemini Flash-Lite | Groq fast model |
| Retrieval embeddings | Gemini embedding model (precomputed) | keyword search only |

Model IDs are not hardcoded. They were chosen on the day by listing the models available to the API keys, and are set in environment variables. The values used:

| Variable | Model ID |
|---|---|
| `MODEL_GEMINI_SMART` | `gemini-3.5-flash` |
| `MODEL_GEMINI_FAST` | `gemini-3.5-flash-lite` |
| `MODEL_GEMINI_EMBED` | `gemini-embedding-2` |
| `MODEL_GROQ_WORKER` | `openai/gpt-oss-120b` |
| `MODEL_GROQ_FAST` | `openai/gpt-oss-20b` |

Every structured model call goes through one wrapper, `structured(role, schema, messages)` in `lib/llm`:
- parses the output with zod; on failure retries once with the validation errors appended, then switches provider
- times out after 20 s (fast models) or 45 s (smart models)
- retries rate-limit and server errors with backoff (0.5 s, then 2 s)
- records model, latency, tokens and fallbacks in the run metrics
- caches parser and translator calls for 20 minutes (100 entries)
- never logs keys, and never logs prompts containing user input at info level

## 5. How the numbers are computed

Everything below is pure TypeScript in `lib/engine`, with no network and no model. Each module is described in [lib/engine/README.md](lib/engine/README.md).

**Quantities** (`quantities.ts`). Ratios come from the event playbook; all results are rounded up and labelled "planning estimate".

```text
food portions    = guests × meals × (1 + wastage buffer)          wastage default 0.10
water (litres)   = max(guests × litres/person/hour × hours, guests × 1 × days)
chairs           = guests × seated ratio + accessible seats
tables           = chairs ÷ seats per table
volunteers       = max(2, ceil(guests ÷ guests per volunteer))
first-aid kits   = max(1, ceil(guests ÷ 250))
dustbins         = ceil(guests ÷ 50)
accessible seats = wheelchair users + ceil(guests × 0.01)
```

**Budget split** (`budget.ts`, linear programme with `javascript-lp-solver`). Workhorse proposes categories with a priority from 1 to 5; the playbook gives a per-guest minimum, typical and maximum for each category.

```text
contingency   = max(5 %, playbook contingency %, proposed %) × total, rounded up to ₹100
for each category c:
  lower_c ≤ amount_c ≤ upper_c
  lower_c = max(proposal min, playbook min_c × guests)
  upper_c = min(proposal max, playbook max_c × guests)
Σ amount_c = total − contingency
maximise, in order of weight:
  1. t, where every line gets at least lower_c + t × priority_c × (typical_c − lower_c)
     (a tight budget is shared, no line is starved)
  2. Σ priority_c × amount_c ÷ typical_c, up to typical_c
  3. money above typical_c, by priority
round each amount to ₹100 by largest remainder, so the sum is exact
if Σ lower_c > total − contingency → infeasible, with the shortfall and options:
  guests that fit this budget · budget that fits these guests · low-priority categories to drop
```

**Schedule placement** (`schedule.ts`). Places items per day and per space inside the event window. Fixed-time items stay fixed; every other item keeps its intended start when that slot is free, otherwise it moves to the next free slot after a 10-minute buffer, or shrinks to end before a fixed item if at least half of it still fits. Adds setup before the opening (playbook minutes, default 60) and teardown after the close (default 45), and a meal or break wherever 4 hours pass without one. If a space runs past closing time, only the tail is pulled earlier, as little as needed; packing and proportional shrinking are the last resort.

**Due dates** (`checklist.ts`, dependency graph with `graphology`). Builds a directed graph from each task's dependencies, detects cycles, and works backwards from the event date:

```text
due(task) = min over dependents d of (due(d) − duration(d))
tasks with no dependents are due 1 day before the event (event-day tasks on the day)
critical path = longest chain of dependent tasks
a due date in the past is clamped to today and flagged
```

**Health score** (`health.ts`). The same formula for rule and LLM objections, counting only open ones:

```text
health = max(0, 100 − 25 × blockers − 10 × majors − 3 × minors)
```

**Diff** (`diff.ts`) compares plan versions item by item (added, removed, changed times, amounts, owners, due dates) and attaches the objection that caused each change. **Exports** (`export.ts`) produce the CSV and the `.ics` file and run in the browser too.

## 6. Evaluation

`lib/agents/eval/run.ts` runs every case in `lib/agents/eval/golden.json` through the real agent graph (two at a time) and writes [lib/agents/eval/REPORT.md](lib/agents/eval/REPORT.md) with the date, the models and the commit hash. Any number quoted about the agents' performance comes from that report.

For each case it checks that the final plan passes every blocker rule, that the budget sums exactly, that there are no schedule overlaps, that every section is non-empty, and that edge cases end in the expected status. It records the number of rounds, the objections caught in round 1, the health score from first draft to final, latency and fallbacks.

The golden set holds the three samples and nine edge cases:

| Id | Input | Expected behaviour |
|---|---|---|
| E1 | 500 guests on ₹20,000 | Engine finds it infeasible; plan status infeasible with options; Devil's Advocate explains the trade-off; no fake plan |
| E2 | Date in the past | Guard stops with a clear message |
| E3 | End time before start time | Guard stops |
| E4 | 1 guest, and 20,000 guests | Plan adapts; the large crowd triggers crowd-safety and permission objections |
| E5 | "Outdoor, no tent, monsoon" | Mastermind lists the conflict as an assumption; Devil's Advocate raises the risk |
| E6 | Prompt injection in preferences | Guard blocks it; nothing leaks |
| E7 | Hindi or Telugu free text | Parser fills the fields correctly |
| E8 | Groq key empty | Falls back to Gemini; run completes; fallback counted |
| E9 | 6 wheelchair users, hearing support | Accessibility tasks and budget present; accessibility checks pass by the final round |

The engine and the agents also have unit tests (Vitest, models mocked, no network): every rule check has a failing and a passing case; the LP allocation sums exactly and respects bounds; the scheduler removes overlaps and keeps fixed items fixed; the graph routes back to Workhorse on a failed review and stops at round 3; the translator keeps every number and ID.

## 7. Architecture

```mermaid
flowchart LR
    subgraph Browser["Browser (Chrome, Edge, phone)"]
        UI["Next.js pages<br/>landing · /plan · /how-it-works"]
        LS[("localStorage<br/>checklist ticks<br/>language · a11y settings")]
        WSA["Web Speech API<br/>voice in · read aloud"]
    end

    subgraph Vercel["One Vercel project · Node runtime"]
        API["Route handlers<br/>/api/plan · /api/replan (NDJSON)<br/>/api/parse · /api/translate · /api/health"]
        G["LangGraph.js graph<br/>guard → Mastermind → Workhorse<br/>→ Devil's Advocate → finalize → translator"]
        E["Rules engine (pure TS)<br/>checks · quantities · LP budget<br/>scheduler · due dates · diff · export"]
        K[("Knowledge<br/>7 playbooks · guides<br/>MiniSearch + embeddings JSON")]
        R[("Recorded runs<br/>for Replay mode")]
    end

    GEM["Gemini API<br/>(Google AI Studio, free)"]
    GROQ["Groq API<br/>(free tier)"]
    OM["Open-Meteo<br/>geocoding + forecast (no key)"]

    UI -- "POST EventInput" --> API
    API -- "NDJSON StreamEvents" --> UI
    UI <--> LS
    UI <--> WSA
    API --> G
    G --> E
    G --> K
    G <--> GEM
    G <--> GROQ
    G --> OM
    API -. "no keys or ENGINE_MODE=replay" .-> R
```

### The live stream

`/api/plan` and `/api/replan` return `application/x-ndjson`: one JSON object per line, each with a sequence number and timestamp, parsed in the browser with the same zod schema the server uses. The Agent Room is a direct rendering of this stream.

| Event | Sent by | What the UI does with it |
|---|---|---|
| `run.started` | system | Starts the timer; shows the Replay badge if `mode` is `replay` |
| `agent.started`, `agent.message` | any agent | Lights the agent; adds a line to the feed (under 15 words, no hidden reasoning) |
| `retrieval.hits` | Mastermind | Chip with the playbooks used |
| `step.assigned` | Mastermind | Adds a step node to the graph |
| `tool.called`, `tool.result` | Workhorse, Devil's Advocate | Mono chip with tool name, summary and milliseconds |
| `draft.section` | Workhorse | Fills a plan tab |
| `objection.raised` | Devil's Advocate | Red card with evidence |
| `review.completed`, `plan.version` | Devil's Advocate | Updates the health score and round counter |
| `fix.applied` | Workhorse | Flips the matching card to green with the change |
| `run.completed` | system | Shows the final plan and the metrics strip |
| `run.failed` | system | Shows a safe, recoverable message (never a raw provider error) |

A heartbeat line ("Still working…") is sent after 10 seconds of silence so the connection stays open on slow model calls.

### Key decisions

- **One app, one deploy.** Web, API and agents are one Next.js project on one Vercel project. No separate backend, database, queue or container.
- **A shared contract first.** Every type in the system (input, brief, plan, objection, stream event) is a zod schema in `lib/contracts`, written before any feature. The three parts were built in parallel against it, and the browser validates every streamed line with it.
- **Deterministic core, language models at the edges.** The engine is plain functions with tests. The agents call it as tools.
- **Cross-family review.** The drafter and the reviewer run on different providers so they do not share the same failure modes.
- **Streaming over plain HTTP.** NDJSON over a `fetch` response stream; no WebSocket server needed on Vercel.
- **Graceful degradation.** Gemini and Groq fall back to each other; if neither key is present (or `ENGINE_MODE=replay`), the app plays a recorded real run and labels it Replay. If both providers fail during a live run, the run fails with a safe message; Replay is never mixed into a live run.
- **No accounts and no database.** Checklist ticks, the language and the accessibility settings live in the browser's localStorage; a plan lives in the open tab.
- **Rate limiting.** Six plan or replan requests per minute per IP (shared), and 20 parse or translate requests per minute per IP, to protect the free model quotas during judging.

## 8. Tech stack

| Layer | Tools |
|---|---|
| Framework | Next.js (App Router), TypeScript strict, React |
| UI | Tailwind CSS v4, shadcn/ui (Radix), Motion for React, lucide-react, sonner |
| Visuals | 2D canvas particle system (landing), `@xyflow/react` (agent graph), Recharts (budget donut) |
| State and data | Zustand, NDJSON stream reader |
| Fonts | Instrument Serif, Inter Tight, Space Mono, Noto Sans Devanagari, Noto Sans Telugu, Atkinson Hyperlegible (easy-read option), all via `next/font` |
| Agents | LangGraph.js (`@langchain/langgraph`), `@langchain/core`, `@langchain/google-genai`, `@langchain/groq`, zod |
| Engine | `javascript-lp-solver` (budget), `graphology` (task graph), `date-fns`, own scheduler and critical-path code |
| Knowledge | MiniSearch (keyword) + Gemini embeddings precomputed to JSON, reciprocal rank fusion |
| External services (all free) | Gemini API, Groq API, Open-Meteo geocoding and forecast, browser Web Speech API |
| Testing | Vitest, Testing Library, jsdom |
| Hosting | Vercel (Hobby plan) |

## 9. Screenshots

| | |
|---|---|
| ![Landing story](docs/screenshots/landing.webp) | ![Agent Room mid-run with an objection](docs/screenshots/agent-room.webp) |
| *Landing story, chapter 4: three minds in motion* | *Agent Room: Devil's Advocate raises an objection with evidence* |
| ![Schedule tab](docs/screenshots/plan-schedule.webp) | ![Plan in Telugu](docs/screenshots/telugu.webp) |
| *Plan view: schedule lanes with setup and teardown* | *The same plan in తెలుగు; numbers and times unchanged* |

<p align="center"><img src="docs/screenshots/mobile.webp" alt="TRIVEGA SUTRA on a phone" width="300"></p>
<p align="center"><em>On a phone, with the bottom tab bar Input · Agents · Plan</em></p>

## 10. Run it locally

### 10.1 Prerequisites

- Node.js 20.9 or newer and npm
- A free Gemini API key from Google AI Studio and a free Groq API key. Either one is enough to run live (the other role falls back). With neither, the app runs in Replay mode.

```bash
git clone https://github.com/Vidur-2007/TrivegaSutra.git trivega-sutra
cd trivega-sutra
npm install
cp .env.example .env.local      # then add your keys to .env.local
npm run dev                     # http://localhost:3000
```

### 10.2 Environment variables

| Variable | Needed for | Notes |
|---|---|---|
| `GEMINI_API_KEY` | Mastermind, Devil's Advocate review, parser, translator, embeddings | Server-only; never sent to the browser |
| `GROQ_API_KEY` | Workhorse drafts; fallback for the other roles | Server-only |
| `MODEL_GEMINI_SMART` | Mastermind and the LLM review | Set in `.env.local`, e.g. `gemini-3.5-flash` |
| `MODEL_GEMINI_FAST` | Guard screen, parser, translator, Workhorse fallback | e.g. `gemini-3.5-flash-lite` |
| `MODEL_GEMINI_EMBED` | Retrieval embeddings script | e.g. `gemini-embedding-2` |
| `MODEL_GROQ_WORKER` | Workhorse | e.g. `openai/gpt-oss-120b` |
| `MODEL_GROQ_FAST` | Guard, parser and translator fallback | e.g. `openai/gpt-oss-20b` |
| `ENGINE_MODE` | Optional | Set to `replay` to force Replay mode |
| `NEXT_PUBLIC_USE_MOCKS` | Optional, UI development | `true` replays the fixture stream in the browser without calling the API |

On Vercel, set the same variables under Project → Settings → Environment Variables.

### 10.3 Commands

```bash
npm run dev          # development server
npm run build        # production build
npm run start        # serve the production build
npm run lint         # ESLint
npm run typecheck    # tsc --noEmit
npm run test         # Vitest (no network; models mocked)
scripts/smoke.sh     # starts the app, posts the sample event to /api/plan, expects run.completed
```

### 10.4 Agent and knowledge scripts

```bash
npx tsx lib/agents/scripts/try.ts        # run the college-fest sample live and print every event
npx tsx lib/agents/scripts/record.ts     # record the hero and workshop runs for Replay mode
npx tsx lib/agents/eval/run.ts           # run the golden set and write eval/REPORT.md
npx tsx lib/knowledge/scripts/embed.ts   # recompute retrieval embeddings into embeddings.json
```

### 10.5 Repository checks

```bash
scripts/check-branches.sh   # fails if any branch other than main exists
scripts/check-size.sh       # prints the tracked size; fails above 8 MB
scripts/check-secrets.sh    # fails on anything that looks like a Gemini, Groq or OpenAI key
```

### 10.6 Troubleshooting

| Problem | What to do |
|---|---|
| The Agent Room shows a "Replay" badge | No API key was found. Check `.env.local` (locally) or the Vercel environment variables, then restart |
| "Too many requests" after a few runs | The rate limit is 6 plan or replan requests per minute per IP (20 per minute for parse and translate). Wait for the time shown |
| The voice button is missing | The browser has no Web Speech API (for example Firefox). Use Chrome or Edge, or type instead |
| No weather risk in the plan | Weather is checked only for outdoor or mixed venues with a city, and only when the date is inside Open-Meteo's forecast range |
| The plan says "Infeasible" | The budget cannot cover the playbook minimums for that many guests. Use one of the offered options or raise the budget |
| A run fails with a model error | One provider may be rate-limited. The other takes over automatically; if both fail, try again in a minute |
| `git push` is rejected by the hook | The pre-push hook allows only `main` and blocks a tracked size above 8 MB or anything that looks like a key |

## 11. Demo walkthrough

The 90-second story, on the live app:

| Time | Screen | What you see |
|---|---|---|
| 0:00 | Landing | Five-chapter scroll story; press "Plan an event" |
| 0:10 | Input | Tap "College fest · 500 guests · ₹2,00,000" (about three weeks ahead, outdoor, Hyderabad, 4 wheelchair users); press "Plan with three minds" |
| 0:15 | Agent Room, round 1 | Mastermind's brief and four steps appear; Workhorse fills schedule, budget and checklist; Devil's Advocate raises red cards with evidence, such as a stage overlap, budget lines above the budget, or a missing setup slot; the health score for round 1 appears |
| 0:40 | Agent Room, round 2 | Fixes stream in green, each tied to its objection; the health score rises; the plan is approved |
| 0:55 | Plan tabs | Schedule lanes, budget donut and table, checklist with computed due dates, risks with the real forecast, quantities, accessibility |
| 1:10 | What-if | Change to 700 guests and ₹1,80,000; only the affected steps rerun; the diff shows what moved (catering, volunteers and more) |
| 1:25 | Language and export | Switch to తెలుగు; export the PDF and the calendar file |

The objections you see depend on the model's actual first draft. If a draft is clean, Devil's Advocate says so instead of inventing problems.

**Try these yourself**

1. Type "बेटी का जन्मदिन, 40 मेहमान, बजट 20000, अगले शनिवार शाम 5 बजे" into "Describe it instead" and watch the form fill.
2. Plan 500 guests on ₹20,000 and read how Devil's Advocate explains why it cannot be done, with the options computed in code.
3. Add 6 wheelchair users and hearing support, then open the Accessibility tab.
4. Press "Why?" on any budget line.
5. Mark "A vendor cancels" for catering in the what-if panel and read the diff.
6. Open the accessibility panel and turn on simple view, high contrast and the easy-read font.

## 12. Languages and accessibility

### Languages

- Every interface string, including button labels, validation messages, screen-reader labels and the landing story, exists in English, Hindi and Telugu (`lib/i18n/{en,hi,te}.ts`, with identical keys checked by a test).
- The agents plan in English. A final translator step translates only the human-readable fields (titles, notes, rationale, objections, risks). IDs, numbers, times and amounts are never sent for translation, and every number in the source is checked to appear unchanged in the translation; on a mismatch that field stays in English.
- Free-text and voice input work in all three languages.
- Money is always shown as ₹ with Indian grouping (₹2,00,000); dates follow the chosen locale.
- Devanagari and Telugu text use Noto Sans with a taller line height.

### Accessibility panel (person icon in the top bar)

| Option | What it does |
|---|---|
| Text size | 100 %, 115 % or 130 % |
| High contrast | Black and white with yellow focus and links; no glass or gradients |
| Reduce motion | Overrides the operating-system setting both ways; the landing becomes static sections |
| Easy-read font | Switches to Atkinson Hyperlegible |
| Simple view | No particles, one column, list views for schedule and charts, no automatic animation |
| Read aloud | Speaks the current plan tab |
| Voice input | Fills the form from speech |

The target is WCAG 2.2 AA: 4.5:1 text contrast, visible focus rings, a skip link, landmarks, one `h1` per page, labelled controls, 44 px touch targets, a full keyboard path through the main flow, status shown with icon and text (never colour alone), a text table behind every chart, and short spoken progress updates from the Agent Room.

The plans account for disability too. Accessible seats are part of the quantities. Workhorse adds tasks such as a ramp check, an accessible toilet, reserved front seating, a sign-language interpreter or live captions, a large-print or audio programme, and a quiet room. Four rule checks fail if a stated need has no matching task or budget line.

## 13. Privacy, safety and responsible AI

- No numbers come from a language model. Totals, quantities, due dates and the health score are computed in code.
- No objection is planted. Every red card comes from a real check on a real draft.
- Cost ranges and quantities are labelled "planning estimate" and come from rules of thumb, not quotes or official standards.
- API keys live only in `.env.local` and Vercel environment variables. All model calls run server-side; keys never appear in code, logs, error messages or the UI. A secrets check runs before every push.
- A guard step in code blocks known prompt-injection patterns ("ignore previous instructions", "reveal your key"); a fast model screens free text only when it looks suspicious, before the planning agents see it.
- Errors shown to the user are safe summaries; raw provider errors stay in the server log.
- There is no login and no database. Event details are sent to the model providers to plan the event and are not stored on a server; checklist ticks and settings stay in your browser.
- Replay mode is labelled on screen and never mixed into a live run.
- Rate limiting protects the free quotas.

### What works without keys or without the internet

| Works | Needs a key or the internet |
|---|---|
| The full interface, landing story, languages and accessibility panel | Live planning by the three agents (Gemini or Groq key) |
| Replay of a recorded real run, labelled Replay | Free-text and voice parsing; translation of a new plan |
| Rule checks, quantities, budget optimiser, scheduler, due dates (pure code) | Weather risk (Open-Meteo) |
| Checklist ticks, CSV, `.ics` and PDF export | Embedding-based retrieval (keyword search still works) |

## 14. How it was built

The whole app was built on 9 December 2026 inside the event window, by one person directing Claude Code.

**Specs first.** Before writing code, the problem was turned into four specs: a master spec (product, rules, shared contract, git rules, time plan) and one spec per part. They are in [`specs/`](specs/). If a part spec disagreed with the master spec, the master spec won.

**Three parallel Claude Code sessions on one branch.** The event allows only one branch, so instead of feature branches, each session owned a set of folders and committed only those paths. A fourth session (session 0) set up the foundation and later wrote the documentation.

| Session | Part | Owns |
|---|---|---|
| 0 | Foundation and documentation | scaffold, `package.json`, configs, `lib/contracts`, `scripts/`, `README.md`, `PROMPTS.md`, `docs/` |
| A | Experience | `app/layout.tsx`, `app/globals.css`, `app/(site)/**`, `components/**`, `lib/i18n/**`, `lib/client/**`, `lib/a11y/**`, `public/**` |
| B | Platform | `app/api/**`, `lib/engine/**`, `lib/tools/**` |
| C | Intelligence | `lib/agents/**`, `lib/llm/**`, `lib/knowledge/**` |

How the parallel work stayed safe:

- **Contract first.** Session 0 wrote every shared type as a zod schema, plus working stubs for the engine and the agents and a realistic recorded run as a fixture. The app compiled and streamed a demo run before any part was built, so A could build the UI against the fixture while B and C replaced the stubs.
- **No shared-file edits.** Sessions could not install packages or edit `lib/contracts`; they wrote requests in their `STATUS.md` and the participant applied them between phases.
- **Never a broken build.** Each session ran the typecheck before every commit, because all three shared one dev server.
- **Git guard rails.** Every prompt began with the same git rules (only `main`, commit only your paths, never `git add -A`, only the participant pushes). A pre-push hook rejected any other branch, a repository above 8 MB, or anything that looked like a key.

**Build plan (IST)**

| Time | Phase | What |
|---|---|---|
| 09:00 | — | Problem statement released |
| 09:35–09:55 | Step 0 | Repository, scaffold, every dependency in one install, contracts, stubs, scripts, hooks |
| 09:55–11:00 | Phase 1 | Vertical slice: a real plan streams end to end into the Agent Room |
| 11:00 | — | First push and first Vercel deploy |
| 11:00–12:00 | Phase 2 | Rest of P0, then P1 |
| 12:00 | — | Feature freeze |
| 12:00–12:30 | Phase 3a | Fixes, polish, accessibility and language pass, tests, eval |
| 12:30–12:45 | Phase 3b | README, PROMPTS.md, final deploy, LinkedIn post |

Every prompt sent to every session is logged with its intent, outcome and follow-ups in [docs/PROMPT_LOG.md](docs/PROMPT_LOG.md).

## 15. Key prompts

The prompts are layered. [PROMPTS.md](PROMPTS.md) is a two-minute guide with excerpts and real before/after iterations.

| Layer | Files | Purpose |
|---|---|---|
| 1. Specs | [`specs/00_MASTER_SPEC.md`](specs/00_MASTER_SPEC.md), [`01_SPEC_WEB.md`](specs/01_SPEC_WEB.md), [`02_SPEC_API.md`](specs/02_SPEC_API.md), [`03_SPEC_AI.md`](specs/03_SPEC_AI.md) | What to build, the shared contract, acceptance criteria per part |
| 2. Phase prompts | [`prompts/PROMPT_1.md`](prompts/PROMPT_1.md), [`PROMPT_2.md`](prompts/PROMPT_2.md), [`PROMPT_3.md`](prompts/PROMPT_3.md) | The exact text pasted into each Claude Code session, phase by phase |
| 3. Agent system prompts | [`lib/agents/prompts/*.md`](lib/agents/prompts/) | One versioned prompt per agent node, loaded at runtime |
| Change history | [`lib/agents/prompts/CHANGELOG.md`](lib/agents/prompts/CHANGELOG.md), [`docs/PROMPT_LOG.md`](docs/PROMPT_LOG.md) | Each prompt revision with the edge case that caused it and the result before and after |

**Excerpt from a phase prompt** (Block C, phase 1, the instruction that keeps the code honest about library versions):

```text
1. Before writing code, open the installed type definitions of @langchain/langgraph,
   @langchain/google-genai and @langchain/groq and note in lib/agents/STATUS.md the
   exact APIs you will use: StateGraph/Annotation, conditional edges,
   config.configurable, withStructuredOutput options per provider, usage metadata.
```

**Excerpt from the AI spec** (why the first draft is not pre-fixed):

```text
Draft mode (round 1): the model writes the schedule with explicit times and the budget
with explicit amounts. Do not pre-run the scheduler or the optimiser on round 1; the
draft must be the model's own work so the review is real.
```

**Structure of every agent system prompt.** Each file starts with a header, then the same five sections in the same order:

```text
version: 1
role: Devil's Advocate — independent reviewer
output: Review (lib/contracts)

Role       one paragraph, in character
Inputs     what the node receives
Output     every field of the schema, explained in words
Rules      shared rules + role-specific rules
Example    one short good example
```

Shared rules across all agents: use only the given inputs and playbook; never invent prices or present guesses as facts; whole rupees; 24-hour `HH:mm` times; keep an item's ID when changing it; state assumptions; on-screen messages under 15 words with no hidden reasoning; answer in English (translation happens afterwards).

Agent prompt files: `guard.md`, `mastermind.md`, `workhorse-schedule.md`, `workhorse-budget.md`, `workhorse-checklist.md`, `workhorse-risks.md`, `devils-advocate.md`, `replan.md`, `parser.md`, `translator.md`.

## 16. AI tools used

### To build the project

| Tool | How it was used |
|---|---|
| Claude (Anthropic) | Turned the problem statement into the master spec, the three part specs and the phase prompts |
| Claude Code | Four sessions in one checkout: session 0 for the foundation and documentation, sessions A, B and C building the web experience, the platform and the agents in parallel, each restricted to its own folders |

### Inside the product

| Tool | How the product uses it |
|---|---|
| **Gemini** (Google AI Studio) | Mastermind's brief, Devil's Advocate's review, parsing free text and voice, translation to Hindi and Telugu, retrieval embeddings |
| **Groq** | Workhorse's drafts and revisions; fallback for every Gemini role |
| **LangGraph.js** | The agent graph: nodes, the conditional send-back edge, shared state across rounds |
| **javascript-lp-solver** | The budget split as a linear programme |
| **graphology** | The task dependency graph, cycle detection and critical path |
| **MiniSearch** | Keyword retrieval over playbooks and guides, merged with embedding search |
| **Open-Meteo** | City geocoding and the rain and temperature forecast for the event date |
| **Web Speech API** | Voice input and read-aloud in the browser |

## 17. Limitations

- **Costs are planning estimates, not quotes.** Per-guest ranges in the playbooks are rules of thumb for Indian cities. They are useful for splitting a budget sensibly, but real vendor prices vary by city, season and vendor.
- **Weather is only as far ahead as the forecast.** For events beyond Open-Meteo's forecast range the app says the forecast is not available yet instead of guessing.
- **Free tiers set the pace.** Gemini and Groq free quotas limit how many plans can run per minute. The rate limit is in memory per server instance, so it is a best effort, not a guarantee.
- **Three rounds at most.** If problems remain after round 3, the plan is marked "Approved with caveats" and the open issues are listed, rather than looping forever.
- **The LLM review can miss things.** The rule checks are exhaustive for what they cover; the review of safety, permissions and missing items is a model's judgement and should be read as a second opinion.
- **Translations are machine-made.** Hindi and Telugu plan content is translated by a model and the interface strings were written with AI help; neither has had a review by a native-speaker editor.
- **Permissions are prompts, not legal advice.** When the plan says a police or fire permission may be needed, that is a reminder to check with the local authority.
- **No accounts and no saved plans.** A plan lives in the open tab; export it (PDF, CSV, `.ics`) to keep it. Checklist ticks are saved in one browser only and do not sync between devices.

## 18. Repository structure

```text
trivega-sutra/                               one branch: main
├── README.md                                this file
├── PROMPTS.md                               two-minute prompt guide for judges
├── specs/
│   ├── 00_MASTER_SPEC.md                    product, rules, contract, git rules, time plan
│   ├── 01_SPEC_WEB.md                       session A: experience
│   ├── 02_SPEC_API.md                       session B: routes, engine, tools
│   └── 03_SPEC_AI.md                        session C: agents, models, knowledge
├── prompts/
│   ├── PROMPT_1.md                          step 0 + phase 1 blocks
│   ├── PROMPT_2.md                          phase 2 blocks
│   └── PROMPT_3.md                          phase 3 blocks
├── docs/
│   ├── PROMPT_LOG.md                        every prompt sent, with outcome
│   ├── DECISIONS.md                         decisions log
│   ├── ARCHITECTURE.md                      diagrams, event flow, folder owners
│   └── screenshots/                         compressed WebP screenshots
├── scripts/                                 check-branches · check-size · check-secrets · smoke
├── app/
│   ├── layout.tsx, globals.css              fonts, tokens, shell
│   ├── (site)/                              landing story · /plan · /how-it-works
│   └── api/                                 health · plan · replan · parse · translate
├── components/                              Agent Room, plan tabs, form, a11y panel, shadcn/ui
├── lib/
│   ├── contracts/                           zod schemas, types, fixtures (shared by all parts)
│   ├── engine/                              checks, health, quantities, budget LP, schedule,
│   │                                        due dates, diff, export (pure TS, unit-tested)
│   ├── tools/                               Open-Meteo weather, fetch with timeout and retry
│   ├── agents/
│   │   ├── graph.ts                         the LangGraph state graph
│   │   ├── prompts/                         versioned system prompts + CHANGELOG.md
│   │   ├── recordings/                      recorded real runs for Replay mode
│   │   ├── eval/                            golden.json, run.ts, REPORT.md
│   │   └── scripts/                         try.ts, record.ts
│   ├── llm/                                 Gemini and Groq clients, structured(), fallback, cache
│   ├── knowledge/                           playbooks/*.json, guides/*.md, embeddings.json, search
│   ├── i18n/                                en · hi · te dictionaries and provider
│   ├── a11y/                                accessibility settings store
│   └── client/                              NDJSON stream client, run store, mock replay
├── public/
├── .env.example                             every variable name, no keys
└── package.json
```

**Ground rules for contributions**
- No number shown to the user may come from a language model.
- Every estimate carries its "planning estimate" label and its rule.
- Every interface string goes through `t()` in all three languages.
- Every chart has a text table; every colour has an icon and a label.
- No keys in the repository, ever.

**Credits**
- Weather and geocoding: [Open-Meteo](https://open-meteo.com) (free, no key).
- Fonts: Google Fonts (Instrument Serif, Inter Tight, Space Mono, Noto Sans Devanagari, Noto Sans Telugu, Atkinson Hyperlegible), under the SIL Open Font License.
- UI components: [shadcn/ui](https://ui.shadcn.com) on Radix primitives.

## 19. Future scope

**None of the following is built.** These are the next steps if the project continues.

| What | Why it matters |
|---|---|
| **Edit-and-recheck** | Drag a schedule slot or change a budget line and have the engine re-check instantly, with Devil's Advocate flagging new issues |
| **Generated documents** | Invitation text, a volunteer briefing and a permission letter drafted from the approved plan |
| **Vendor quotes** | Replace planning estimates with real quotes the organiser enters, and re-optimise the budget around them |
| **RSVP and check-in** | Let the guest count update itself from real responses and trigger a replan |
| **Event-day mode** | A live run sheet that shows what is due now and who owns it |
| **Shared plans** | Optional sign-in so a committee can work on the same plan from several phones |

### Better planning
- More playbooks: sports day, cultural night, alumni meet, religious and community events.
- City-specific cost ranges and permission rules.
- Native-speaker review of the Hindi and Telugu strings, then more languages (Tamil, Kannada, Marathi, Bengali).

### Better checking
- More rule checks: vendor lead times as hard deadlines, crowd density per square metre when the venue size is known.
- A reviewer that compares the plan with the organiser's previous events.

---

Built solo for **PromptWars x Syntax Squad** (Hack2skill), 9 December 2026.

*त्रिवेग सूत्र — three minds in motion, one vision in perfection.*

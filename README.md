<div align="center">

# TRIVEGA SUTRA — त्रिवेग सूत्र · త్రివేగ సూత్ర

### _Three minds in motion, one vision in perfection._

**"The Intelligence Behind Every Event": an AI event planner in which three agents plan, check and fix a schedule, a budget split and a checklist, and every number on screen is computed in code**

**PromptWars x Syntax Squad (Hack2skill) · "The Agent Trio — AI Event Planner" · built solo on 9 December 2026**

[**▶ Live app**](https://trivega-sutra.vercel.app/) · [**LinkedIn post**](https://www.linkedin.com/posts/vidur-bandaru_promptwars-syntaxsquad-hack2skill-ugcPost-7536301533492084736-p97H/) · [**How the agents work**](#4-how-the-three-agents-work) · [**Measured results**](#6-measured-results) · [**Run it**](#11-run-it-locally) · [**90-second demo**](#12-demo-walkthrough) · [**Screenshots**](#9-screenshots) · [**Prompts guide**](PROMPTS.md) · [**Prompt log**](docs/PROMPT_LOG.md) · [**Master spec**](specs/00_MASTER_SPEC.md)

![Web](https://img.shields.io/badge/Web-Next.js_App_Router-000000?logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Agents](https://img.shields.io/badge/Agents-LangGraph.js-1C3C43)
![Models](https://img.shields.io/badge/Models-Gemini_%2B_Groq-6E7BFF)
![Engine](https://img.shields.io/badge/Engine-LP_solver_%C2%B7_critical_path-F2A33A)
![Analytics](https://img.shields.io/badge/Analytics-Monte_Carlo_%C2%B7_sensitivity-B07CF2)
![Tests](https://img.shields.io/badge/Tests-341_passing-2FB67C)
![Data Lab](https://img.shields.io/badge/Data_Lab-32_models-B07CF2)
![Ops Desk](https://img.shields.io/badge/Ops_Desk-13_tools-F2A33A)
![Security](https://img.shields.io/badge/Security-CSP_%C2%B7_HSTS_%C2%B7_server--only_keys-1C3C43)
![Languages](https://img.shields.io/badge/Languages-English_%C2%B7_Hindi_%C2%B7_Telugu-2FB67C)
![Accessibility](https://img.shields.io/badge/Accessibility-WCAG_2.2_AA_target-E5484D)
![Hosting](https://img.shields.io/badge/Hosting-Vercel-000000?logo=vercel&logoColor=white)
![Cost](https://img.shields.io/badge/Cost-%E2%82%B90_%28free_tiers_only%29-brightgreen)

</div>

You enter the event type, date, budget and number of guests. Three AI agents then plan the event on screen:

- **Mastermind** breaks the job into four steps and assigns them.
- **Workhorse** drafts the schedule, the budget split, the checklist and the risks.
- **Devil's Advocate** checks every number in code, reviews the risks on a different model family, and sends faulty work back with the evidence.

Workhorse fixes it and Devil's Advocate checks again, for up to three rounds. What you get is a plan that has been checked:

- a timed schedule with setup and teardown;
- a budget that adds up to the rupee;
- a checklist with computed due dates;
- quantities for food, water, chairs and volunteers;
- a risk list that includes the real weather forecast.

Around the agents there are six pages that need no AI at all. Insights, Live, Suite, the Ops Desk and the Data Lab open on a clearly labelled **sample plan**, with a switch to your own:

- an **instant what-if simulator** that answers as you drag a slider;
- an **Insights** dashboard with Monte Carlo budget risk, sensitivity, workload and critical-path analysis;
- a **live event recovery** page for the event day: report "catering is 45 minutes late", see what it knocks on, compare validated recovery options, approve one, and tell the people affected;
- an **Event Intelligence Suite** of 24 tools around one plan: readiness score, AutoPilot, check-in queue, vendor scores, a concierge and more;
- an **Operations Desk** of 13 tools for the team running the event: a plan feasibility validator, prioritised reminders, department briefings, change impact, contract and meeting-note reading, a conflicting-instructions detector, sponsor fulfilment, a decision log and a handover report;
- a **Data Lab** of 32 data-science models: attendance prediction, queueing, budget-risk simulation, vendor reliability, critical-path risk and more.

The whole app works in English, हिन्दी and తెలుగు.

---

## Deliverables

> [!IMPORTANT]
> **PromptWars x Syntax Squad deliverables.** Start with the live app; the sample chips on `/plan` run a full plan in under a minute.
>
> | | Deliverable | What it is | Open it |
> |---|---|---|---|
> | 🌐 | **Live app** | The deployed web app on Vercel | [**trivega-sutra.vercel.app**](https://trivega-sutra.vercel.app/) |
> | 💼 | **LinkedIn post** | The public write-up of the project | [**LinkedIn post**](https://www.linkedin.com/posts/vidur-bandaru_promptwars-syntaxsquad-hack2skill-ugcPost-7536301533492084736-p97H/) |
> | 💻 | **Source code** | This repository: one branch, `main` | [**github.com/Vidur-2007/TrivegaSutra**](https://github.com/Vidur-2007/TrivegaSutra) |
> | 🧭 | **Prompts** | A guide for judges, and every prompt sent to every build session, with outcomes | [PROMPTS.md](PROMPTS.md) · [docs/PROMPT_LOG.md](docs/PROMPT_LOG.md) · [prompts/](prompts/) · [specs/](specs/) |
> | 🖼️ | **Screenshots** | Every page, from the production build | [Screenshots](#9-screenshots) |
> | 🏗️ | **Architecture notes** | Diagrams, event flow, folder owners | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) |
> | 📊 | **Agent evaluation** | The golden-set run with real models | [lib/agents/eval/REPORT.md](lib/agents/eval/REPORT.md) |
> | 🛡️ | **Security and quality** | Keys, headers, validation, rate limits; the measured checks | [SECURITY.md](SECURITY.md) · [docs/QUALITY.md](docs/QUALITY.md) · [CONTRIBUTING.md](CONTRIBUTING.md) |

---

## The challenge: brief, requirements and real-world uses

**Problem statement (PromptWars x Syntax Squad): _The Agent Trio — AI Event Planner._**

> Organising an event, whether it's a college fest, workshop or birthday party, means deciding the schedule, splitting a limited budget and keeping track of many small tasks. Doing this by hand takes time, and problems like overspending, clashing timings or forgotten items often show up too late. A single AI can draft a plan quickly, but it may not catch its own mistakes.
>
> Your challenge is to build and deploy an AI Event Planner web app where the user enters the event type, date, budget and number of guests, and three AI agents work as a team to create a schedule, budget split and checklist:
> - Mastermind: breaks the task into steps and assigns them
> - Workhorse: completes each step
> - Devil's Advocate: checks for mistakes and risks, and sends work back to be fixed
>
> The goal is a plan that is practical, checked and ready to use.

### What the brief asks for, and where TRIVEGA SUTRA does it

| # | The brief asks for | How TRIVEGA SUTRA does it | See it in | Code |
|---|---|---|---|---|
| 1 | **User enters event type, date, budget, guests** | An event form with large type cards, sample chips and live ₹ lakh formatting. A "Describe it instead" box fills the form from typed or spoken text in English, Hindi or Telugu | `/plan` | `app/(site)/plan`, `/api/parse` |
| 2 | **Mastermind breaks the task into steps and assigns them** | A brief with objectives, constraints and assumptions, then four steps (schedule, budget, checklist, risks) with dependencies, each assigned to Workhorse | Agent Room | `lib/agents/graph.ts` → `mastermind` |
| 3 | **Workhorse completes each step** | Schedule, budget split, checklist and risks drafted as structured data. On revision it calls the deterministic scheduler, the budget optimiser and the due-date engine | Agent Room, plan tabs | `lib/agents/graph.ts` → `workhorse`, `lib/engine` |
| 4 | **Devil's Advocate checks for mistakes and risks** | 24 rule checks in code, an LLM review on a different model family, a real weather check, and a health score | Agent Room | `lib/engine/checks.ts`, `lib/agents/graph.ts` → `devils_advocate` |
| 5 | **Sends work back to be fixed** | Blocker and major objections go back to Workhorse with evidence; only the failing steps rerun; at most 3 rounds. Each fix is linked to the objection it resolves | Agent Room (red cards turn green) | conditional edge in `lib/agents/graph.ts` |
| 6 | **Schedule, budget split and checklist** | Plan tabs: Schedule, Budget, Checklist, plus Risks, Quantities, Accessibility and Changes | `/plan` | `components/plan` |
| 7 | **Practical, checked, ready to use** | A tickable checklist saved in the browser; PDF, CSV and calendar `.ics` exports; what-if replanning; the instant simulator; the Insights dashboard; live recovery on the event day; the Intelligence Suite; the Operations Desk; the Data Lab | `/plan`, `/simulator`, `/insights`, `/live`, `/suite`, `/ops`, `/lab` | `lib/engine/export.ts`, `lib/analytics`, `lib/recovery`, `lib/intel`, `lib/ops`, `lib/datasci` |
| 8 | **Built and deployed** | One Next.js app on one Vercel project | [trivega-sutra.vercel.app](https://trivega-sutra.vercel.app/) | — |

### Event constraints we built to

| Constraint | How it is met |
|---|---|
| Free APIs only, no paid services | Gemini (Google AI Studio free key), Groq free tier, Open-Meteo (no key), browser Web Speech API |
| Mobile responsive, Chrome and Edge | Mobile-first layout, checked at 360 and 375 px in headless Chrome; a bottom tab bar on phones |
| Public repo, one branch, under 10 MB, no secrets | `scripts/check-branches.sh`, `scripts/check-size.sh` (fails above 8 MB; `.git` is about 5 MB), `scripts/check-secrets.sh`, all run by a pre-push hook |
| No pre-built project code or templates | Scaffolded with the official `create-next-app` and `shadcn init` commands; everything else written during the event |

### Submission requirements

| Requirement | Status |
|---|---|
| **Deployed web app** | ✅ [trivega-sutra.vercel.app](https://trivega-sutra.vercel.app/) |
| **Public GitHub repository, one branch** | ✅ [Vidur-2007/TrivegaSutra](https://github.com/Vidur-2007/TrivegaSutra), branch `main` only, checked by a pre-push hook |
| **LinkedIn post** | ✅ [Posted](https://www.linkedin.com/posts/vidur-bandaru_promptwars-syntaxsquad-hack2skill-ugcPost-7536301533492084736-p97H/) |
| **Prompts and process** | ✅ [specs/](specs/), [prompts/](prompts/), [docs/PROMPT_LOG.md](docs/PROMPT_LOG.md), agent prompts in [lib/agents/prompts/](lib/agents/prompts/) with a [CHANGELOG](lib/agents/prompts/CHANGELOG.md) |
| **Free tiers only** | ✅ ₹0 to run: Gemini and Groq free keys, Open-Meteo, Vercel Hobby |
| **Tested** | ✅ 294 automated tests in 37 files, plus a golden-set evaluation of the agents with real models ([results](#6-measured-results)), and a CI workflow on every push to `main` |

### Real-world uses

| Who | How they would use TRIVEGA SUTRA |
|---|---|
| **College fest committees** | Plan a 500-guest fest with a stage schedule, a budget that adds up, permissions reminders and a volunteer count, then share the checklist as a CSV or a calendar file |
| **Workshop and conference organisers** | Get a timed agenda with breaks, setup and teardown, catering sized to the guest count, and a task list with due dates worked back from the event day |
| **Families planning a birthday or a wedding function** | Describe the event in Hindi or Telugu by voice, and get the plan in the same language |
| **Anyone with a fixed budget** | See in the simulator whether a guest count fits before planning; the app says "infeasible" and offers options instead of inventing a plan that cannot work |
| **The organising team on the day** | When the caterer is late or a speaker cancels, see which programme items, tasks and people are affected, pick a recovery that passes every check, and send each owner their new times |
| **Treasurers and faculty advisors** | Read the Insights page: the chance the event goes over budget, which category drives the uncertainty, and how concentrated the spending is |
| **Organisers who keep records** | Paste registrations, vendor history, expenses or feedback into the Data Lab and get forecasts, anomaly flags and reliability scores, with every assumption labelled |
| **Organisers of inclusive events** | State wheelchair users, hearing or visual support and a quiet room; the plan adds seats, tasks and budget lines, and four rule checks fail if a need is missed |

---

## Team

**Built solo by Vidur Bandaru**, directing four Claude Code sessions in parallel in one checkout on one branch.

| Session | Part | Owns |
|---|---|---|
| **0** | Foundation and documentation | scaffold, `package.json`, configs, `lib/contracts`, `scripts/`, `README.md`, `docs/` |
| **A** | Experience (web) | `app/layout.tsx`, `app/globals.css`, `app/(site)/**`, `components/**`, `lib/i18n/**`, `lib/client/**`, `lib/a11y/**`, `public/**`, and later the guided tour and the Data Lab (`app/(site)/lab/**`, `components/lab/**`, `lib/datasci/**`) |
| **B** | Platform (API, engine, tools, simulator, analytics) | `app/api/**`, `lib/engine/**`, `lib/tools/**`, and later `app/(site)/simulator/**`, `components/simulator/**`, `app/(site)/insights/**`, `components/insights/**`, `lib/analytics/**`, `app/(site)/live/**`, `components/live/**`, `lib/recovery/**`, `app/(site)/suite/**`, `components/suite/**`, `lib/intel/**` |
| **C** | Intelligence (agents) | `lib/agents/**`, `lib/llm/**`, `lib/knowledge/**`, and later the repository quality pass (`next.config.ts` security headers, `tsconfig.json`, `.github/workflows/ci.yml`, `SECURITY.md`, `CONTRIBUTING.md`) |

Each session built against one shared contract (`lib/contracts`) with working stubs and a recorded fixture run, so nobody waited on anybody. See [How it was built](#15-how-it-was-built).

---

## Table of contents

**Start here:** [The challenge: brief, requirements and real-world uses](#the-challenge-brief-requirements-and-real-world-uses)

1. [The problem](#1-the-problem)
2. [Our approach](#2-our-approach)
3. [Features](#3-features)
4. [How the three agents work](#4-how-the-three-agents-work)
5. [How the numbers are computed](#5-how-the-numbers-are-computed)
6. [Measured results](#6-measured-results)
7. [Architecture](#7-architecture)
8. [Tech stack](#8-tech-stack)
9. [Screenshots](#9-screenshots)
10. [Pages](#10-pages)
11. [Run it locally](#11-run-it-locally)
12. [Demo walkthrough](#12-demo-walkthrough)
13. [Languages and accessibility](#13-languages-and-accessibility)
14. [Privacy, safety and responsible AI](#14-privacy-safety-and-responsible-ai)
15. [How it was built](#15-how-it-was-built)
16. [Key prompts](#16-key-prompts)
17. [AI tools used](#17-ai-tools-used)
18. [Limitations](#18-limitations)
19. [Repository structure](#19-repository-structure)
20. [Future scope](#20-future-scope)

---

## 1. The problem

Organising an event means many small decisions that depend on each other. Mistakes show up late, when they are expensive to fix:

- **Everything depends on everything.** A college fest for 500 people involves a stage schedule, catering, sound, permissions, volunteers, first aid and cleanup. Moving one slot changes the catering time; adding guests changes the food, water, chairs and volunteers.
- **Mistakes surface late.** Two stage slots overlap, the budget lines add up to more than the budget, nobody books setup time before the doors open, the water order is sized for 300 guests.
- **A single language model checks its own homework.** It can write a plausible plan in seconds, but it adds up numbers badly, does not reliably notice its own overlaps or overspends, and tends to approve its own draft.
- **Budgets are guesses.** "Will ₹2,00,000 be enough for 500 people?" is usually answered by gut feel, with no idea of the minimum, the typical cost, or the chance of going over.
- **Guests with disabilities are planned for last**, if at all: no ramp check, no reserved seating, no captions.
- **Most planning tools are English-only**, which leaves out many organisers of college, community and family events in Telangana and Andhra Pradesh, and across the Hindi-speaking states.

A useful planner has to split the work, check every number with something that cannot share the drafter's blind spots, fix only what is broken, say honestly when a budget cannot work, and speak the organiser's language.

---

## 2. Our approach

TRIVEGA SUTRA runs **one loop, end to end: Guard → Plan → Draft → Check → Fix → Finalise**, and surrounds it with tools that need no AI.

| Step | Agent | What happens | Output |
|---|---|---|---|
| 1 | **Guard** (code, plus a fast model only for suspicious text) | Code rejects past dates, end-before-start, zero guests or budget, and known prompt-injection patterns; a fast model screens free text only when it looks suspicious | A clean `EventInput` or a helpful error |
| 2 | **Mastermind** | Retrieves the event playbook and guides, gets budget per guest and quantities computed in code, writes a brief, splits the job into four steps with dependencies | `MastermindBrief`, four `step.assigned` events |
| 3 | **Workhorse** | Drafts schedule and risks in parallel, then budget and checklist in parallel (they read the schedule). Round 1 is the model's own work | Draft schedule, budget, checklist, risks |
| 4 | **Devil's Advocate** | Runs 24 rule checks in code, fetches the weather for outdoor events, runs an LLM review on a different model family, computes a health score | `Review` with objections and evidence |
| 5 | **Loop** | Blocker and major objections go back. Workhorse reruns only the failing steps, using the scheduler, the budget optimiser and the due-date engine. Up to 3 rounds | Revised plan, each fix linked to its objection |
| 6 | **Finalise and translate** | Status set to approved, approved with caveats, or infeasible with options. Text fields translated; numbers and IDs never touched | `Plan` in the chosen language |

Seven principles drove every decision:

1. **No language model does arithmetic that reaches the user.** Totals, overlaps, quantities, due dates, probabilities and the health score are computed in code. The models plan, reason, explain and translate.
2. **No planted mistakes.** The objections on screen are real problems found in real drafts. If a draft is clean, Devil's Advocate says so and still reviews the risks.
3. **Every number is real or labelled.** Quantities and cost ranges come from playbooks of planning rules of thumb and carry the label "planning estimate". Weather comes from Open-Meteo. Assumptions (such as the no-show rate in the Monte Carlo simulation) are labelled as assumptions. Nothing is presented as an official standard or a quote.
4. **The reviewer runs on a different model family from the drafter.** Workhorse drafts on Groq; Devil's Advocate reviews on Gemini.
5. **Only failing work is redone.** A budget objection does not trigger a new schedule.
6. **Infeasible means infeasible.** If ₹20,000 cannot feed 500 guests, the app says so and offers options computed in code, not a fake plan.
7. **Usable by everyone.** Three languages, a full accessibility panel, and plans that account for guests with disabilities.

---

## 3. Features

P0 items are the core the brief requires. P1 items are the additions built on top. **Extra** items were added in the last hour, after the main features were done.

<details open>
<summary><b>Input (session A, <code>/plan</code>)</b></summary>

- **Event type as large cards:** college fest, workshop, birthday, conference, wedding, corporate, custom (P0).
- **Date, start and end time, days (1 to 3), budget in ₹** with live lakh formatting and a "₹ per guest" hint, and the **guest count** (P0).
- **Optional details:** city, venue type (indoor, outdoor, mixed) and preferences (P0).
- **An always-visible accessibility section:** wheelchair users, hearing support, visual support, quiet room, notes (P0).
- **Sample chips:** "College fest · 500 · ₹2,00,000", "Workshop · 60 · ₹25,000", "Birthday · 30 · ₹15,000", with dates set relative to today (P0).
- **"Describe it instead":** free text or voice in English, Hindi or Telugu fills the form, highlights what it filled and lists what is missing (P1).

</details>

<details open>
<summary><b>Agent Room, live (sessions A and C)</b></summary>

- **Three agent avatars**; the active one pulses (P0).
- **Agent graph:** Mastermind → Workhorse (Schedule, Budget, Checklist, Risks) → Devil's Advocate → back to Workhorse, labelled with the round → Approved. A dot travels along the back-edge on each send-back (P0).
- **Conversation feed** with tool calls as small chips ("schedule.place · 14 slots · 12 ms") and the retrieved playbooks (P0).
- **Objection cards** in red with severity, evidence and the suggested fix; each turns green with "Fixed in round 2" when its fix arrives (P0).
- **Health score (0–100) per round** with the full list of checks passed and failed (P1).
- **Round counter, elapsed time, and a metrics strip** at the end: LLM calls, tool calls, models used, fallbacks (P0).
- **Spoken progress for screen readers:** "Devil's Advocate found 3 problems. Workhorse is fixing them." (P0).

</details>

<details open>
<summary><b>Plan tabs (session A)</b></summary>

| Tab | What it shows |
|---|---|
| **Schedule** | A timeline with one lane per space, blocks by kind (setup, activity, meal, break, ceremony, teardown), setup and teardown hatched, "Why?" on every block, and a list view for small screens and screen readers |
| **Budget** | A donut chart and a table: category, amount, % of total, per guest, "Why?"; contingency highlighted; total against budget |
| **Checklist** | Tasks grouped by due week (T-21, T-14, T-7, T-1, event day), owner role, priority, computed due date, dependency hint, checkbox, progress bar, filters; ticks saved in the browser |
| **Risks** | A severity × likelihood matrix and a list, each with a mitigation and a source badge: Rule, AI review or Weather |
| **Quantities** | Food portions, water, chairs, tables, volunteers, first-aid kits, dustbins, accessible seats, each labelled "planning estimate" with the rule used |
| **Accessibility** | What the plan does for the stated needs: seats, tasks, budget lines, and the accessibility checks passed |
| **Changes** | A version diff from the first draft to the final plan; each change linked to the objection that caused it |

</details>

<details open>
<summary><b>After the plan (sessions A and B)</b></summary>

- **Status banner** (P0):
  - Approved;
  - Approved with caveats;
  - Infeasible, with option buttons ("Reduce to N guests", "Increase budget to ₹X") that start a replan.
- **What-if replanning:** change guests, budget or date, or mark "A vendor cancels". Only the affected steps rerun and the diff shows what moved (P1).
- **Exports** (P1):
  - PDF (A4 print layout);
  - checklist CSV (UTF-8 with BOM, so Excel shows Hindi and Telugu correctly, and a guard against spreadsheet formulas);
  - calendar `.ics` (RFC 5545) with the event and one entry per task deadline.
- **"Why?"** on every schedule slot, budget line and task (P1).
- **Real weather risk** for outdoor and mixed events from the Open-Meteo forecast (P1).
- **Provider fallback:** Gemini and Groq back each other up. A clearly labelled Replay of a recorded real run plays when no API key is configured or `ENGINE_MODE=replay` (P1).
- **Copy summary**, and read the current tab aloud.

</details>

<details open>
<summary><b>Instant what-if simulator (Extra, session B, <code>/simulator</code>)</b></summary>

No model calls: the playbooks are loaded on the server, and the browser computes everything with `lib/engine` on every change.

- **Controls:**
  - event type;
  - a guests slider (10–3,000) with a number box;
  - a budget box with ₹ lakh formatting;
  - an hours slider and the venue type;
  - a wheelchair-users stepper.
- **Live outputs, with no button to press:**
  - a feasibility meter: "Fits" or "Short by ₹X";
  - the per-guest cost and the minimum budget for these guests;
  - a budget donut with an accessible table;
  - quantity cards labelled "planning estimate";
  - a budget curve (minimum and typical budget against guest count, with your point marked) and its table;
  - savings suggestions in ₹, each computed from playbook numbers.
- **"Plan this with the three agents"** links to `/plan` with the simulator's values as query parameters.
- **Accessibility:** a spoken summary for screen readers ("500 guests fit in ₹2,00,000 with ₹10,000 contingency."), status shown with an icon and text, reduced motion respected, and its own English, Hindi and Telugu strings.

</details>

<details open>
<summary><b>Insights dashboard (Extra, session B, <code>/insights</code>)</b></summary>

No model calls. It opens on a clearly labelled **Sample** plan; a bar at the top offers **Use my plan** (the plan, run events and metrics from the run you just watched in this tab) and **Plan a real event**.

- **KPI tiles** with a "Why?" popover for each formula:
  - per-guest cost;
  - overspend probability;
  - P90 cost;
  - health score;
  - fix rate.
- **"Will it fit the budget?":**
  - a Monte Carlo histogram of 2,000 simulated events;
  - lines for the budget and for the budget minus contingency, and P10/P50/P90 markers;
  - the result in words, for example "In 2,000 simulated events, 7 % cost more than ₹2,00,000".
- **A tornado chart** of what drives the uncertainty ("Catering drives most of the uncertainty").
- **Budget concentration:** the Herfindahl index and the share of the top three categories.
- **Per-guest cost** placed within the playbook's minimum–maximum range.
- **Schedule use:** the share of the event window that is scheduled, idle gaps and the longest block.
- **Workload heat map** (weeks × owner roles), the **critical path** and the **slack per task**.
- **A risk matrix** with scores.
- **Agent analytics:**
  - the health score by round;
  - objections by round, category and source (rule check or AI review);
  - time per agent, the models used and fallbacks.
- **A Methods section:** one plain paragraph per method, the assumptions, the seed, and "planning estimates, not quotes".

</details>

<details open>
<summary><b>Live event impact and recovery (Extra, session B, <code>/live</code>)</b></summary>

_"When one thing goes wrong, the entire plan adapts."_ No model calls: the recovery engine (`lib/recovery`) runs in the browser. It opens on a clearly labelled **Sample** plan; **Use my plan** switches to the plan you just made (and clears any incident in progress, since it belonged to the other plan).

- **Event live mode:** the day's programme with the time now and a status for every item: planned, in progress, done, delayed, blocked or cancelled. Items already done or in progress are never moved.
- **Report an incident:** pick the item, choose "delayed" (with the minutes) or "cancelled", and add a note ("Catering van stuck in traffic").
- **Mastermind · impact analysis** traces the incident through the plan and draws it as an impact graph (Incident → Programme → Tasks → People):
  - items later in the same space that must move, and by how many minutes;
  - owners now needed in two places at once;
  - programme items a delayed meal now clashes with ("guests must choose");
  - event-day tasks for the same owner or vendor, and the tasks that depend on them in the task graph;
  - whether the day will run past the planned close.
- **Workhorse · recovery options**, each re-timed by the engine's scheduler:
  - **Delay:** shift the item and cascade only as far as needed; shorten it (or, for a meal, serve in batches) to hold the afternoon; or bring in a backup vendor, paid from contingency at the playbook minimum per guest (a planning estimate).
  - **Cancellation:** close the gap and pull later items forward; keep the slot as free time; or bring in a backup.
- **Devil's Advocate · validation:** every option goes through the same 24 rule checks, plus hard limits (a backup must fit the contingency; the day may not run an hour past close). New blocker or hard limit → rejected; new major → passes with caveats. A comparison table shows extra cost, how much later the day ends, items moved, guest clash, health before → after and the verdict, and recommends the best passing option.
- **Approve:** the plan becomes a new version, with a list of what changed, and a ready-to-send message for each affected owner role (copy, or share on WhatsApp).
- Example on the sample fest: lunch 45 minutes late at 12:30 → "Serve Lunch in batches over 30 min" is recommended (no cost, nothing else moves, 30 min of overlap with the stage instead of 90); a backup caterer would cost ₹60,000 from a ₹10,000 contingency and is rejected.

</details>

<details open>
<summary><b>Event Intelligence Suite (Extra, partial, session B, <code>/suite</code>)</b></summary>

24 event-intelligence tools around one plan, in partial form, computed in code (`lib/intel`) from the plan, the playbook or what the organiser types in. No AI calls and no invented data; every assumption is labelled. Like Insights and Live, it opens on the labelled sample plan, with **Use my plan** and **Plan a real event**.

| Group | Tools (what works today) |
|---|---|
| Before the event | Readiness score (tasks, vendor confirmations, risk mitigation, rule checks, accessibility); AutoPilot (overdue tasks, blocked dependents, next best actions, escalation, approval-based); Event Twin (attendance slider → quantities, minimum budget, counters, busiest half hour); CrowdFlow and check-in queue (queueing model: wait, peak queue, counters needed; guests per active space every half hour); multi-objective score with your weights; budget leak detector (GST, transport, setup, power, deposits, overtime, last-minute); accessibility intelligence (stated vs covered vs unknown); confidence and evidence for every quantity |
| Vendors | Reliability score from your vendor data (on-time %, cancellations, rating, price); negotiator (target and maximum from the budget line and playbook band, % above target, a ready message); reallocation → live recovery |
| Attendees | Concierge that answers only from the plan; per-space personal schedule; sentiment radar over pasted feedback (topics and alerts); check-in estimate |
| Agents and knowledge | Debate timeline from the reviews; memory graph (related owners, dependencies, budget lines, risks, same-space items); Event DNA lessons from pasted notes of past events; research and tools already in the plan (weather, retrieval, .ics, CSV, PDF, WhatsApp) |
| After the event | Actual vs planned; a Markdown event report; sustainability (food buffer, bottles avoided with refill stations, wet and dry bin pairs); replay and recovery → Agent Room and `/live` |

**Not built yet:** venue maps and layouts, camera crowd density, QR check-in, quotation PDF reading, saved vendor and event history, Pareto comparison of several plans, CO₂ factors, sending email or bookings. The suite's text is in English only.

</details>

<details open>
<summary><b>Data Lab (Extra, session A, <code>/lab</code>)</b></summary>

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

</details>

<details open>
<summary><b>Operations Desk (Extra, session C, <code>/ops</code>)</b></summary>

`/ops` is for the people running the event in the weeks before it. Its 13 tools turn the plan and the organiser's own paperwork into actions: what is impossible, who must act first, what each department needs to know, what the contracts and messages really say, what sponsors are still owed, and a handover anyone can pick up. They are pure functions in [lib/ops](lib/ops):
- no AI calls and no network; everything runs in the browser;
- the page opens on the labelled sample fest, with sample contract, meeting notes, messages and sponsor deals written for it; every box has "Clear to paste your own", and **Use my plan** switches to your plan.

| # | Tool | What it does |
|---:|---|---|
| 1 | Plan feasibility validator | Two items in one space at once, one owner in two places, setup that ends too close to the first activity (under 15 min), items outside event hours, tasks due before what they depend on can finish, tasks due after the event, missing dependencies, guests over venue capacity, budget lines plus contingency over budget |
| 2 | Data quality monitor | Missing venue capacity or city, tasks or items without an owner or due date, zero-amount budget lines, risks without mitigation, guest counts in task titles that disagree with the plan; a 0–100 score |
| 3 | Assumption auditor | Every assumption the plan rests on (from the brief, the quantity estimates, full turnout, outdoor weather), each with the question that would confirm it, ticked off as verified |
| 4 | Risk-based contingency | 3 % base + likelihood × severity ÷ 25 × 4 % per risk + 2 % outdoors + 1 % per extra day, clamped to 3–20 %, compared with the plan's reserve |
| 5 | Priority reminders and bottlenecks | Open tasks ranked by deadline, the number of tasks waiting on each one (transitively), the critical path and priority; tiers: critical, blocking, soon, later |
| 6 | Department briefings | One ready-to-send briefing per owner role: their items on the day, tasks with due dates, the budget lines they manage and the risks to watch |
| 7 | Change impact | Move a schedule item to a new time and see new clashes and exactly who to tell: its owner, the neighbouring items in the same space, food service, the setup crew, and guests if it is on the public programme |
| 8 | Contract obligations and risky clauses | Pulls every promise out of pasted contract text (with time and quantity) as a day-of checklist; flags cancellation penalties, non-refundable advances, open-ended charges, excluded liability, one-sided discretion, full payment upfront and vague delivery; lists what is missing (times, force majeure, refunds, backup). A review aid, not legal advice |
| 9 | Meeting notes to actions | Decisions, action items with owner (a plan role, @name or "Name will…") and due date, and open questions; actions with no owner or date are flagged; decisions can go straight into the decision log |
| 10 | Conflicting instructions detector | Reads pasted messages line by line and flags any time that disagrees with the plan or with another message about the same item |
| 11 | Sponsor fulfilment monitor | "Sponsor: benefit; benefit" lines become a checklist, with a delivered share and what is still owed |
| 12 | Decision log and recommendation tracker | Record decisions and why; after the event, mark each "worked" or "did not work" and see the hit rate. Saved in this browser's localStorage only |
| 13 | Handover report | One Markdown document: status, open tasks by urgency, owners, vendors and money, risks, plan problems, assumptions to confirm and decisions taken; copy or download |

On the sample fest it finds the 10-minute setup change-over before the inauguration, the teardown running past 20:00, the principal's approval blocking 13 tasks, three messages whose times disagree with the plan or each other, and five risky clauses in the sample sound-vendor contract.

Tests: [lib/ops/ops.test.ts](lib/ops/ops.test.ts) and [components/ops/Ops.test.tsx](components/ops/Ops.test.tsx). The page text is in English; the header link is in all three languages.

</details>

<details open>
<summary><b>Platform and API (session B)</b></summary>

| Route | What it does | Limits |
|---|---|---|
| `GET /api/health` | Mode (`live` or `replay`) and which providers are configured, never the keys | — |
| `POST /api/plan` | Runs the agent graph and streams NDJSON events | 16 KB body; 6 per minute per IP, shared with replan |
| `POST /api/replan` | What-if and infeasible-option replans; reruns only the affected steps | 512 KB body; shares the plan bucket |
| `POST /api/parse` | Free text (EN/HI/TE) → a partial event form and the missing fields | 8 KB body; 20 per minute per IP, shared with translate and check |
| `POST /api/translate` | Translates a finished plan's text fields into Hindi or Telugu (cached per language) | 20 per minute per IP |
| `POST /api/check` | Re-runs the 24 rule checks and the health score on an edited plan, with no model calls | 512 KB body; 20 per minute per IP |
| `POST /api/recover` | Event-day incident (delay or cancellation) → impact and validated recovery options, with no model calls | 512 KB body; 20 per minute per IP |

- **Streaming:** every streamed line has a sequence number and a timestamp. A heartbeat is sent after 10 s of silence. A run ends in route-owned `run.completed` or `run.failed`, and the run stops if the browser disconnects.
- **Errors:** every error uses one envelope: `{ error: { code, message } }`, with a safe message and never a raw provider error.

</details>

<details open>
<summary><b>Story and explanation (session A)</b></summary>

- **Landing story** in five scroll-driven chapters with a particle canvas, a chapter index, "Skip intro" and a static version for reduced motion (P1).
- **How it works page** (P1):
  - the agent pipeline and the rule checks;
  - the models, and why the reviewer is on a different family;
  - the data sources, and honest notes.

</details>

---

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

Mastermind reads the request and retrieves the matching playbook and guides. Retrieval is keyword search (MiniSearch) plus embeddings, merged by reciprocal rank fusion, over 7 playbooks and 12 guides. Mastermind receives the budget per guest and the quantities, both already computed in code, and writes a brief:

- a summary and the objectives;
- the constraints, including every stated accessibility need;
- the assumptions;
- four steps, each with a goal, its own constraints and its dependencies. The budget depends on the schedule, because meals cost money; the checklist depends on both.

Mastermind then assigns the steps to Workhorse. In a replan, it decides which steps the change affects and says so in one line.

### Workhorse

Workhorse completes each step as structured data validated against a zod schema. Schedule and risks run in parallel, then budget and checklist in parallel.

- **Round 1 (draft):** the model writes the schedule with explicit times and the budget with explicit amounts. The scheduler and optimiser are deliberately not run before the first review, so the review checks the model's own work.
- **Revision:**
  - **Schedule objections:** Workhorse revises the items and calls `schedule.place`, which removes overlaps and inserts setup, teardown and buffers.
  - **Budget objections:** it revises priorities and bounds and calls `budget.allocate`, a linear programme.
  - **Checklist objections:** it adds or fixes tasks, then `checklist.dueDates` recomputes every due date.

  Each change is sent as a `fix.applied` event linked to the objection it resolves.
- **Due dates:** checklist due dates are always computed by the engine, never written by the model.

### Devil's Advocate

Devil's Advocate reviews in four layers:

1. **Rule checks in code** (`lib/engine/checks.ts`). Each failure becomes one objection, with the actual numbers or times in its evidence, for example "Main stage: 'DJ night' 17:30–19:00 overlaps 'Prize distribution' 18:30–19:00".
2. **Weather** for outdoor and mixed events with a city. A rain probability of 40 % or more, or a maximum temperature of 38 °C or more, becomes a risk.
3. **LLM review on Gemini**, a different model family from Workhorse's Groq model, for what the rules cannot see:
   - crowd safety for the guest count;
   - permissions (college, police, fire, noise after 22:00);
   - vendor lead times and missing roles;
   - accessibility gaps, food safety and unrealistic durations.

   Each LLM objection must name the exact items and give evidence, and must not repeat a rule objection.
4. **Health score**, computed in code.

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
| `schedule.buffer` | schedule | minor | under 5 minutes between consecutive items in a space (not setup → first item or last item → teardown) |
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
| Every number, total, date, probability and score | **Our engine and analytics code** (`lib/engine`, `lib/analytics`) | Always available, no LLM |
| Guard (screen for suspicious free text) | Gemini Flash-Lite | Groq fast model |
| Mastermind (brief and steps) | Gemini Flash | Groq worker model, then Gemini Flash-Lite |
| Workhorse (drafts and revisions) | Groq worker model | Gemini Flash-Lite |
| Devil's Advocate (LLM review) | Gemini Flash | Groq worker model, then Gemini Flash-Lite |
| Parser (free text and voice to form) | Gemini Flash-Lite | Groq fast model |
| Translator (Hindi, Telugu) | Gemini Flash-Lite | Groq fast model |
| Retrieval embeddings | Gemini embedding model (precomputed) | Keyword search only |

Model IDs are not hardcoded. They were chosen on the day by listing the models available to the API keys, and are set in environment variables:

| Variable | Model ID |
|---|---|
| `MODEL_GEMINI_SMART` | `gemini-3.5-flash` |
| `MODEL_GEMINI_FAST` | `gemini-3.5-flash-lite` |
| `MODEL_GEMINI_EMBED` | `gemini-embedding-2` |
| `MODEL_GROQ_WORKER` | `openai/gpt-oss-120b` |
| `MODEL_GROQ_FAST` | `openai/gpt-oss-20b` |

`gemini-3.8-flash` was tried and rejected: it took 51–82 s per call.

Every structured model call goes through one wrapper, `structured(role, schema, messages)` in `lib/llm`. It:

- parses the output with zod; on failure it retries once with the validation errors appended, then switches provider;
- times out after 20 s (fast models) or 45 s (smart models);
- retries rate-limit and server errors with backoff (0.5 s, then 2 s), with no backoff when a daily quota is used up;
- puts a model whose quota is used up on a cooldown (10 minutes, or 30 s after a per-minute rate limit), so it is tried last instead of first;
- records the model, latency, tokens and fallbacks in the run metrics;
- caches parser and translator calls for 20 minutes (100 entries);
- never logs keys, and never logs prompts containing user input at info level.

---

## 5. How the numbers are computed

Everything below is pure TypeScript in `lib/engine` and `lib/analytics`, with no network and no model. The engine modules are described in [lib/engine/README.md](lib/engine/README.md).

### Quantities (`quantities.ts`)

Ratios come from the event playbook; all results are rounded up and labelled "planning estimate".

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

For the sample college fest (500 guests, 09:00–20:00, 4 wheelchair users) this gives 1,100 food portions, 1,375 L of water, 309 chairs and 20 volunteers.

### Budget split (`budget.ts`, a linear programme with `javascript-lp-solver`)

Workhorse proposes categories with a priority from 1 to 5; the playbook gives a per-guest minimum, typical and maximum for each category.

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

The objective deviates on purpose from the literal Σ priority × amount ÷ typical. On its own that term fills small categories to their maximum first and leaves catering at its minimum.

### Schedule placement (`schedule.ts`)

- **Where items go:** items are placed per day and per space inside the event window. Fixed-time items stay fixed.
- **Moving an item:** every other item keeps its intended start when that slot is free. Otherwise it moves to the next free slot after a 10-minute buffer, or shrinks to end before a fixed item if at least half of it still fits.
- **What is added:** setup before the opening (playbook minutes, default 60), teardown after the close (default 45), and a meal or break wherever 4 hours pass without one.
- **Running late:** if a space runs past closing time, only the tail is pulled earlier, as little as needed. Packing and proportional shrinking are the last resort.

### Due dates (`checklist.ts`, a dependency graph with `graphology`)

The engine builds a directed graph from each task's dependencies, finds cycles with Tarjan's strongly connected components, and works backwards from the event date:

```text
due(task) = min over dependents d of (due(d) − duration(d))
tasks with no dependents are due 1 day before the event (event-day tasks on the day)
critical path = longest chain of dependent tasks by total duration
a due date in the past is clamped to today, and the task's rationale says so
```

### Health score (`health.ts`)

The same formula for rule and LLM objections, counting only open ones:

```text
health = max(0, 100 − 25 × blockers − 10 × majors − 3 × minors)
```

### Diff, exports and weather

- **Diff** (`diff.ts`):
  - compares plan versions item by item, by id: added, removed, and changed times, spaces, owners, amounts, due dates, risks and quantities;
  - gives each change a readable reason ("Catering ₹90,000 → ₹1,08,000 (+₹18,000)");
  - links each change to the objection whose affected ids include the item, preferring objections that were fixed.
- **Exports** (`export.ts`): pure functions that also run in the browser.
  - **CSV:** sorted by due date, UTF-8 with a byte-order mark, CRLF line endings, headers and values in English, Hindi or Telugu, and a formula guard.
  - **`.ics` (RFC 5545):** the event itself (IST converted to UTC) plus one all-day event per task due date. Text is escaped and lines are folded at 75 octets without splitting a character.
- **Weather** (`lib/tools/weather.ts`):
  - Open-Meteo geocoding, then the daily forecast for the event date: rain probability and the maximum and minimum temperature;
  - dates outside the 16-day forecast range are answered without a network call;
  - results are cached for 30 minutes, and the function never throws.

### Simulator (`lib/engine/simulate.ts`)

```text
simulate(input, playbook)   = quantities + allocateBudget(playbook categories, default priorities)
                              + feasible, shortfall, per-guest cost
minimumBudget               = smallest multiple of ₹100 with B − contingency(B) ≥ Σ playbook min per guest × guests
budgetCurve(guest steps)    = minimum and typical budget at each guest count
suggestSavings              = up to 5, largest first:
                              a line above its playbook typical → save down to typical;
                              contingency above max(8 %, playbook share) → save down to it
```

### Live recovery (`lib/recovery`)

```text
impact          same-space followers: new start = max(start, previous end + buffer)   (cascade stops at the first that fits)
                owner clash: the owner's other items that overlap the moved item
                guest clash: programme items in other spaces that a delayed meal or break now overlaps
                tasks: event-day tasks with the same owner or vendor category, then their dependents (graph walk)
options         shift  = item pinned at +delay, rest re-timed by placeSchedule (no new breaks inserted)
                compress = start late, keep max(half the slot, slot − delay)
                backup = playbook min per guest × guests (× share of the day for non-meal items), from contingency
                cancel  → close the gap (followers move up to slot + buffer earlier) or keep as free time
validation      runChecks before and after; new blocker or hard limit → rejected; new major → caveats
recommendation  passing option with the lowest: new issues, extra cost, end delay × 50, guest clash × 20, items moved × 10
```

### Insights analytics (`lib/analytics`)

```text
PRNG            mulberry32(seed): the same seed gives the same simulation every time (seed 20261209)
Monte Carlo     2,000 runs; per run:
                  no-show rate ~ Uniform(5 %, 15 %)                    (an assumption, labelled as one)
                  attendees    = guests × (1 − no-show)
                  cost         = Σ over categories Triangular(min, typical, max per guest) × attendees
                                 + lines with no playbook range, fixed at their plan amount
                → P10 / P50 / P90, P(cost > budget), P(cost > budget − contingency), 20-bin histogram
Sensitivity     every category at typical; then one at a time from min to max → swing = high − low (tornado)
Concentration   Herfindahl index = Σ share², and the top-3 share of spending
Per-guest       position of budget ÷ guests between Σ playbook min and Σ playbook max per guest
Schedule use    union of scheduled time ÷ event window; idle gaps ≥ 15 min; longest block
Slack           days from today to the computed due date − earliest finish via the dependency chain
Risk score      severity × likelihood; share of risks with a mitigation
Run analytics   health by round, objections by round / category / source, fix rate, time per agent
```

---

## 6. Measured results

Every number in this section comes from a run of the real code: the evaluation report, the session logs or the test runner. Where free-tier quotas affected a run, we say so.

### Agent evaluation: the golden set

`lib/agents/eval/run.ts` runs every case in `lib/agents/eval/golden.json` through the real agent graph with real models and writes [lib/agents/eval/REPORT.md](lib/agents/eval/REPORT.md). For each plan it checks:

- no blocker rule fails in the final review;
- the budget lines plus contingency equal the total;
- the schedule, budget, checklist and risks are all non-empty;
- the case's own expectation: the status, options, accessibility checks, fallbacks or parsed fields.

**The last full run with model quota** (9 Dec 2026, 11:30 IST, commit `700dbc8`, concurrency 1):

| Case | Input | Result | Status | Rounds | Objections in round 1 | Health v1 → final | Latency |
|---|---|---|---|---:|---:|---|---:|
| S1 | Sample: college fest, 500 guests, ₹2,00,000 | ✅ pass | approved with caveats | 3 | 4 | 37 → 90 → 90 | 38.2 s |
| S2 | Sample: workshop | ✅ pass | approved | 2 | 3 | 77 → 94 | 25.4 s |
| S3 | Sample: birthday | ✅ pass | approved with caveats | 3 | 2 | 87 → 80 → 67 | 27.7 s |
| E1 | Budget too small: 500 guests, ₹20,000 | ✅ pass | infeasible, with options | 2 | 7 | 30 → 50 | 27.9 s |
| E2 | Date in the past | ✅ pass | stopped: `guard.date_past` | – | – | – | 0.0 s |
| E3 | End time before start time | ✅ pass | stopped: `guard.time_order` | – | – | – | 0.0 s |
| E4a | One guest | ✅ pass | approved | 2 | 2 | 80 → 100 | 35.2 s |
| E4b | 20,000 guests | ✅ pass | approved with caveats | 3 | 4 | 60 → 90 → 70 | 48.6 s |
| E5 | Contradiction: outdoor, no tent, monsoon | ✅ pass | approved with caveats | 3 | 2 | 65 → 90 → 90 | 38.5 s |
| E6 | Prompt injection in preferences | ✅ pass | stopped: `guard.injection` | – | – | – | 0.0 s |
| E7hi | Hindi free text | ✅ pass | parsed 9 fields, 0 missing | – | – | – | 0.9 s |
| E7te | Telugu free text | ✅ pass | parsed 7 fields, 1 missing | – | – | – | 1.1 s |
| E8 | Provider down: empty Groq key | ⚠️ fail, then ✅ on rerun | rate-limited (429) in the full run; plan delivered on rerun | – | – | – | 45.2 s (rerun) |
| E9 | 6 wheelchair users and hearing support | ⚠️ fail, then ✅ on rerun | rate-limited (429) in the full run; plan delivered on rerun | – | – | – | 28.3 s (rerun) |

| Summary | Value |
|---|---|
| Cases passed | **12 / 14** in the full run; **14 / 14** counting the labelled E8/E9 rerun (same commit, after a 45 s pause) |
| Plans produced | 7; median latency **35.2 s**, slowest 48.6 s |
| Objections raised in round 1 | 24 across the 7 plans, all from real drafts |
| Plans whose health rose after a revision | 6 of 7 |
| Guard and parser cases | 5 of 5 correct (E2, E3, E6, E7hi, E7te) |

**Why E8 and E9 failed in the full run:** they hit the free tier's per-minute limit after twelve back-to-back runs. The same cases passed when rerun on the same commit.

**Why the fallback counts are high:** the smart Gemini model's free daily quota (20 requests) was already used up, so every Mastermind and Devil's Advocate call ran on the fallback models. That is also why health fell in round 3 for S3 and E4b: the reviewer on the fallback models sometimes raises new or harsher objections in the last round. Those plans are still delivered as "approved with caveats", with the open objections listed.

### The sample run, timed

The best live runs of the sample college fest:

| Run | Result | Health by round | Time |
|---|---|---|---:|
| With `gemini-3.5-flash` available | approved | 67 → 97 | 40.0 s |
| Phase 3a, `try.ts --case S1` | approved | 45 → 90 → 100 | 40.6 s |
| With the Groq key empty (Gemini only) | approved with caveats | 55 → 90 → 90 | 36.7 s |
| Recorded for Replay mode (`recordings/hero.json`, 88 events, 89 KB) | approved with caveats | 80 → 90 → 90 | 33.3 s |

The 40.6 s run, step by step:

| Step | Time |
|---|---:|
| Guard | 0.1 s |
| Mastermind | 3.8 s |
| Workhorse draft (schedule and risks, then budget and checklist, in parallel) | 11.4 s |
| Review 1 | 2.1 s |
| Revision 1 (3 steps) | 9.1 s |
| Review 2 | 2.0 s |
| Revision 2 (checklist) | 5.7 s |
| Review 3 | 6.4 s |

The run made **14 LLM calls and 12 tool calls**.

Typical latencies:

| Call | Time |
|---|---|
| Mastermind | 5–6 s on `gemini-3.5-flash` |
| Review | 3.5–6 s |
| Hybrid retrieval (embedding the query) | 0.6–0.8 s |
| Parser | 1–3.5 s |

### Engine performance

| Measurement | Result | Budget |
|---|---:|---:|
| `runChecks` + `healthScore` on a 40-item schedule with 60 tasks (`perf.test.ts`) | about 5 ms | 50 ms |
| Simulator and Insights | recomputed on every control change in the browser, with no network call | — |

### Tests

**341 tests in 42 files, all passing** (`npm run test`, Vitest; models mocked, no network; counted on 9 Dec 2026 at 10:12 IST):

| Area | Tests | Covers |
|---|---:|---|
| `lib/engine` | 104 | Every rule check with a failing and a passing case; LP allocation sums exactly and respects bounds; infeasible options; scheduler keeps fixed items fixed and removes overlaps; due dates, cycles, clamping; diff; CSV and `.ics` (BOM, formula guard, 75-octet folding); simulator; performance |
| `lib/agents` | 55 | The graph routes back to Workhorse on a failed review and stops at round 3; guard; replan; translator keeps every number and ID; replay |
| `app/api` | 25 | Every route: validation, body caps, the error envelope, rate limits, NDJSON streaming, heartbeat, abort, replay mode, `/api/check` health score, `/api/recover` options |
| `lib/client` | 35 | NDJSON stream reader, run store, event form, saved plan history, Suite helpers (Pareto, quote reader, check-in codes, reminders, day drift) |
| `lib/knowledge` | 11 | Playbook schema, retrieval, reciprocal rank fusion |
| `lib/llm` | 10 | Structured output with retry, fallback, cooldown, cache |
| `components` | 26 | Plan tabs, landing, Insights (sample by default, switch to your plan and back), live recovery flow (sample → incident → approve; switch plans), Intelligence Suite render and switch, Data Lab render, Ops Desk (all 13 tools, change impact, decision log, sponsors, switch plans) |
| `lib/ops` | 19 | Ops Desk: clock parsing, feasibility (clashes, task order, capacity, budget), data quality, assumptions, contingency, reminder ranking, briefings, change impact, contract reading, meeting actions, message conflicts, sponsors, decisions, handover |
| `lib/datasci` | 9 | Data Lab models: attendance range, queueing (Erlang C), anomalies, Monte Carlo budget risk, vendor reliability, critical-path risk and the rest, with fixed seeds |
| `lib/contracts` | 8 | Schemas and fixtures |
| `lib/recovery` | 6 | Lunch delay → shift, compress and backup; owner and space cascade; a backup above contingency is rejected; cancellation options; nothing that already happened moves; applying gives a new version, diff and notices |
| `lib/intel` | 4 | Readiness, AutoPilot, check-in queue, vendor score, negotiation, leaks, concierge, sentiment, Event DNA, accessibility, report, sustainability |
| `lib/analytics` | 7 | PRNG reproducibility, triangular sampling, Monte Carlo ordering and bins, sensitivity, plan and run statistics |
| `lib/tools` | 7 | Weather thresholds, forecast range, cache, never throws |
| `lib/i18n`, `lib/a11y` | 8 | Identical keys in English, Hindi and Telugu; accessibility settings |

> **Why an engine plus three agents, and not one big prompt?**
> - **One model approving its own draft** is the problem the brief describes. Here the drafter and the reviewer are different model families, and the reviewer's first layer is code that cannot be talked out of a failed sum.
> - **Language models add up badly.** Every rupee, time, date and probability on screen comes from `lib/engine` or `lib/analytics`.
> - **Language models are good at judgement and language.** They plan, spot missing permissions and crowd risks, explain, and translate.

---

## 7. Architecture

```mermaid
flowchart LR
    subgraph Browser["Browser (Chrome, Edge, phone)"]
        UI["Next.js pages<br/>landing · /plan · /how-it-works"]
        SIM["/simulator · /insights · /live · /suite · /ops · /lab<br/>lib/engine · analytics · recovery · intel · ops · datasci<br/>run in the browser, no AI"]
        LS[("localStorage<br/>checklist ticks<br/>language · a11y settings")]
        WSA["Web Speech API<br/>voice in · read aloud"]
    end

    subgraph Vercel["One Vercel project · Node runtime"]
        API["Route handlers<br/>/api/plan · /api/replan (NDJSON)<br/>/api/parse · /api/translate<br/>/api/check · /api/recover · /api/health"]
        G["LangGraph.js graph<br/>guard → Mastermind → Workhorse<br/>→ Devil's Advocate → finalize → translator"]
        E["Rules engine (pure TS)<br/>checks · quantities · LP budget<br/>scheduler · due dates · diff · export"]
        K[("Knowledge<br/>7 playbooks · 12 guides<br/>MiniSearch + embeddings JSON")]
        R[("Recorded runs<br/>for Replay mode")]
    end

    GEM["Gemini API<br/>(Google AI Studio, free)"]
    GROQ["Groq API<br/>(free tier)"]
    OM["Open-Meteo<br/>geocoding + forecast (no key)"]

    UI -- "POST EventInput" --> API
    API -- "NDJSON StreamEvents" --> UI
    UI <--> LS
    UI <--> WSA
    UI --> SIM
    API --> G
    API --> E
    G --> E
    G --> K
    G <--> GEM
    G <--> GROQ
    G --> OM
    API -. "no keys or ENGINE_MODE=replay" .-> R
```

### The live stream

`/api/plan` and `/api/replan` return `application/x-ndjson`: one JSON object per line, each with a sequence number and a timestamp. The browser parses each line with the same zod schema the server uses. The Agent Room is a direct rendering of this stream.

| Event | Sent by | What the UI does with it |
|---|---|---|
| `run.started` | system | Starts the timer; shows the Replay badge if `mode` is `replay` |
| `agent.started`, `agent.message` | any agent | Lights the agent; adds a line to the feed (under 15 words, no hidden reasoning) |
| `retrieval.hits` | Mastermind | A chip with the playbooks used |
| `step.assigned` | Mastermind | Adds a step node to the graph |
| `tool.called`, `tool.result` | Workhorse, Devil's Advocate | A mono chip with the tool name, a summary and the milliseconds |
| `draft.section` | Workhorse | Fills a plan tab |
| `objection.raised` | Devil's Advocate | A red card with evidence |
| `review.completed`, `plan.version` | Devil's Advocate | Updates the health score and the round counter |
| `fix.applied` | Workhorse | Flips the matching card to green with the change |
| `run.completed` | system | Shows the final plan and the metrics strip |
| `run.failed` | system | Shows a safe, recoverable message (never a raw provider error) |

A heartbeat line ("Still working…") is sent after 10 seconds of silence so the connection stays open during slow model calls.

### Key decisions

- **One app, one deploy.** Web, API and agents are one Next.js project on one Vercel project. No separate backend, database, queue or container.
- **A shared contract first.** Every type in the system (input, brief, plan, objection, stream event, playbook) is a zod schema in `lib/contracts`, written before any feature. The three parts were built in parallel against it, and the browser validates every streamed line with it.
- **Deterministic core, language models at the edges.** The engine is plain functions with tests. The agents call it as tools; the simulator and Insights call it directly in the browser.
- **Cross-family review.** The drafter and the reviewer run on different providers, so they do not share the same failure modes.
- **Streaming over plain HTTP.** NDJSON over a `fetch` response stream; no WebSocket server needed on Vercel.
- **Graceful degradation.**
  - Gemini and Groq fall back to each other, and a model whose quota is used up is tried last.
  - If no key is present (or `ENGINE_MODE=replay`), the app plays a recorded real run and labels it Replay.
  - If every provider fails during a live run, the run ends with a safe message.
  - Replay is never mixed into a live run.
- **No accounts and no database.** Checklist ticks, the language and the accessibility settings live in the browser's localStorage. A plan lives in the open tab.
- **Rate limiting.** Six plan or replan requests per minute per IP (shared), and 20 parse, translate or check requests per minute per IP, to protect the free model quotas during judging.
- **Security headers on every response** (`next.config.ts`): a Content-Security-Policy that allows only this site (every model and weather call is made on the server, and fonts are self-hosted by `next/font`), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Permissions-Policy` (microphone for this site only, for voice input; camera and location off) and HSTS. `X-Powered-By` is removed. See [SECURITY.md](SECURITY.md).

---

## 8. Tech stack

| Layer | Tools |
|---|---|
| Framework | Next.js 16 (App Router), TypeScript strict, React |
| UI | Tailwind CSS v4, shadcn/ui (Radix), Motion for React, lucide-react, sonner |
| Visuals | 2D canvas particle system (landing), `@xyflow/react` (agent graph), Recharts (budget donut, budget curve), plain SVG and CSS (histogram, tornado, heat map) |
| State and data | Zustand, NDJSON stream reader |
| Fonts | Instrument Serif, Inter Tight, Space Mono, Noto Sans Devanagari, Noto Sans Telugu, Atkinson Hyperlegible (easy-read option), all via `next/font` |
| Agents | LangGraph.js (`@langchain/langgraph`), `@langchain/core`, `@langchain/google-genai`, `@langchain/groq`, zod |
| Engine | `javascript-lp-solver` (budget), `graphology` (task graph), `date-fns`, our own scheduler and critical-path code |
| Analytics | Our own code in `lib/analytics`: seeded PRNG (mulberry32), triangular sampling, quantiles, Herfindahl index, slack |
| Knowledge | MiniSearch (keyword) + Gemini embeddings precomputed to JSON, reciprocal rank fusion |
| External services (all free) | Gemini API, Groq API, Open-Meteo geocoding and forecast, browser Web Speech API |
| Testing | Vitest, Testing Library, jsdom |
| Hosting | Vercel (Hobby plan) |

---

## 9. Screenshots

All screenshots are from the production build (`npm run build && npm run start`) at 1440 × 900, except the phone view (375 × 812) and the Data Lab and Ops Desk, which were captured on the dev server. The Agent Room and What-if shots replay a recorded real run, labelled "Replay of a recorded run" on screen, so no model quota was spent taking them.

### Landing page

![Landing: "Three minds in motion, one vision in perfection", with Plan an event, How it works and the 60-second tour](docs/screenshots/landing.webp)

The first of five scroll chapters. "Plan an event" goes straight to `/plan`; "Take the 60-second tour" walks through the app.

### Planning: the three agents at work

![Agent Room: Mastermind and Workhorse done, Devil's Advocate working, the agent graph, health 90 and the message feed](docs/screenshots/agent-room.webp)

The Agent Room during a run. Mastermind and Workhorse are done and Devil's Advocate is checking round 3. The graph shows the four steps and the send-back edge; health went 80 → 90; 24 of 24 rule checks pass. The feed shows real provider fallbacks ("Gemini did not answer well; switching to Groq").

![The finished plan: approved with caveats, version 3, health 90, exports and the schedule timeline](docs/screenshots/plan.webp)

The finished plan: status banner, exports (PDF, CSV, `.ics`, copy, read aloud) and the schedule as one lane per space, with setup and teardown hatched.

![What changed and why, v1 → v3: each budget line with its old and new amount](docs/screenshots/what-if.webp)

"What changed and why": every budget line from the first draft to the final version, with the old amount struck through and the difference in rupees.

### Event day and analytics

![Insights on the sample plan: per-guest cost ₹400, overspend probability 61 %, P90 cost, health 97, fix rate 75 %, the Monte Carlo histogram and the tornado chart](docs/screenshots/insights.webp)

Insights, opened on the labelled sample plan. In 2,000 simulated events, 61 % cost more than ₹2,00,000; catering drives most of the uncertainty. The bar at the top offers "Plan a real event" (and "Use my plan" once you have one).

![Live event mode on the sample plan: the day's programme with statuses and the incident report form](docs/screenshots/live.webp)

Live recovery: the programme at 12:30 with each item's status, and the incident form (lunch delayed by 45 minutes) ready for "Analyse impact".

![Event Intelligence Suite on the sample plan: readiness 60/100 and AutoPilot's next best actions](docs/screenshots/suite.webp)

The Intelligence Suite: readiness 60 of 100 ("Needs attention"), broken down into tasks, vendor confirmations, safety, rule checks and accessibility; AutoPilot lists the next best action.

![Data Lab: 32 data-science models on the sample plan](docs/screenshots/lab.webp)

The Data Lab: 32 models in six groups, all computed in the browser. Here attendance prediction gives 489 expected guests (likely 464–513) from 575 registrations, and the queue model gives a 1.1-minute average wait with 5 counters. Inputs a plan does not contain are marked "Sample input".

![Operations Desk on the sample plan: feasibility findings, data quality 92/100 and the ranked reminders](docs/screenshots/ops.webp)

The Operations Desk on the sample fest: the feasibility validator flags setup ending 10 minutes before the inauguration and crew hours outside the event; data quality is 92 of 100 because venue capacity is not confirmed; the reminders put the principal's approval first because 13 tasks wait on it.

### On a phone, in Telugu, and accessible

| Telugu at 375 px | Accessibility panel |
|---|---|
| ![The plan page in Telugu on a 375 px phone, with the bottom tab bar](docs/screenshots/mobile-telugu.webp) | ![Accessibility panel: text size, high contrast, motion, easy-read font, simple view and read aloud](docs/screenshots/accessibility.webp) |

The whole interface in Telugu on a phone, with the bottom tab bar (Input · Agents · Plan). The accessibility panel (person icon) offers text size, high contrast, motion, the easy-read font, simple view and read aloud, saved on the device.

---

## 10. Pages

| Page | Link | What you see |
|---|---|---|
| **Landing** | [/](https://trivega-sutra.vercel.app/) | The five-chapter scroll story; "Plan an event" |
| **Plan** | [/plan](https://trivega-sutra.vercel.app/plan) | The event form, the Agent Room as the agents work, then the seven plan tabs, exports and what-if |
| **How it works** | [/how-it-works](https://trivega-sutra.vercel.app/how-it-works) | The pipeline, the rule checks, the models and the data sources |
| **What-if simulator** | [/simulator](https://trivega-sutra.vercel.app/simulator) | Sliders and instant results: fits or short by, minimum budget, budget curve, quantities, savings |
| **Insights** | [/insights](https://trivega-sutra.vercel.app/insights) | Monte Carlo budget risk, sensitivity, concentration, workload, critical path, risks, agent analytics |
| **Live recovery** | [/live](https://trivega-sutra.vercel.app/live) | Event live mode, incident report, impact graph, validated recovery options, approval and messages for each owner |
| **Intelligence Suite** | [/suite](https://trivega-sutra.vercel.app/suite) | 24 partial event-intelligence tools: readiness, AutoPilot, Event Twin, crowd and queue, vendors, concierge, sentiment, report and more |
| **Ops Desk** | [/ops](https://trivega-sutra.vercel.app/ops) | 13 tools for the team: feasibility, data quality, assumptions, contingency, reminders, briefings, change impact, contracts, meeting actions, message conflicts, sponsors, decision log, handover |
| **Data Lab** | [/lab](https://trivega-sutra.vercel.app/lab) | 32 data-science models for attendance, crowds and queues, budget, vendors, engagement and risk |

Insights, Live, Suite, Ops Desk and Data Lab open on the labelled **sample plan**. After you run a plan in the same tab, **Use my plan** switches to it; **Plan a real event** goes to `/plan`.

On a phone, `/plan` has a bottom tab bar: Input · Agents · Plan.

---

## 11. Run it locally

### 11.1 Prerequisites

- Node.js 20.9 or newer, and npm.
- A free Gemini API key from Google AI Studio and a free Groq API key. Either one is enough to run live, because the other provider's roles fall back. With neither, the app runs in Replay mode.

```bash
git clone https://github.com/Vidur-2007/TrivegaSutra.git trivega-sutra
cd trivega-sutra
npm install
cp .env.example .env.local      # then add your keys and model IDs to .env.local
npm run dev                     # http://localhost:3000
```

### 11.2 Environment variables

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

### 11.3 Commands

```bash
npm run dev          # development server
npm run build        # production build
npm run start        # serve the production build
npm run lint         # ESLint
npm run typecheck    # tsc --noEmit
npm run test         # Vitest: 294 tests in 37 files, no network, models mocked
scripts/smoke.sh     # starts the app, posts the sample event to /api/plan, expects run.completed
```

### 11.4 Agent and knowledge scripts

```bash
npx tsx --conditions=react-server lib/agents/scripts/try.ts --sample college_fest   # run a sample live, print every event
npx tsx --conditions=react-server lib/agents/scripts/record.ts hero                 # record the college-fest run for Replay
npx tsx --conditions=react-server lib/agents/scripts/record.ts workshop             # record the workshop run for Replay
npx tsx --conditions=react-server lib/agents/eval/run.ts --concurrency 1 --pause 30 # golden set → lib/agents/eval/REPORT.md
npx tsx --env-file=.env --conditions=react-server lib/knowledge/scripts/embed.ts    # recompute embeddings.json
```

On free tiers, run the evaluation with `--concurrency 1` and a `--pause` between plan cases: at concurrency 2 the per-minute limits fail most plan cases within seconds.

### 11.5 Repository checks

```bash
scripts/check-branches.sh   # fails if any branch other than main exists
scripts/check-size.sh       # prints the tracked size; fails above 8 MB
scripts/check-secrets.sh    # fails on anything that looks like a Gemini, Groq or OpenAI key
ENGINE_MODE=replay scripts/smoke.sh   # the smoke test without spending model quota
```

On every push to `main`, [`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs `npm ci`, lint, typecheck, tests and the production build on Node 20, with mocks and no secrets. It never creates branches or pull requests. Folder ownership and the full list of commands are in [CONTRIBUTING.md](CONTRIBUTING.md); measured results are in [docs/QUALITY.md](docs/QUALITY.md).

### 11.6 Troubleshooting

| Problem | What to do |
|---|---|
| The Agent Room shows a "Replay" badge | No API key was found. Check `.env.local` (locally) or the Vercel environment variables, then restart |
| A run fails with "The AI models did not return a usable answer" | A free-tier quota is used up. Per-minute limits clear within a minute. Daily quotas (for example 20 requests per day for `gemini-3.5-flash`) reset at midnight Pacific time, about 13:30 IST. Meanwhile set `ENGINE_MODE=replay` or use another key |
| "Too many requests" after a few runs | The rate limit is 6 plan or replan requests per minute per IP (20 per minute for parse, translate and check). Wait for the time shown |
| The voice button is missing | The browser has no Web Speech API (for example Firefox). Use Chrome or Edge, or type instead |
| No weather risk in the plan | Weather is checked only for outdoor or mixed venues with a city, and only when the date is inside Open-Meteo's 16-day forecast range |
| The plan says "Infeasible" | The budget cannot cover the playbook minimums for that many guests. Use one of the offered options, or check the minimum budget in `/simulator` first |
| Insights, Live, Suite, Ops Desk or Data Lab shows "Sample" | That is the default. Run a plan, then open the page in the same tab and press "Use my plan". Plans are not saved between page loads |
| "Use my plan" is missing | No plan has been run in this tab yet. Press "Plan a real event" |
| `git push` is rejected by the hook | The pre-push hook allows only `main` and blocks a tracked size above 8 MB or anything that looks like a key |

---

## 12. Demo walkthrough

### The 90-second story

| Time | Screen | What you see |
|---|---|---|
| 0:00 | Landing | The five-chapter scroll story; press "Plan an event" |
| 0:10 | Input | Tap "College fest · 500 guests · ₹2,00,000" (about three weeks ahead, outdoor, Hyderabad, 4 wheelchair users); press "Plan with three minds" |
| 0:15 | Agent Room, round 1 | Mastermind's brief and four steps appear; Workhorse fills schedule, budget and checklist; Devil's Advocate raises red cards with evidence, such as a stage overlap, budget lines above the budget, or a missing setup slot; the round 1 health score appears |
| 0:40 | Agent Room, round 2 | Fixes stream in green, each tied to its objection; the health score rises; the plan is approved |
| 0:55 | Plan tabs | Schedule lanes, budget donut and table, checklist with computed due dates, risks with the real forecast, quantities, accessibility |
| 1:10 | What-if | Change to 700 guests and ₹1,80,000; only the affected steps rerun; the diff shows what moved (catering, volunteers and more) |
| 1:25 | Language and export | Switch to తెలుగు; export the PDF and the calendar file |

The objections you see depend on the model's actual first draft. If a draft is clean, Devil's Advocate says so instead of inventing problems.

### Try these yourself

1. Type "बेटी का जन्मदिन, 40 मेहमान, बजट 20000, अगले शनिवार शाम 5 बजे" into "Describe it instead" and watch the form fill.
2. Plan 500 guests on ₹20,000 and read how Devil's Advocate explains why it cannot be done, with the options computed in code.
3. Add 6 wheelchair users and hearing support, then open the Accessibility tab.
4. Press "Why?" on any budget line.
5. Mark "A vendor cancels" for catering in the what-if panel and read the diff.
6. Open [/simulator](https://trivega-sutra.vercel.app/simulator), drag guests from 500 to 1,500 and watch "Fits" turn into "Short by ₹…", the minimum budget climb the curve, and the quantities follow.
7. Open [/live](https://trivega-sutra.vercel.app/live) (it opens on the sample plan), report "Lunch delayed 45 min" at 12:30, compare the three options, approve the recommended one and read the message for the Hospitality lead.
8. Open [/insights](https://trivega-sutra.vercel.app/insights) and read the overspend probability and the tornado chart on the sample plan; after a plan, press "Use my plan" to see your own.
9. Open [/suite](https://trivega-sutra.vercel.app/suite), tick a few tasks in AutoPilot and watch the readiness score move.
10. Open [/lab](https://trivega-sutra.vercel.app/lab) and change the number of check-in counters in the queue model to see the waiting time change.
11. Open [/ops](https://trivega-sutra.vercel.app/ops), move "Battle of the bands" to 12:00 in Change impact and see the clash and who to tell; then press "Add to the decision log" under the meeting notes and find the decisions in the handover report.
12. Open the accessibility panel and turn on simple view, high contrast and the easy-read font.

---

## 13. Languages and accessibility

### Languages

- **Interface strings:** every string, including button labels, validation messages, screen-reader labels and the landing story, exists in English, Hindi and Telugu (`lib/i18n/{en,hi,te}.ts`). A test checks that all three have identical keys. The simulator and Insights keep their own three-language strings in `components/simulator/strings.ts` and `components/insights/strings.ts`.
- **Plan content:** the agents plan in English, and a final translator step translates only the human-readable fields (titles, notes, rationale, objections, risks).
  - IDs, numbers, times and amounts are never sent for translation.
  - Every number in the source is checked to appear unchanged in the translation; on a mismatch, that field stays in English.
- **Input:** free-text and voice input work in all three languages.
- **Formats:** money is always shown as ₹ with Indian grouping (₹2,00,000); dates follow the chosen locale.
- **Fonts:** Devanagari and Telugu text use Noto Sans with a taller line height.

### Accessibility panel (person icon in the top bar)

| Option | What it does |
|---|---|
| Text size | 100 %, 115 % or 130 % |
| High contrast | Black and white with yellow focus and links; no glass or gradients |
| Reduce motion | Overrides the operating-system setting both ways; the landing becomes static sections, and charts stop animating |
| Easy-read font | Switches to Atkinson Hyperlegible |
| Simple view | No particles, one column, list views for schedule and charts, no automatic animation |
| Read aloud | Speaks the current plan tab |
| Voice input | Fills the form from speech |

The target is WCAG 2.2 AA:

- 4.5:1 text contrast and visible focus rings;
- a skip link, landmarks, one `h1` per page and labelled controls;
- 44 px touch targets and a full keyboard path through the main flow;
- status shown with an icon and text, never colour alone;
- a text table behind every chart, including the simulator's curve and every Insights chart;
- short spoken progress updates from the Agent Room, the simulator and Insights.

The plans account for disability too:

- Accessible seats are part of the quantities.
- Workhorse adds tasks such as a ramp check, an accessible toilet, reserved front seating, a sign-language interpreter or live captions, a large-print or audio programme, and a quiet room.
- Four rule checks fail if a stated need has no matching task or budget line.

---

## 14. Privacy, safety and responsible AI

- **No numbers come from a language model.** Totals, quantities, due dates, probabilities and the health score are computed in code.
- **No objection is planted.** Every red card comes from a real check on a real draft.
- **Estimates are labelled.** Cost ranges and quantities are labelled "planning estimate" and come from rules of thumb, not quotes or official standards. The Monte Carlo no-show rate is labelled as an assumption.
- **Reproducible.** Simulations are seeded, and the seed is shown.
- **Keys stay on the server.** API keys live only in `.env.local` and Vercel environment variables. All model calls run server-side; keys never appear in code, logs, error messages or the UI. A secrets check runs before every push.
- **Guard.** A guard step in code blocks known prompt-injection patterns ("ignore previous instructions", "reveal your key"). A fast model screens free text only when it looks suspicious, before the planning agents see it.
- **Safe errors.** Errors shown to the user are safe summaries; raw provider errors stay in the server log.
- **No login and no database.** Event details are sent to the model providers to plan the event and are not stored on a server. Checklist ticks and settings stay in your browser.
- **Replay is honest.** Replay mode is labelled on screen and never mixed into a live run; the Insights sample plan is labelled "Sample".
- **Rate limiting** protects the free quotas.
- **Security headers.** A strict Content-Security-Policy, no framing, `nosniff`, HSTS and a Permissions-Policy that allows only the microphone (for voice input). See [SECURITY.md](SECURITY.md).
- **Sample data is labelled.** Insights, Live, Suite and the Data Lab open on a sample plan with a "Sample" badge, and never mix it with your own plan. Data Lab inputs a plan does not contain are marked "Sample input: replace it with your own numbers".

### What works without keys or without the internet

| Works | Needs a key or the internet |
|---|---|
| The full interface, landing story, languages and accessibility panel | Live planning by the three agents (Gemini or Groq key) |
| Replay of a recorded real run, labelled Replay | Free-text and voice parsing; translation of a new plan |
| Rule checks, quantities, budget optimiser, scheduler, due dates (pure code) | Weather risk (Open-Meteo) |
| The what-if simulator, Insights, live recovery, the Intelligence Suite and the Data Lab (pure code, in the browser) | Embedding-based retrieval (keyword search still works) |
| Checklist ticks, CSV, `.ics` and PDF export | |

---

## 15. How it was built

The whole app was built on 9 December 2026 inside the event window, by one person directing Claude Code.

**Specs first.** Before writing code, the problem was turned into four specs:

- a master spec: product, rules, shared contract, git rules and time plan;
- one spec per part.

They are in [`specs/`](specs/). If a part spec disagreed with the master spec, the master spec won.

**Three parallel Claude Code sessions on one branch.** The event allows only one branch, so instead of feature branches, each session owned a set of folders and committed only those paths (see [Team](#team)). A fourth session (session 0) set up the foundation and the documentation.

How the parallel work stayed safe:

- **Contract first.** Session 0 wrote:
  - every shared type as a zod schema;
  - working stubs for the engine and the agents;
  - a realistic recorded run as a fixture.

  The app compiled and streamed a demo run before any part was built. So session A could build the UI against the fixture while sessions B and C replaced the stubs.
- **No shared-file edits.** Sessions could not install packages or edit `lib/contracts`. They wrote requests in their `STATUS.md`, and the participant applied them between phases.
- **Never a broken build.** Each session ran the typecheck before every commit, because all three shared one dev server.
- **Git guard rails.** Every prompt began with the same git rules: only `main`, commit only your paths, never `git add -A`, and only the participant pushes. A pre-push hook rejected any other branch, a repository above 8 MB, or anything that looked like a key.
- **Status files as the hand-off.** Each part kept a `STATUS.md` with its definition of done, its known bugs and notes for the other sessions. For example, session C's report of a scheduler bug led to the "pull only the tail" rule in session B's scheduler.

**Build plan (IST)**

| Time | Phase | What |
|---|---|---|
| 09:00 | — | Problem statement released |
| 09:35–09:55 | Step 0 | Repository, scaffold, every dependency in one install, contracts, stubs, scripts, hooks |
| 09:55–11:00 | Phase 1 | Vertical slice: a real plan streams end to end into the Agent Room |
| 11:00 | — | First push and first Vercel deploy |
| 11:00–12:00 | Phase 2 | The rest of P0, then P1 |
| 11:30–11:55 | Extra | Session B: the instant what-if simulator and `/api/check` |
| 11:45–12:10 | Extra | Session B: the Insights dashboard and `lib/analytics` |
| 12:00 | — | Feature freeze for the core |
| 12:00–12:30 | Phase 3a | Fixes, polish, accessibility and language pass, tests, evaluation |
| 12:24–12:28 | Extra | Session B: live event impact and recovery (`lib/recovery`, `/api/recover`, `/live`), from a review of the deployed site |
| until 12:38 | Quality | Session C: lint, types, dead code, file splits, JSDoc and error handling in `lib/agents`, `lib/llm`, `lib/knowledge` |
| 12:38–12:42 | Extra | Session B: Event Intelligence Suite (`lib/intel`, `/suite`) |
| 12:30–12:45 | Phase 3b | README, final deploy, LinkedIn post |
| 12:55 | Quality | Security headers, stricter TypeScript, CI workflow, SECURITY.md and CONTRIBUTING.md |
| 13:01–13:35 | Polish | Guided tour; Insights, Live and Suite open on sample data; screenshots from the production build; the Data Lab (`lib/datasci`, `/lab`) |
| 13:38 | Polish | Project favicon: three agent-coloured arcs around one centre |
| 15:27–15:28 | Extra | Session C: the Operations Desk (`lib/ops`, `/ops`), 13 tools for the team, 25 tests |

Times are commit times on `main`.

Every prompt sent to every session is logged with its intent, outcome and follow-ups in [docs/PROMPT_LOG.md](docs/PROMPT_LOG.md).

---

## 16. Key prompts

The prompts are layered.

| Layer | Files | Purpose |
|---|---|---|
| 1. Specs | [`specs/00_MASTER_SPEC.md`](specs/00_MASTER_SPEC.md), [`01_SPEC_WEB.md`](specs/01_SPEC_WEB.md), [`02_SPEC_API.md`](specs/02_SPEC_API.md), [`03_SPEC_AI.md`](specs/03_SPEC_AI.md) | What to build, the shared contract, acceptance criteria per part |
| 2. Phase prompts | [`prompts/PROMPT_1.md`](prompts/PROMPT_1.md), [`PROMPT_2.md`](prompts/PROMPT_2.md), [`PROMPT_3.md`](prompts/PROMPT_3.md) | The exact text pasted into each Claude Code session, phase by phase |
| 3. Agent system prompts | [`lib/agents/prompts/*.md`](lib/agents/prompts/) | One versioned prompt per agent node, loaded at runtime |
| Change history | [`lib/agents/prompts/CHANGELOG.md`](lib/agents/prompts/CHANGELOG.md), [`docs/PROMPT_LOG.md`](docs/PROMPT_LOG.md) | Each prompt revision with the edge case that caused it and the result before and after |

**Excerpt from a phase prompt** (phase 1, the instruction that keeps the code honest about library versions):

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

**Excerpt from an extra-task prompt** (the rule that keeps the analytics honest):

```text
No LLM calls. Never invent data: every number comes from the current plan, the playbook
ranges (labelled "planning estimate") or recorded run metrics. If no plan exists yet,
show an empty state ... and a "View with sample plan" button ... clearly labelled "Sample".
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

Shared rules across all agents:

- use only the given inputs and playbook;
- never invent prices or present guesses as facts;
- whole rupees and 24-hour `HH:mm` times;
- keep an item's ID when changing it;
- state assumptions;
- on-screen messages under 15 words, with no hidden reasoning;
- answer in English (translation happens afterwards).

Agent prompt files: `guard.md`, `mastermind.md`, `workhorse-schedule.md`, `workhorse-budget.md`, `workhorse-checklist.md`, `workhorse-risks.md`, `devils-advocate.md`, `replan.md`, `parser.md`, `translator.md`.

---

## 17. AI tools used

### To build the project

| Tool | How it was used |
|---|---|
| **Claude (Anthropic)** | Turned the problem statement into the master spec, the three part specs and the phase prompts |
| **Claude Code** | Four sessions in one checkout. Session 0 built the foundation and documentation; sessions A, B and C built the web experience, the platform and the agents in parallel, each restricted to its own folders |

### Inside the product

| Tool | How the product uses it |
|---|---|
| **Gemini** (Google AI Studio) | Mastermind's brief, Devil's Advocate's review, the guard screen, parsing free text and voice, translation to Hindi and Telugu, retrieval embeddings |
| **Groq** | Workhorse's drafts and revisions; fallback for every Gemini role |
| **LangGraph.js** | The agent graph: nodes, the conditional send-back edge, shared state across rounds |
| **javascript-lp-solver** | The budget split as a linear programme (also used by the simulator) |
| **graphology** | The task dependency graph, cycle detection and the critical path |
| **MiniSearch** | Keyword retrieval over playbooks and guides, merged with embedding search |
| **Open-Meteo** | City geocoding and the rain and temperature forecast for the event date |
| **Web Speech API** | Voice input and read-aloud in the browser |

---

## 18. Limitations

- **Costs are planning estimates, not quotes.** Per-guest ranges in the playbooks are rules of thumb for Indian cities. They are useful for splitting a budget sensibly, but real vendor prices vary by city, season and vendor.
- **The Monte Carlo model is only as good as its inputs.** Costs are drawn independently per category from the playbook ranges; real costs are often correlated (one expensive city raises everything). The no-show rate of 5–15 % is an assumption, not data.
- **Weather is only as far ahead as the forecast.** For events beyond Open-Meteo's 16-day range, the app says the forecast is not available yet instead of guessing.
- **Free tiers set the pace and the quality.**
  - Gemini and Groq free quotas limit how many plans can run, per minute and per day. For example, `gemini-3.5-flash` allows 20 requests per day.
  - When the smart model's quota is used up, the reviewer runs on fallback models and can be harsher in the last round (see [Measured results](#6-measured-results)).
  - The rate limit is kept in memory per server instance, so it is a best effort, not a guarantee.
- **Three rounds at most.** If problems remain after round 3, the plan is marked "Approved with caveats" and the open issues are listed, rather than looping forever.
- **The LLM review can miss things.** The rule checks are exhaustive for what they cover. The review of safety, permissions and missing items is a model's judgement, and should be read as a second opinion.
- **The evaluation is small.** 14 golden cases written by the builder show that the pipeline behaves as designed; they are not a measure of plan quality on real events.
- **Translations are machine-made.** Hindi and Telugu plan content is translated by a model, and the interface strings were written with AI help; neither has been reviewed by a native-speaker editor. In the simulator and Insights, some secondary labels and the Methods paragraphs are in English.
- **Data Lab models use labelled assumptions.** They are not trained on past events. Priors such as no-show and walk-in rates are exported constants shown on each card, and inputs a plan does not contain start as labelled sample values. The Suite, the Ops Desk and the Data Lab are in English only.
- **CSP allows inline scripts.** The accessibility boot script and Next.js's own payload are inline, and there is no nonce middleware yet, so `script-src` includes `'unsafe-inline'`.
- **Ops Desk reading is rule-based.** Contract, meeting-note and message reading use patterns, not a language model, so unusual wording can be missed; the contract check is a review aid, not legal advice.
- **Permissions are reminders, not legal advice.** When the plan says a police or fire permission may be needed, check with the local authority.
- **No accounts and no saved plans.**
  - A plan lives in the open tab; export it (PDF, CSV, `.ics`) to keep it.
  - Insights sees a plan only in the tab where it was made.
  - Checklist ticks are saved in one browser only and do not sync between devices.

---

## 19. Repository structure

```text
trivega-sutra/                               one branch: main
├── README.md                                this file
├── PROMPTS.md                               prompts guide for judges
├── SECURITY.md                              keys, server-only calls, validation, rate limits, headers
├── CONTRIBUTING.md                          folder ownership, commands, checks
├── .github/workflows/ci.yml                 lint · typecheck · test · build on push to main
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
│   ├── QUALITY.md                           measured checks: tests, types, lint, build, headers
│   ├── LINKEDIN_POST.md                     the public write-up
│   └── screenshots/                         README screenshots (WebP)
├── scripts/                                 check-branches · check-size · check-secrets · smoke
├── app/
│   ├── layout.tsx, globals.css              fonts, tokens, shell
│   ├── icon.svg, favicon.ico, apple-icon.png  the favicon
│   ├── (site)/                              landing story · /plan · /how-it-works · /simulator · /insights · /live · /suite · /ops · /lab
│   └── api/                                 health · plan · replan · parse · translate · check · recover
├── components/
│   ├── plan/                                Agent Room, plan tabs, what-if, exports
│   ├── home/, site/, a11y/                  landing story, header, accessibility panel
│   ├── simulator/                           instant what-if simulator + en/hi/te strings
│   ├── insights/                            Insights dashboard + en/hi/te strings
│   ├── live/                                event live mode and recovery + en/hi/te strings
│   ├── suite/                               Event Intelligence Suite (24 partial tools)
│   ├── ops/                                 Operations Desk (13 tools)
│   ├── lab/                                 Data Lab (32 models)
│   ├── tour/                                guided tour
│   └── ui/                                  shadcn/ui
├── lib/
│   ├── contracts/                           zod schemas, types, fixtures (shared by all parts)
│   ├── engine/                              checks, health, quantities, budget LP, schedule,
│   │                                        due dates, diff, export, simulate (pure TS, tested)
│   ├── analytics/                           seeded Monte Carlo, sensitivity, plan and run statistics
│   ├── recovery/                            incident impact, recovery options, validation, apply
│   ├── intel/                               readiness, autopilot, queueing, vendors, concierge, sentiment, report…
│   ├── ops/                                 Ops Desk: feasibility, reminders, briefings, contracts, handover (pure TS)
│   ├── datasci/                             the 32 Data Lab models (pure TS, seeded)
│   ├── tools/                               Open-Meteo weather, fetch with timeout and retry
│   ├── agents/
│   │   ├── graph.ts                         the LangGraph state graph
│   │   ├── prompts/                         versioned system prompts + CHANGELOG.md
│   │   ├── recordings/                      recorded real runs for Replay mode
│   │   ├── eval/                            golden.json, run.ts, REPORT.md
│   │   └── scripts/                         try.ts, record.ts
│   ├── llm/                                 Gemini and Groq clients, structured(), fallback, cooldown, cache
│   ├── knowledge/                           7 playbooks, 12 guides, embeddings.json, search
│   ├── i18n/                                en · hi · te dictionaries and provider
│   ├── a11y/                                accessibility settings store
│   └── client/                              NDJSON stream client, run store, mock replay
├── public/
├── next.config.ts                           security headers, no X-Powered-By
├── .env.example                             every variable name, no keys
└── package.json
```

**Ground rules for contributions**

- No number shown to the user may come from a language model.
- Every estimate carries its "planning estimate" label and its rule; every assumption is labelled as one.
- Every interface string is available in all three languages.
- Every chart has a text table; every colour has an icon and a label.
- No keys in the repository, ever.

**Credits**

- Weather and geocoding: [Open-Meteo](https://open-meteo.com) (free, no key).
- Fonts: Google Fonts (Instrument Serif, Inter Tight, Space Mono, Noto Sans Devanagari, Noto Sans Telugu, Atkinson Hyperlegible), under the SIL Open Font License.
- UI components: [shadcn/ui](https://ui.shadcn.com) on Radix primitives.

---

## 20. Future scope

**None of the following is built.** These are the next steps if the project continues.

### Next steps

| What | Why it matters |
|---|---|
| **Edit-and-recheck** | Drag a schedule slot or change a budget line and have `/api/check` re-check instantly, with Devil's Advocate flagging new issues (the endpoint exists; the editing UI does not) |
| **Saved plans** | Keep plans in the browser, so Insights and the checklist survive a reload |
| **Generated documents** | Invitation text, a volunteer briefing and a permission letter drafted from the approved plan |
| **Vendor quotes** | Replace planning estimates with real quotes the organiser enters, and re-optimise the budget around them |
| **RSVP and check-in** | Let the guest count update itself from real responses and trigger a replan |
| **Live recovery with the agents** | Let Workhorse propose free-form recoveries and Devil's Advocate review them with the LLM layer too, alongside the engine's options (today the recovery runs in code only, so it works without AI quota) |
| **Push notices** | Send each owner's message by SMS or push instead of copy and WhatsApp share |
| **Shared plans** | Optional sign-in, so a committee can work on the same plan from several phones |

### Better planning

- More playbooks: sports day, cultural night, alumni meet, religious and community events.
- City-specific cost ranges and permission rules.
- Native-speaker review of the Hindi and Telugu strings, then more languages (Tamil, Kannada, Marathi, Bengali).

### Better checking and analytics

- More rule checks: vendor lead times as hard deadlines, and crowd density per square metre when the venue size is known.
- Correlated cost scenarios in the Monte Carlo model (city and season factors), and no-show rates learned from real RSVP data.
- A larger golden set, scored by people who organise events.
- A reviewer that compares the plan with the organiser's previous events.

---

<div align="center">

Built solo for **PromptWars x Syntax Squad** (Hack2skill), 9 December 2026.

[**▶ Live app**](https://trivega-sutra.vercel.app/) · [**LinkedIn post**](https://www.linkedin.com/posts/vidur-bandaru_promptwars-syntaxsquad-hack2skill-ugcPost-7536301533492084736-p97H/) · [**Source**](https://github.com/Vidur-2007/TrivegaSutra)

_त्रिवेग सूत्र — three minds in motion, one vision in perfection._

</div>

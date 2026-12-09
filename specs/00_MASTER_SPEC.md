# 00 — TRIVEGA SUTRA: master build spec

Every Claude Code session reads this file first. Sessions A, B and C then read their own spec (01, 02, 03). If a part spec disagrees with this file, this file wins.

## 1. The product

**TRIVEGA SUTRA** (त्रिवेग सूत्र) — *The Intelligence Behind Every Event.*
Tagline: "Three minds in motion, one vision in perfection."

Problem statement (PromptWars x Syntax Squad, "The Agent Trio — AI Event Planner"), verbatim:

> Organising an event, whether it's a college fest, workshop or birthday party, means deciding the schedule, splitting a limited budget and keeping track of many small tasks. Doing this by hand takes time, and problems like overspending, clashing timings or forgotten items often show up too late. A single AI can draft a plan quickly, but it may not catch its own mistakes.
>
> Your challenge is to build and deploy an AI Event Planner web app where the user enters the event type, date, budget and number of guests, and three AI agents work as a team to create a schedule, budget split and checklist:
> - Mastermind: breaks the task into steps and assigns them
> - Workhorse: completes each step
> - Devil's Advocate: checks for mistakes and risks, and sends work back to be fixed
>
> The goal is a plan that is practical, checked and ready to use.

What we build: the user enters event type, date, budget, guests (plus optional city, timing, venue type, preferences and accessibility needs). Three agents plan it live on screen:

- **Mastermind** reads the request, retrieves the right event playbook, breaks the job into steps (schedule, budget, checklist, risks) with constraints, and assigns each step to the Workhorse.
- **Workhorse** completes each step as structured data. Its first draft is fast (Groq). On revision it uses deterministic tools: the schedule placer and the budget optimiser.
- **Devil's Advocate** checks every step in two layers: (1) deterministic rule checks in code (budget totals, time overlaps, buffers, setup/teardown, guest-count quantities, deadline order, contingency, accessibility); (2) an LLM review on a different model family (Gemini) for safety, weather, permissions and missing items. It sends failed work back with specific, evidence-based objections. The Workhorse fixes, the Devil's Advocate re-checks. Maximum 3 rounds.

Principles that every part follows:

1. **No agent does arithmetic that reaches the user.** Totals, overlaps, quantities, due dates and the health score are computed in code (`lib/engine`). LLMs plan, reason, explain and translate.
2. **No planted mistakes.** The objections shown are real problems found in real drafts. If a draft is clean, the Devil's Advocate says so and still reviews risks.
3. **Every number is real or labelled.** Quantities and cost ranges come from a playbook of planning rules of thumb and are labelled "planning estimate". Weather comes from Open-Meteo. Nothing is presented as an official standard.
4. **Usable by everyone.** English, हिन्दी, తెలుగు throughout; full accessibility options (§6); the plans themselves account for guests with disabilities.

### 1.1 The 90-second hero demo

1. Landing story → "Plan an event".
2. Tap the sample chip "College fest · 500 guests · ₹2,00,000" (date about 3 weeks ahead, outdoor, Hyderabad, 4 wheelchair users).
3. Agent Room: Mastermind's brief and step list appear; the Workhorse fills schedule, budget and checklist; the Devil's Advocate raises objections as red cards with evidence ("Main stage: 'DJ night' 17:30–19:00 overlaps 'Prize distribution' 18:30–19:00"; "Budget lines total ₹2,14,000 against ₹2,00,000"; "No setup slot before 09:00 opening"). Health score shows round 1.
4. Round 2: fixes stream in green, each tied to the objection it resolves; health score rises; plan approved.
5. Plan tabs: Schedule timeline, Budget donut and table, Checklist with computed due dates, Risks (including real weather), Quantities, Accessibility.
6. What-if: change to 700 guests and ₹1,80,000. Agents replan only affected steps; the diff shows "Catering +₹…, volunteers 20 → 28, …".
7. Switch language to తెలుగు; export PDF and calendar file.

## 2. Event facts and rules (official guidelines + organiser announcements)

- Problem released 09:00 IST, 9 Dec 2026. Ideal submission 13:00. Leaderboard freeze and end of submissions 14:00. Late entries not accepted.
- Submit three public links on the Hack2skill Submissions tab: GitHub repo (code, prompts used, README.md that describes the project, how it was built, key prompts, how to run it, and the live link), live deployment URL, LinkedIn post (tags Syntax Squad and Hack2skill, includes the repo link). Maximum 2 submission attempts.
- Repository: public; created on event day after the start; commit history may be checked; **under 10 MB; exactly one branch**; no secrets.
- Any AI tool allowed; open-source libraries and frameworks allowed; no pre-built project code or third-party templates. Official scaffolding commands (`create-next-app`, `shadcn init`) are fine.
- Solo; no help from other people. Do not share answers, prompts or solutions with other participants during the round.
- Repository must stay public and accessible during evaluation (after 14:00 too). Never commit API keys, passwords or other secrets to the public repo; use AI responsibly (no harmful, misleading, plagiarised or inappropriate content).
- Before submitting: verify all three links open publicly in a private window; repo public, under 10 MB, one branch.
- Participant constraints: free APIs only, no paid services, mobile responsive, Chrome and Edge.

Judging (100 points, panel of judges):

| Parameter | What judges assess | Points | How we earn it |
|---|---|---|---|
| Creativity & Innovation | Originality of approach | 20 | Live Agent Room with real objections and fixes, cross-model review, health score across rounds, what-if replanning with diff, trilingual, accessibility-aware plans, story landing |
| Problem-Solving | Solving the given challenge | 20 | All three named agents with exactly the named roles; schedule, budget split and checklist all produced, checked and fixed |
| Output Quality | Usefulness, completeness, working state | 20 | Deployed, fast, no dead buttons; plan is ready to use: interactive checklist, exports (PDF, CSV, .ics) |
| Prompt Clarity | Documented prompts | 15 | `PROMPTS.md` index, structured specs and phase prompts, versioned agent system prompts with a changelog of edge-case fixes, `docs/PROMPT_LOG.md` |
| Accuracy & Relevance | Output addresses the task | 15 | Deterministic engine for every number; LP budget optimiser; critical-path due dates; real weather |
| Presentation | README, explanation, LinkedIn | 10 | README with live link, screenshots, architecture diagram, agent walkthrough, key prompts; How it works page; LinkedIn post |

Tie-break: Output Quality, then Creativity, then earlier submission time. Submit early; do not spend the second attempt unless something is broken.

## 3. Features

P0 must ship. P1 is what wins; build it after P0 works end to end. P2 only if P0 and P1 are done by 11:50.

P0
1. Event form: type (college fest, workshop, birthday, conference, wedding, corporate, custom), date, start and end time, budget (₹), guests; optional city, venue type (indoor / outdoor / mixed), preferences, accessibility needs (wheelchair users count, hearing support, visual support, quiet room).
2. Sample chips that fill the form (college fest, workshop, birthday).
3. Mastermind: brief, steps with dependencies, assignment, constraints, playbook used.
4. Workhorse: schedule (setup, activities, meals, breaks, teardown, spaces, owners).
5. Workhorse: budget split by category with contingency.
6. Workhorse: checklist (tasks, owner roles, durations, dependencies, priority); due dates computed by critical path.
7. Devil's Advocate: deterministic rule checks (§2 of spec 02).
8. Devil's Advocate: LLM review for risks, safety, permissions, missing items.
9. Send-back loop: objections → Workhorse revision → re-check, max 3 rounds; final status approved, approved with caveats, or infeasible with options.
10. Agent Room: live streamed view of the three agents, objections as red cards, fixes as green cards, round counter, agent graph.
11. Plan view tabs: Schedule, Budget, Checklist, Risks, Quantities, Accessibility.
12. Interactive checklist with progress, saved in the browser.
13. Trilingual UI (EN / हि / తె) and plan output in the chosen language.
14. Accessibility panel (§6).
15. Deployed on Vercel; mobile responsive; Chrome and Edge.

P1
16. Plan health score (0–100) per round, animated.
17. Version diff: v1 vs final, each change linked to the objection that caused it.
18. What-if replanning: guests, budget, date, "a vendor cancels"; only affected steps rerun; diff shown.
19. "Why?" on every schedule slot, budget line and task (rationale).
20. Quantities in code: food portions, water, chairs, tables, volunteers, first-aid kits, dustbins, accessible seats (labelled planning estimates).
21. Real weather risk via Open-Meteo for outdoor or mixed events within the forecast range.
22. Natural-language and voice input that fills the form, in any of the three languages.
23. Exports: PDF (print layout), checklist CSV (UTF-8 with BOM), calendar `.ics` of task deadlines.
24. Indian formatting: ₹ with lakh grouping, per-guest cost.
25. Model fallback Gemini ⇄ Groq; labelled Replay of a recorded real run if both fail.
26. Landing story (5 chapters) and How it works page.
27. Edge cases handled (§3 of spec 03).

P2
28. Edit a budget line or move a slot; engine re-checks instantly; Devil's Advocate flags new issues.
29. Generated documents: invitation text, volunteer briefing, permission letter.
30. Saved plan history in the browser.

Not building: login, database, vendor marketplace, RSVP/QR check-in, live event-day monitoring, Temporal, FastAPI, Postgres, Redis, Docker, MCP servers.

## 4. Tech stack (fixed)

One Next.js app (App Router, TypeScript strict) deployed as one Vercel project. Everything is installed once in Step 0.

- UI: Tailwind CSS v4, shadcn/ui (Radix), `motion` (import from `motion/react`), `lenis`, `@xyflow/react`, `recharts`, `zustand`, `@tanstack/react-query`, `lucide-react`, `sonner`, `cmdk`, `three` + `@react-three/fiber` (optional for the landing), fonts via `next/font/google`: Instrument Serif, Inter Tight, Space Mono, Noto Sans Devanagari, Noto Sans Telugu, Atkinson Hyperlegible (easy-read font option).
- Agents: `@langchain/langgraph`, `@langchain/core`, `@langchain/google-genai`, `@langchain/groq`, `zod`.
- Engine: `javascript-lp-solver` (budget allocation), `graphology` (task dependency graph), `date-fns`, own scheduler and critical-path code.
- Knowledge: `minisearch` (keyword search) + Gemini embeddings precomputed into a JSON file.
- Utilities: `nanoid`, `clsx`, `tailwind-merge`.
- Tests: `vitest`, `@testing-library/react`, `jsdom`; `tsx` and `dotenv` for scripts.
- Free external services: Gemini API (Google AI Studio key), Groq API, Open-Meteo forecast and geocoding (no key), browser Web Speech API.
- Model IDs are never hardcoded from memory. Step 0 lists models from both APIs and writes chosen IDs to `.env.example` and `docs/DECISIONS.md`: `MODEL_GEMINI_SMART` (newest stable Gemini Flash), `MODEL_GEMINI_FAST` (Flash-Lite), `MODEL_GEMINI_EMBED`, `MODEL_GROQ_WORKER` (strongest Groq model with reliable JSON/structured output), `MODEL_GROQ_FAST` (small, fast).
- Library APIs change between versions. Before using an API, read the installed type definitions in `node_modules`. Do not guess.

## 5. Repository layout and ownership

```
trivega-sutra/                       one branch: main
├─ README.md  PROMPTS.md             written in phase 3 (participant / session 0)
├─ package.json  package-lock.json   Step 0 only
├─ next.config.ts  tsconfig.json  vitest.config.ts  postcss.config.mjs  components.json   Step 0 only
├─ .gitignore  .env.example          Step 0 only
├─ specs/  prompts/                  these 7 files
├─ docs/  PROMPT_LOG.md  DECISIONS.md  ARCHITECTURE.md  screenshots/
├─ scripts/  check-branches.sh  check-size.sh  check-secrets.sh  smoke.sh
├─ lib/contracts/                    Step 0 only: zod schemas, types, fixtures
├─ app/
│  ├─ layout.tsx  globals.css        A (created in Step 0, owned by A after)
│  ├─ (site)/**                      A: landing, /plan, /how-it-works
│  └─ api/**                         B: route handlers
├─ components/**                     A (components/ui from shadcn too)
├─ lib/i18n/**  lib/client/**  lib/a11y/**   A
├─ public/**                         A
├─ lib/engine/**  lib/tools/**       B
└─ lib/agents/**  lib/llm/**  lib/knowledge/**   C (agent system prompts in lib/agents/prompts/)
```

Ownership rule: a session never creates, edits or deletes a file outside the paths it owns. Shared files (`package.json`, lockfile, configs, `lib/contracts`) are changed only by the participant or session 0 between phases.

Each session keeps a `STATUS.md` in its main folder (`app/(site)/STATUS.md`, `lib/engine/STATUS.md`, `lib/agents/STATUS.md`): done, in progress, blocked, contract requests, dependency requests, known bugs.

## 6. Accessibility (all parts)

Interface (session A):
- Accessibility panel in the top bar (person icon), settings saved in the browser: text size 100 / 115 / 130 %, high-contrast theme, reduce motion (overrides the OS setting both ways), easy-read font (Atkinson Hyperlegible), simple view (no particles or 3D, linear single-column layout, no auto-animations), read aloud (speech synthesis of the current plan section), voice input.
- WCAG 2.2 AA: contrast 4.5:1 for text, visible focus rings, skip link, landmarks, one h1 per page, labelled controls, 44 px targets, full keyboard path through the hero flow, no information by colour alone (status uses icon + text), `aria-live="polite"` narration of agent progress in short sentences, every chart has a text table alternative, `lang` attribute follows the chosen language, `prefers-reduced-motion` respected by default.

Plans (sessions B and C):
- Accessibility needs are part of the input. Quantities include accessible seats. The Workhorse adds accessibility tasks (ramp check, accessible toilet, reserved front seating, sign-language interpreter or live captions when hearing support is requested, large-print or audio programme when visual support is requested, quiet room). The Devil's Advocate has rule checks that fail when stated needs have no matching task or budget line.

## 7. Languages (all parts)

- UI strings: `lib/i18n/{en,hi,te}.ts` typed dictionaries, React context, switcher EN / हि / తె in the top bar, saved in the browser. No i18n routing library.
- Agents plan in English internally. A final translator node (Gemini) translates human-readable fields (titles, notes, rationale, objections, risks) into the chosen language; IDs, numbers, times, amounts are never sent for translation and never changed.
- Free-text input may be in any of the three languages; the parser handles it.
- Formatting: `Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })` for money in all languages; dates with `Intl.DateTimeFormat` in `en-IN`, `hi-IN`, `te-IN`.
- Fonts: Noto Sans Devanagari and Noto Sans Telugu with line-height 1.6 for Indic text.

## 8. Shared contract (`lib/contracts`, written in Step 0)

zod schemas with inferred types. Field lists below are the minimum; Step 0 may add optional fields.

- `Language = 'en' | 'hi' | 'te'`
- `EventInput`: `eventType` (enum incl. `custom`), `customType?`, `title?`, `date` (YYYY-MM-DD), `startTime` and `endTime` (HH:mm), `days` (1–3, default 1), `budget` (integer ₹, ≥ 0), `guests` (integer ≥ 1), `city?`, `venueType` (`indoor | outdoor | mixed`), `preferences?` (≤ 500 chars), `accessibility` `{ wheelchairUsers: number, hearingSupport: boolean, visualSupport: boolean, quietRoom: boolean, notes?: string }`, `language`.
- `MastermindBrief`: `summary`, `objectives[]`, `constraints[]`, `assumptions[]`, `playbookIds[]`, `steps: { id, kind: 'schedule' | 'budget' | 'checklist' | 'risks', goal, constraints[], dependsOn[] }[]`.
- `ScheduleItem`: `id`, `day`, `start`, `end` (HH:mm), `title`, `kind` (`setup | activity | meal | break | ceremony | teardown`), `space`, `ownerRole`, `notes?`, `rationale`.
- `BudgetLine`: `id`, `category`, `amount` (integer ₹), `minAmount?`, `maxAmount?`, `priority` (1–5), `rationale`.
- `Budget`: `total`, `contingency`, `lines[]`, `perGuest`.
- `Task`: `id`, `title`, `category`, `ownerRole`, `durationDays`, `dependsOn[]`, `priority` (`high | medium | low`), `dueDate?` (computed), `status` (`todo | doing | done`), `rationale`.
- `Risk`: `id`, `title`, `category`, `severity` (1–5), `likelihood` (1–5), `mitigation`, `source` (`rule | llm | weather`).
- `Quantities`: `foodPortions`, `waterLitres`, `chairs`, `tables`, `volunteers`, `firstAidKits`, `dustbins`, `accessibleSeats`, `notes[]`.
- `Objection`: `id`, `round`, `checkId`, `severity` (`blocker | major | minor`), `step` (`schedule | budget | checklist | risks`), `evidence` (contains the actual numbers or times), `affectedIds[]`, `suggestedFix`, `source` (`rule | llm`), `status` (`open | fixed | waived`).
- `Review`: `round`, `passed`, `healthScore` (0–100), `objections[]`, `checks: { id, label, passed }[]`.
- `Change`: `path`, `before`, `after`, `reason`, `objectionId?`. `Diff`: `fromVersion`, `toVersion`, `changes[]`.
- `Plan`: `id`, `version`, `input`, `brief`, `schedule[]`, `budget`, `checklist[]`, `risks[]`, `quantities`, `reviews[]`, `healthScore`, `status` (`approved | approved_with_caveats | infeasible`), `options?` (for infeasible: alternatives such as fewer guests or more budget), `language`, `translations?`, `createdAt`.
- `ReplanRequest`: `{ plan, change: { kind: 'guests' | 'budget' | 'date' | 'vendor_cancel' | 'custom', value, note? } }`.
- `ParseRequest`: `{ text, language }` → partial `EventInput` plus `missing[]`.
- `StreamEvent` (one JSON object per line, NDJSON): `{ seq, ts, type, agent?, data }` with `agent` ∈ `mastermind | workhorse | devils_advocate | translator | system` and `type` ∈:
  - `run.started` `{ runId, mode: 'plan' | 'replan' }`
  - `agent.started` `{ task }`
  - `agent.message` `{ text }` — one short user-facing line, no hidden reasoning
  - `step.assigned` `{ step }`
  - `tool.called` `{ tool, args }` / `tool.result` `{ tool, ok, summary, ms }`
  - `retrieval.hits` `{ query, hits: { id, title, score }[] }`
  - `draft.section` `{ section: 'schedule' | 'budget' | 'checklist' | 'risks' | 'quantities', version, value }`
  - `review.completed` `{ review }`
  - `objection.raised` `{ objection }`
  - `fix.applied` `{ objectionId, change }`
  - `plan.version` `{ version, healthScore, diff? }`
  - `run.completed` `{ plan, metrics }` with `metrics` `{ totalMs, llmCalls, toolCalls, rounds, modelsUsed[], fallbacks, cacheHits }`
  - `run.failed` `{ code, message, recoverable }`
- Engine function signatures (implemented by B, stubbed in Step 0): see spec 02 §2.
- Agent entry points (implemented by C, stubbed in Step 0): `runPlan(input, ctx)` and `runReplan(req, ctx)` where `ctx = { emit(e), signal }`, returning `Plan`.
- Fixtures: `lib/contracts/fixtures.ts` with the college-fest sample input and one complete realistic `StreamEvent[]` run (2 rounds, 3 objections, approved), used by A's mock mode and the Step-0 agent stub.

Contract change protocol: sessions never edit `lib/contracts`. A session that needs a change writes it under "Contract requests" in its STATUS.md and keeps a local extension type meanwhile. The participant applies agreed, additive changes between phases.

## 9. Git rules (verbatim in every prompt)

```text
GIT RULES (non-negotiable)
- This repository has exactly one branch: main. Never create, check out, or push any other branch.
- Never run: git branch <name>, git checkout -b, git switch -c, git worktree add, git stash branch, git push origin <anything other than main>.
- Never use subagents or tools with worktree isolation; they create branches.
- Commit only your own folders: git commit -m "<type>(<part>): <message>" -- <your paths>. Never git add -A or git add .
- Do not push. Only the participant pushes, with: git push origin main.
- If git reports index.lock, wait 5 seconds and retry. Never delete the lock file while another session might be committing.
- Never commit node_modules, .next, build output, .env files, videos, large images or model files. The repo must stay under 10 MB.
- Before finishing any task, run git branch -a and confirm the only branches listed are main and remotes/origin/main. If any other branch exists, stop and tell the participant.
```

Dependency rule: never run `npm install`, `npm uninstall` or edit `package.json`. Every dependency is installed in Step 0. If you need a package, write it under "Dependency requests" in your STATUS.md and tell the participant; carry on with something else.

Build-safety rule: the three sessions share one app. Never leave a saved file with a broken import or a type error for more than a minute; the other sessions' dev server reads it too. Run `npx tsc --noEmit -p .` before every commit. If it fails because of another session's folder, do not touch their files; tell the participant.

## 10. Secrets

Keys live only in `.env.local` (gitignored) and in Vercel environment variables. Never in code, logs, error messages, the UI, the README or screenshots. All model calls happen in route handlers or server-only modules (`import 'server-only'`). `scripts/check-secrets.sh` fails on `AIza[0-9A-Za-z_-]{30,}`, `gsk_[0-9A-Za-z]{20,}`, `sk-[0-9A-Za-z]{20,}` in tracked or staged files; it runs in the pre-push hook.

## 11. Time plan (IST)

| Time | What | Who |
|---|---|---|
| 09:35–09:55 | Step 0: repo, scaffold, all dependencies, contracts, stubs, scripts, hooks | session 0 |
| 09:55–11:00 | Phase 1: vertical slice. A real plan run streams end to end into the Agent Room | A, B, C in parallel |
| 11:00 | First push; connect Vercel; first live deploy | participant |
| 11:00–12:00 | Phase 2: rest of P0, then P1 | A, B, C |
| 12:00 | Feature freeze | — |
| 12:00–12:30 | Phase 3a: fix, polish, accessibility and language pass, tests | A, B, C |
| 12:30–12:45 | Phase 3b: README, PROMPTS.md, final deploy, LinkedIn post | session 0 + participant |
| 12:50 | Submit attempt 1 | participant |
| 14:00 | Hard deadline. Attempt 2 only for a broken link. | — |

## 12. Definition of done (each part)

1. `npx tsc --noEmit -p .` and its tests pass.
2. Every P0 item it owns works against the other parts' real code.
3. STATUS.md current.
4. `git log --name-only` for its commits shows only its owned paths.
5. `scripts/check-branches.sh`, `scripts/check-size.sh`, `scripts/check-secrets.sh` pass.

## 13. Prompt documentation (Prompt Clarity, 15 points)

- `docs/PROMPT_LOG.md`: every prompt sent to every session, in this shape:
  ```
  ### 10:42 · Session C · Fix: planner invents step ids
  Intent: …
  Prompt: <exact text>
  Outcome: …
  Iteration: <follow-up prompt and why>
  ```
- `lib/agents/prompts/*.md`: one system prompt per agent node, with a header (`version`, `role`, `output schema`), and `lib/agents/prompts/CHANGELOG.md` recording each revision with the edge case that caused it and the before/after result.
- `PROMPTS.md` at the root: a two-minute guide for judges — how prompts are layered (specs → phase prompts → agent system prompts), one excerpt of each, and two or three real before/after iterations.

## 14. Submission checklist

- [ ] Live URL works on phone and desktop, Chrome and Edge, in all three languages, with accessibility options.
- [ ] README: live link at top, pitch, screenshots, features, architecture diagram (Mermaid), the three agents and the loop, how it was built, key prompts, how to run, honest notes (planning estimates, free tiers).
- [ ] PROMPTS.md and docs/PROMPT_LOG.md complete.
- [ ] `git branch -a` shows only main; repo under 10 MB; no secrets.
- [ ] LinkedIn post public, tags Syntax Squad and Hack2skill, includes repo link and live link.
- [ ] Submitted by 12:50 IST.

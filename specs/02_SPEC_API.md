# 02 — Session B: Platform (API routes, rules engine, tools)

Read `specs/00_MASTER_SPEC.md` first. You own: `app/api/**`, `lib/engine/**`, `lib/tools/**`. Nothing else.

Goal: the deterministic core that makes the plan accurate, and the HTTP layer that streams the agents to the browser. Everything in `lib/engine` is pure TypeScript (no network, no LLM), fully unit-tested, and used by the Devil's Advocate and the Workhorse as tools (session C imports it).

## 1. Route handlers (Node runtime, `export const runtime = 'nodejs'`, `export const maxDuration = 300` on streaming routes)

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/api/health` | — | `{ ok, providers: { gemini, groq: 'configured' | 'missing' }, mode: 'live' | 'replay', version }` |
| POST | `/api/plan` | `EventInput` | NDJSON stream of `StreamEvent` (Content-Type `application/x-ndjson`, `Cache-Control: no-cache, no-transform`) |
| POST | `/api/replan` | `ReplanRequest` | NDJSON stream |
| POST | `/api/parse` | `ParseRequest` | `{ input: Partial<EventInput>, missing: string[] }` (calls C's `parseRequest`) |
| POST | `/api/translate` | `{ plan, language }` | `{ translations }` (calls C's `translatePlan`; used when the user switches language after a run) |

Streaming implementation: create a `ReadableStream`; `emit(e)` assigns `seq` and `ts`, validates against the contract in development, and enqueues `JSON.stringify(e) + '\n'`. Call C's `runPlan(input, { emit, signal })` (import from `lib/agents`). On completion emit `run.completed`; on error emit `run.failed` with a safe message (never a raw provider error, never anything that could contain a key) and log the full error server-side. Abort when `request.signal` aborts. Send `agent.message` from `system` every 10 s of silence as a heartbeat ("Still working…").

Input validation: every body parsed with the contract zod schema; 400 with `{ error: { code, message, details } }` on failure. Caps: `preferences` 500 chars, free text 1 000 chars, guests ≤ 20 000, budget ≤ ₹10,00,00,000, days ≤ 3.

Rate limiting: best-effort in-memory token bucket per IP (`x-forwarded-for`), 6 plan/replan requests per minute; 429 with `Retry-After`. Protects the free AI quotas during judging.

Mode: if neither key is configured, or `ENGINE_MODE=replay`, `/api/plan` streams C's recorded run (C exports `replayRun`) and `run.started` carries `mode: 'replay'` so the UI shows the Replay badge.

## 2. Rules engine (`lib/engine`)

Step 0 creates these signatures as simple stubs. Replace them with full implementations; never change a signature without a contract request.

```ts
computeQuantities(input: EventInput, playbook: Playbook): Quantities
allocateBudget(input: EventInput, proposal: BudgetProposal, playbook: Playbook): { budget: Budget; feasible: boolean; shortfall?: number; options?: string[] }
placeSchedule(input: EventInput, items: ScheduleItem[], rules: ScheduleRules): ScheduleItem[]
computeDueDates(input: EventInput, tasks: Task[]): { tasks: Task[]; criticalPath: string[]; cycles: string[][] }
runChecks(plan: PlanDraft, input: EventInput): { checks: CheckResult[]; objections: Objection[] }
healthScore(checks: CheckResult[], objections: Objection[]): number
diffPlans(a: Plan, b: Plan, objections: Objection[]): Diff
toCsv(plan: Plan, lang: Language): string
toIcs(plan: Plan, lang: Language): string
```

`Playbook`, `BudgetProposal`, `ScheduleRules`, `PlanDraft`, `CheckResult` are defined in `lib/contracts` by Step 0. Playbook data itself is written by C (`lib/knowledge/playbooks`).

### 2.1 Quantities (`quantities.ts`)
Inputs: guests, days, event duration in hours, event type, meals in the schedule, accessibility. Per-type ratios come from the playbook (C writes them; each ratio carries a `source` note "planning rule of thumb"). Formulas, all rounded up:
- food portions = guests × meals × (1 + wastage buffer from playbook, default 0.1)
- water litres = guests × litres per person per hour × hours (playbook), minimum 1 L per guest per day
- chairs = guests × seated ratio (playbook) + accessible seats; tables = chairs ÷ seats per table
- volunteers = ceil(guests ÷ guests per volunteer) (playbook), minimum 2
- first-aid kits = max(1, ceil(guests ÷ 250)); dustbins = ceil(guests ÷ 50)
- accessible seats = wheelchairUsers + ceil(guests × 0.01)
Every quantity lists the rule in `notes[]`.

### 2.2 Budget allocation (`budget.ts`, uses `javascript-lp-solver`)
The Workhorse proposes categories with priority (1–5) and optional min/max. The playbook gives per-guest min and max cost ranges per category for the event type. Build an LP:
- variables: amount per category
- constraints: each amount between max(proposal min, playbook min × guests) and min(proposal max, playbook max × guests); sum = total − contingency; contingency = max(5 %, playbook contingency %) of total, rounded to ₹100
- objective: maximise Σ priority × amount ÷ (playbook typical × guests) — spends where it matters most within realistic bounds
- round every amount to ₹100 and push the rounding remainder into the highest-priority line so the sum is exact
- infeasible (sum of minimums > available): return `feasible: false`, `shortfall`, and options computed in code: guests that fit the budget, budget that fits the guests, categories to drop. These drive the "infeasible" plan status.
`perGuest = total ÷ guests`.

### 2.3 Schedule placement (`schedule.ts`)
Given the event window (start, end, days) and items with durations and order: place items sequentially per space; insert setup before the opening (playbook minutes by type, default 60) and teardown after (default 45); buffer between items (default 10 min); keep fixed-time items (ceremonies with a requested time) fixed and flow others around them; ensure a meal or break every 4 hours for events longer than 4 hours. Returns the repaired schedule. Used by the Workhorse to fix schedule objections.

### 2.4 Due dates (`checklist.ts`, uses `graphology`)
Build a directed graph of tasks by `dependsOn`. Detect cycles (return them). Compute latest-finish dates backwards from the event date: a task's due date = min(due date of dependents) − their duration; tasks without dependents are due 1 day before the event unless they are event-day tasks. Critical path = longest chain. Clamp: never earlier than today; if a due date would be in the past, keep today and flag it.

### 2.5 Rule checks (`checks.ts`)
Each check has an id, a label (English; C translates), the affected step and severity. Each failure becomes an `Objection` with `evidence` containing the real values.

| id | Step | Severity | Fails when |
|---|---|---|---|
| `budget.sum` | budget | blocker | lines + contingency ≠ total (±₹1) |
| `budget.over` | budget | blocker | any total above the input budget |
| `budget.contingency` | budget | major | contingency < 5 % |
| `budget.negative` | budget | blocker | any line < 0 |
| `budget.range` | budget | major | a line outside its playbook per-guest range |
| `budget.food_realistic` | budget | major | catering per guest below playbook minimum |
| `schedule.overlap` | schedule | blocker | two items in the same space overlap |
| `schedule.window` | schedule | major | an item outside start–end (except setup/teardown) |
| `schedule.setup` | schedule | major | no setup item before the first activity |
| `schedule.teardown` | schedule | minor | no teardown after the last activity |
| `schedule.buffer` | schedule | minor | gap < 5 min between consecutive items in a space |
| `schedule.meal` | schedule | major | event > 4 h with no meal or break |
| `schedule.duration` | schedule | major | an item shorter than 5 min or longer than the window |
| `checklist.cycle` | checklist | blocker | dependency cycle |
| `checklist.past_due` | checklist | major | due date before today |
| `checklist.coverage` | checklist | major | a budget category or schedule space with no task |
| `checklist.owner` | checklist | minor | a task without owner role |
| `input.date_past` | risks | blocker | event date before today |
| `input.capacity` | risks | major | guests above the stated venue capacity (if provided) |
| `a11y.wheelchair` | checklist | major | wheelchairUsers > 0 with no ramp/accessible-access task |
| `a11y.hearing` | checklist | major | hearingSupport with no interpreter/captions task or budget |
| `a11y.visual` | checklist | major | visualSupport with no large-print/audio task |
| `a11y.quiet` | checklist | minor | quietRoom requested with no quiet-room task |
| `quantities.match` | budget | major | catering line too small for food portions × playbook minimum cost per portion |

### 2.6 Health score (`health.ts`)
Start at 100; subtract 25 per blocker, 10 per major, 3 per minor (open objections only); floor 0. Same function for rule and LLM objections.

### 2.7 Diff (`diff.ts`)
Compare plan versions by item id: added, removed, changed fields (times, amounts, owners, due dates). Attach the objection id when a `fix.applied` event links them.

### 2.8 Exports (`export.ts`)
CSV: columns Task, Owner, Priority, Due date, Status, Category, with UTF-8 BOM, localized headers. ICS: one all-day VEVENT per task due date plus a VEVENT for the event itself; valid line folding and CRLF; UID from task id. Both are pure functions (A calls them client-side too).

## 3. Tools (`lib/tools`)

- `weather.ts`: `getWeatherRisk(city, date)` — Open-Meteo geocoding `https://geocoding-api.open-meteo.com/v1/search?name=<city>&count=1` then forecast `https://api.open-meteo.com/v1/forecast?latitude=..&longitude=..&daily=precipitation_probability_max,temperature_2m_max,temperature_2m_min&timezone=auto&start_date=<date>&end_date=<date>`. If the date is beyond the forecast range, return `{ available: false, note }`. 8 s timeout, one retry, cached for 30 minutes per city+date. Returns a summary and a `Risk` when rain probability ≥ 40 % or max temperature ≥ 38 °C for outdoor/mixed events.
- `http.ts`: fetch with timeout, retry, size cap.

## 4. Tests (vitest, no network)
- quantities for 500 guests college fest match hand-computed values
- LP allocation sums exactly to total − contingency; respects bounds; infeasible case returns shortfall and options
- scheduler removes overlaps and inserts setup/teardown/buffers; fixed items stay fixed
- due dates and critical path on a small DAG; cycle detection
- each check fires on a crafted failing draft and passes on a clean one
- health score arithmetic
- CSV has BOM and escapes commas/quotes; ICS has CRLF and folded lines
- route handlers: `/api/plan` validation 400; stream emits valid NDJSON ending in `run.completed` with the Step-0 stub agent; rate limit 429

## 5. Definition of done (B)
Master §12, plus: all checks in §2.5 implemented and tested; `/api/plan` streams C's real graph end to end on Vercel within 90 s for the hero input; replay mode works with no keys.

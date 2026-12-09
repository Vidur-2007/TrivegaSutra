/**
 * Data Lab: 32 small, deterministic data-science models for event decisions.
 *
 * No AI calls and no invented facts: every input is the plan, the playbook, or numbers the
 * organiser types. Where a model needs a prior (no-show rate, walk-in rate, transition odds,
 * weights) it is an exported constant, so the UI can label it as an assumption.
 * Monte Carlo models use fixed seeds: the same inputs always give the same answer.
 *
 * One module per group on the /lab page:
 *   attendance.ts  1–5   attendance, registration velocity, no-shows, session demand, walk-ins
 *   crowd.ts       6–10  queues (Erlang C), density grid, utilisation, movement (Markov), gates
 *   finance.ts     11–16 anomalies, final cost, budget risk, benchmark, revenue, break-even
 *   logistics.ts   17–21 vendor reliability, delivery delay, inventory, food waste, volunteers
 *   engagement.ts  22–27 engagement, drop-off, satisfaction, topics, sentiment, k-means
 *   risk.ts        28–32 risk probability, propagation, PERT, weather, incident patterns
 */
export * from "./attendance";
export * from "./crowd";
export * from "./finance";
export * from "./logistics";
export * from "./engagement";
export * from "./risk";
export { parseNums, type Range } from "./util";

/**
 * Function signatures shared across sessions (spec 02 §2, spec 03 §1).
 * `lib/engine` (session B) and `lib/agents` (session C) implement these;
 * Step 0 ships stubs that satisfy them. Never change a signature without a contract request.
 */
import type {
  Budget,
  BudgetProposal,
  CheckResult,
  Diff,
  EmittedEvent,
  EventInput,
  Language,
  Objection,
  ParseResult,
  Plan,
  PlanDraft,
  Playbook,
  Quantities,
  ReplanRequest,
  ScheduleItem,
  ScheduleRules,
  Task,
} from "./schemas";

// ───────────────────────────── rules engine (B, lib/engine) ─────────────────────────────

export type AllocateBudgetResult = {
  budget: Budget;
  feasible: boolean;
  /** ₹ missing when infeasible */
  shortfall?: number;
  /** human-readable alternatives computed in code when infeasible */
  options?: string[];
};

export type DueDatesResult = {
  tasks: Task[];
  criticalPath: string[];
  cycles: string[][];
};

export type ChecksResult = {
  checks: CheckResult[];
  objections: Objection[];
};

export type ComputeQuantities = (input: EventInput, playbook: Playbook) => Quantities;
export type AllocateBudget = (input: EventInput, proposal: BudgetProposal, playbook: Playbook) => AllocateBudgetResult;
export type PlaceSchedule = (input: EventInput, items: ScheduleItem[], rules: ScheduleRules) => ScheduleItem[];
export type ComputeDueDates = (input: EventInput, tasks: Task[]) => DueDatesResult;
export type RunChecks = (plan: PlanDraft, input: EventInput) => ChecksResult;
export type HealthScore = (checks: CheckResult[], objections: Objection[]) => number;
export type DiffPlans = (a: Plan, b: Plan, objections: Objection[]) => Diff;
export type ToCsv = (plan: Plan, lang: Language) => string;
export type ToIcs = (plan: Plan, lang: Language) => string;

export interface Engine {
  computeQuantities: ComputeQuantities;
  allocateBudget: AllocateBudget;
  placeSchedule: PlaceSchedule;
  computeDueDates: ComputeDueDates;
  runChecks: RunChecks;
  healthScore: HealthScore;
  diffPlans: DiffPlans;
  toCsv: ToCsv;
  toIcs: ToIcs;
}

// ───────────────────────────── agents (C, lib/agents) ─────────────────────────────

/**
 * Passed by the route handler (B) to the agents (C).
 *
 * Event ownership (Step 0 decision, see docs/DECISIONS.md):
 * - agents emit `run.started` and every event up to, but not including, the end of the run;
 * - the route emits `run.completed` (with the returned plan and `plan.metrics`) or `run.failed`,
 *   plus the `system` heartbeat; it also assigns `seq` and `ts`.
 */
export type RunContext = {
  emit: (e: EmittedEvent) => void;
  signal: AbortSignal;
};

export type RunPlan = (input: EventInput, ctx: RunContext) => Promise<Plan>;
export type RunReplan = (req: ReplanRequest, ctx: RunContext) => Promise<Plan>;
export type ParseRequestFn = (text: string, language: Language) => Promise<ParseResult>;
export type TranslatePlan = (plan: Plan, language: Language) => Promise<Plan["translations"]>;
export type ReplayRun = (ctx: RunContext) => Promise<Plan>;

export interface Agents {
  runPlan: RunPlan;
  runReplan: RunReplan;
  parseRequest: ParseRequestFn;
  translatePlan: TranslatePlan;
  replayRun: ReplayRun;
}

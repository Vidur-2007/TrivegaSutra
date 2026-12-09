/** Graph state (spec 03 §3). Every field is a last-value channel; runPlan passes the full initial state. */
import { Annotation } from "@langchain/langgraph";
import type {
  Budget,
  Change,
  EventInput,
  MastermindBrief,
  Objection,
  Plan,
  PlanStatus,
  Playbook,
  Quantities,
  ReplanChange,
  Review,
  Risk,
  ScheduleItem,
  Task,
} from "@/lib/contracts";
import type { RetrievalHit } from "@/lib/knowledge";

export type Draft = {
  schedule: ScheduleItem[];
  budget: Budget | null;
  checklist: Task[];
  risks: Risk[];
  quantities: Quantities | null;
};

export type FixRecord = { objectionId: string; change: Change };
export type Infeasible = { shortfall: number; options: string[] };

export const PlanState = Annotation.Root({
  runId: Annotation<string>,
  /** plan identity: the run id for a new plan, the previous plan id for a replan */
  planId: Annotation<string>,
  mode: Annotation<"plan" | "replan">,
  input: Annotation<EventInput>,
  guardNotes: Annotation<string[]>,
  brief: Annotation<MastermindBrief | null>,
  playbook: Annotation<Playbook | null>,
  retrieval: Annotation<RetrievalHit[]>,
  draft: Annotation<Draft>,
  /** v1 snapshot for the final diff */
  firstDraft: Annotation<Draft | null>,
  criticalPath: Annotation<string[]>,
  version: Annotation<number>,
  /** number of completed reviews */
  round: Annotation<number>,
  reviews: Annotation<Review[]>,
  /** blocker and major objections sent back to the Workhorse */
  openObjections: Annotation<Objection[]>,
  /** every objection so far, with its latest status */
  allObjections: Annotation<Objection[]>,
  fixes: Annotation<FixRecord[]>,
  infeasible: Annotation<Infeasible | null>,
  status: Annotation<PlanStatus | null>,
  plan: Annotation<Plan | null>,
  replanChange: Annotation<ReplanChange | null>,
  /** replan: steps the Mastermind sent back to the Workhorse, with what changed */
  replanItems: Annotation<Objection[]>,
  /** replan: the previous plan; finalize diffs against it */
  basePlan: Annotation<Plan | null>,
});

export type GraphState = typeof PlanState.State;
export type GraphUpdate = typeof PlanState.Update;

/** An empty draft (no sections written yet). */
export const emptyDraft = (): Draft => ({ schedule: [], budget: null, checklist: [], risks: [], quantities: null });

/** The graph's starting state for a plan or replan run. */
export function initialState(runId: string, input: EventInput, mode: "plan" | "replan" = "plan"): GraphState {
  return {
    runId,
    planId: runId,
    mode,
    input,
    guardNotes: [],
    brief: null,
    playbook: null,
    retrieval: [],
    draft: emptyDraft(),
    firstDraft: null,
    criticalPath: [],
    version: 0,
    round: 0,
    reviews: [],
    openObjections: [],
    allObjections: [],
    fixes: [],
    infeasible: null,
    status: null,
    plan: null,
    replanChange: null,
    replanItems: [],
    basePlan: null,
  };
}

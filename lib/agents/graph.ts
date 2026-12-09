/**
 * The agent graph (spec 03 §3):
 *
 *   START → guard → mastermind → workhorse → devils_advocate        (new plan)
 *   START → replan ──────────────→ workhorse → devils_advocate        (replan: only the affected steps)
 *   devils_advocate --(passed)--------------------> finalize
 *   devils_advocate --(failed, round < max)------> workhorse   (revision mode: only failing steps)
 *   devils_advocate --(failed, round = max)------> finalize    (approved_with_caveats or infeasible)
 *   finalize → translator (only if language ≠ en) → END
 *
 * emit, signal and metrics travel in config.configurable; no streaming API is used.
 */
import { END, START, StateGraph, type LangGraphRunnableConfig } from "@langchain/langgraph";
import { nanoid } from "nanoid";
import type { EventInput, Plan, ReplanRequest, RunContext } from "@/lib/contracts";
import { RunMetricsCollector } from "@/lib/llm/metrics";
import { ctxOf, type AgentCtx } from "./context";
import { AgentRunError } from "./errors";
import { devilsAdvocateNode, routeAfterReview } from "./nodes/devils-advocate";
import { finalizeNode } from "./nodes/finalize";
import { guardNode } from "./nodes/guard";
import { mastermindNode } from "./nodes/mastermind";
import { replanNode } from "./nodes/replan";
import { translatorNode } from "./nodes/translator";
import { workhorseNode } from "./nodes/workhorse";
import { initialState, PlanState, type GraphState } from "./state";
import { todayIST } from "./util";

export const MAX_ROUNDS = 3;

/** Builds and compiles the StateGraph: guard → mastermind (or replan) → workhorse ⇄ devil's advocate → finalize → translator (non-English only). */
export function buildGraph() {
  return new StateGraph(PlanState)
    .addNode("guard", guardNode)
    .addNode("mastermind", mastermindNode)
    .addNode("replan", replanNode)
    .addNode("workhorse", workhorseNode)
    .addNode("devils_advocate", devilsAdvocateNode)
    .addNode("finalize", finalizeNode)
    .addNode("translator", translatorNode)
    .addConditionalEdges(START, (s: GraphState) => (s.mode === "replan" ? "replan" : "guard"), { replan: "replan", guard: "guard" })
    .addEdge("guard", "mastermind")
    .addEdge("mastermind", "workhorse")
    .addEdge("replan", "workhorse")
    .addEdge("workhorse", "devils_advocate")
    .addConditionalEdges(
      "devils_advocate",
      (s: GraphState, config: LangGraphRunnableConfig) => routeAfterReview(s, ctxOf(config).maxRounds),
      { workhorse: "workhorse", finalize: "finalize" },
    )
    .addConditionalEdges("finalize", (s: GraphState) => (s.input.language === "en" ? "end" : "translator"), {
      translator: "translator",
      end: END,
    })
    .addEdge("translator", END)
    .compile();
}

let compiled: ReturnType<typeof buildGraph> | null = null;

export type GraphOptions = { today?: string; maxRounds?: number };

function agentCtxFor(ctx: RunContext, opts: GraphOptions): AgentCtx {
  return {
    emit: ctx.emit,
    signal: ctx.signal,
    metrics: new RunMetricsCollector(),
    today: opts.today ?? todayIST(),
    maxRounds: opts.maxRounds ?? MAX_ROUNDS,
  };
}

async function invoke(state: GraphState, agentCtx: AgentCtx, ctx: RunContext): Promise<Plan> {
  compiled ??= buildGraph();
  ctx.emit({ type: "run.started", agent: "system", data: { runId: state.runId, mode: state.mode } });
  const final = (await compiled.invoke(state, {
    configurable: agentCtx,
    signal: ctx.signal,
    recursionLimit: 8 + 2 * agentCtx.maxRounds + 4,
  })) as GraphState;
  if (!final.plan) throw new AgentRunError("plan_missing", "The planners finished without a plan. Please try again.", true);
  return final.plan;
}

/** Runs the full plan graph; emits run.started and every event up to the end of the run. */
export async function runPlanGraph(input: EventInput, ctx: RunContext, opts: GraphOptions = {}): Promise<Plan> {
  return invoke(initialState(`run_${nanoid(10)}`, input), agentCtxFor(ctx, opts), ctx);
}

/**
 * Replans an existing plan after one change (spec 03 §3): the Mastermind picks the affected steps,
 * the Workhorse reruns only those, the Devil's Advocate re-reviews the whole plan, and the diff
 * runs from the previous version. The plan keeps its id; the version goes up.
 */
export async function runReplanGraph(req: ReplanRequest, ctx: RunContext, opts: GraphOptions = {}): Promise<Plan> {
  const state: GraphState = {
    ...initialState(`run_${nanoid(10)}`, req.plan.input, "replan"),
    planId: req.plan.id,
    replanChange: req.change,
    basePlan: req.plan,
  };
  return invoke(state, agentCtxFor(ctx, opts), ctx);
}

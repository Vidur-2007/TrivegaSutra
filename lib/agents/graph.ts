/**
 * The agent graph (spec 03 §3):
 *
 *   START → guard → mastermind → workhorse → devils_advocate
 *   devils_advocate --(passed)--------------------> finalize
 *   devils_advocate --(failed, round < max)------> workhorse   (revision mode: only failing steps)
 *   devils_advocate --(failed, round = max)------> finalize    (approved_with_caveats or infeasible)
 *   finalize → translator (only if language ≠ en) → END
 *
 * emit, signal and metrics travel in config.configurable; no streaming API is used.
 */
import { END, START, StateGraph, type LangGraphRunnableConfig } from "@langchain/langgraph";
import { nanoid } from "nanoid";
import type { EventInput, Plan, RunContext } from "@/lib/contracts";
import { RunMetricsCollector } from "@/lib/llm/metrics";
import { ctxOf, type AgentCtx } from "./context";
import { AgentRunError } from "./errors";
import { devilsAdvocateNode, routeAfterReview } from "./nodes/devils-advocate";
import { finalizeNode } from "./nodes/finalize";
import { guardNode } from "./nodes/guard";
import { mastermindNode } from "./nodes/mastermind";
import { translatorNode } from "./nodes/translator";
import { workhorseNode } from "./nodes/workhorse";
import { initialState, PlanState, type GraphState } from "./state";
import { todayIST } from "./util";

export const MAX_ROUNDS = 3;

export function buildGraph() {
  return new StateGraph(PlanState)
    .addNode("guard", guardNode)
    .addNode("mastermind", mastermindNode)
    .addNode("workhorse", workhorseNode)
    .addNode("devils_advocate", devilsAdvocateNode)
    .addNode("finalize", finalizeNode)
    .addNode("translator", translatorNode)
    .addEdge(START, "guard")
    .addEdge("guard", "mastermind")
    .addEdge("mastermind", "workhorse")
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

/** Runs the full plan graph; emits run.started and every event up to the end of the run. */
export async function runPlanGraph(input: EventInput, ctx: RunContext, opts: GraphOptions = {}): Promise<Plan> {
  compiled ??= buildGraph();
  const runId = `run_${nanoid(10)}`;
  const agentCtx: AgentCtx = {
    emit: ctx.emit,
    signal: ctx.signal,
    metrics: new RunMetricsCollector(),
    today: opts.today ?? todayIST(),
    maxRounds: opts.maxRounds ?? MAX_ROUNDS,
  };
  ctx.emit({ type: "run.started", agent: "system", data: { runId, mode: "plan" } });
  const final = (await compiled.invoke(initialState(runId, input), {
    configurable: agentCtx,
    signal: ctx.signal,
    recursionLimit: 8 + 2 * agentCtx.maxRounds + 4,
  })) as GraphState;
  if (!final.plan) throw new AgentRunError("plan_missing", "The planners finished without a plan. Please try again.", true);
  return final.plan;
}

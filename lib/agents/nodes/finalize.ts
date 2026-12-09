/**
 * finalize (spec 03 §3.5): assemble the Plan, decide the status, diff v1 → final with each change
 * linked to the objection that caused it, and attach run metrics.
 */
import type { LangGraphRunnableConfig } from "@langchain/langgraph";
import type { Change, Diff, Plan, PlanOption, PlanStatus } from "@/lib/contracts";
import { diffPlans } from "@/lib/engine";
import { ctxOf, say, started, throwIfAborted } from "../context";
import type { Draft, GraphState, GraphUpdate } from "../state";
import { inr } from "../util";

/** Options from the engine are text; attach a replan change where the text names one. */
export function toOptions(labels: string[]): PlanOption[] {
  return labels.map((label) => {
    const guests = label.match(/guests to ([\d,]+)/i);
    if (guests) return { label, change: { kind: "guests" as const, value: Number(guests[1].replace(/,/g, "")) } };
    const budget = label.match(/budget to ₹\s?([\d,]+)/i);
    if (budget) return { label, change: { kind: "budget" as const, value: Number(budget[1].replace(/,/g, "")) } };
    return { label };
  });
}

function planFrom(s: GraphState, d: Draft, version: number, healthScore: number, status: PlanStatus): Plan {
  return {
    id: s.planId,
    version,
    input: s.input,
    brief: s.brief!,
    schedule: d.schedule,
    budget: d.budget!,
    checklist: d.checklist,
    risks: d.risks,
    quantities: d.quantities!,
    reviews: s.reviews,
    healthScore,
    status,
    language: s.input.language,
    createdAt: new Date().toISOString(),
  };
}

/** Engine diff plus the fix records, so every fix appears with its objection id. */
export function mergeDiff(engineDiff: Diff, fixes: { objectionId: string; change: Change }[], from: number, to: number): Diff {
  const changes: Change[] = engineDiff.changes.map((c) => {
    if (c.objectionId) return c;
    const fix = fixes.find((f) => f.change.path === c.path || c.path.startsWith(`${f.change.path}.`));
    return fix ? { ...c, objectionId: fix.objectionId, reason: c.reason || fix.change.reason } : c;
  });
  for (const f of fixes) {
    if (!changes.some((c) => c.objectionId === f.objectionId)) changes.push(f.change);
  }
  return { fromVersion: from, toVersion: to, changes };
}

/** Graph node: assembles the final Plan from the draft, fixes and objections and emits plan.final. */
export async function finalizeNode(state: GraphState, config: LangGraphRunnableConfig): Promise<GraphUpdate> {
  const ctx = ctxOf(config);
  throwIfAborted(ctx);
  started(ctx, "system", "Assembling the final plan");
  const last = state.reviews.at(-1);
  const health = last?.healthScore ?? 0;
  const status: PlanStatus = state.infeasible ? "infeasible" : last?.passed ? "approved" : "approved_with_caveats";

  const plan = planFrom(state, state.draft, state.version, health, status);
  if (state.infeasible) plan.options = toOptions(state.infeasible.options);
  if (state.criticalPath.length) plan.criticalPath = state.criticalPath;

  // a new plan diffs v1 → final; a replan diffs the previous plan → final
  const base = state.basePlan ?? (state.firstDraft ? planFrom(state, state.firstDraft, 1, state.reviews[0]?.healthScore ?? health, status) : null);
  if (base && state.version > base.version) {
    const engineDiff = diffPlans(base, plan, state.allObjections);
    plan.diff = mergeDiff(engineDiff, state.fixes, base.version, state.version);
  }
  plan.metrics = ctx.metrics.snapshot(state.round);

  if (status === "infeasible") {
    say(
      ctx,
      "devils_advocate",
      `This budget cannot cover the minimum costs for ${state.input.guests} guests: short by ${inr(state.infeasible!.shortfall)}. Choose one of the options.`,
    );
  } else if (status === "approved_with_caveats") {
    const open = last?.objections.filter((o) => o.severity !== "minor").length ?? 0;
    say(ctx, "devils_advocate", `Approved with caveats: ${open} issue${open === 1 ? "" : "s"} still open after ${state.round} rounds.`);
  } else {
    say(ctx, "devils_advocate", `Plan approved with health score ${health}.`);
  }
  ctx.emit({ type: "plan.version", agent: "system", data: { version: plan.version, healthScore: health, ...(plan.diff ? { diff: plan.diff } : {}) } });
  return { plan, status };
}

/**
 * workhorse (spec 03 §3.3). Draft mode (round 1): the model writes the schedule with explicit
 * times and the budget with explicit amounts, so the review is real. Revision mode: only steps
 * with open objections rerun; the schedule placer, the LP budget optimiser and the due-date
 * calculator (engine) repair the model's revised items. Due dates always come from the engine.
 */
import type { LangGraphRunnableConfig } from "@langchain/langgraph";
import type { EmittedEvent, Objection, Playbook, ScheduleRules, StepKind } from "@/lib/contracts";
import { placeSchedule } from "@/lib/engine";
import { ctxOf, runTool, say, started, throwIfAborted, type AgentCtx } from "../context";
import type { Draft, FixRecord, GraphState, GraphUpdate, Infeasible } from "../state";
import { inr, omit } from "../util";
import { changeFor, type Item } from "./workhorse-changes";
import { draftBudget, redateChecklist, reviseBudget, writeChecklist, writeRisks, writeSchedule, type Fixes } from "./workhorse-steps";

export { changeFor } from "./workhorse-changes";
export { dueDates, scheduleIssues } from "./workhorse-steps";

type SectionData = Extract<EmittedEvent, { type: "draft.section" }>["data"];

const STEP_ORDER: readonly StepKind[] = ["schedule", "budget", "checklist", "risks"];

/** A meal break at least every 4 hours (spec 03 §3.3, schedule rules). */
const MEAL_EVERY_HOURS = 4;

const scheduleRules = (pb: Playbook): ScheduleRules => ({
  setupMinutes: pb.setupMinutes,
  teardownMinutes: pb.teardownMinutes,
  bufferMinutes: pb.bufferMinutes,
  mealEveryHours: MEAL_EVERY_HOURS,
});

/** Emits one revised draft section and the workhorse's note about it. */
function publish(ctx: AgentCtx, data: SectionData, message: string): void {
  ctx.emit({ type: "draft.section", agent: "workhorse", data });
  say(ctx, "workhorse", message);
}

// ───────────────────────────── node ─────────────────────────────

async function draftAll(ctx: AgentCtx, s: GraphState): Promise<GraphUpdate> {
  const version = s.version + 1;
  started(ctx, "workhorse", "Drafting the schedule, budget, checklist and risks");
  const [sch, rk] = await Promise.all([writeSchedule(ctx, s, "draft", []), writeRisks(ctx, s, "draft", [])]);
  publish(ctx, { section: "schedule", version, value: sch.items }, sch.message);
  publish(ctx, { section: "risks", version, value: rk.risks }, rk.message);
  throwIfAborted(ctx);

  const categories = s.playbook!.budgetCategories.map((c) => c.category);
  const [bud, chk] = await Promise.all([draftBudget(ctx, s, sch.items), writeChecklist(ctx, s, "draft", sch.items, categories, [])]);
  publish(ctx, { section: "budget", version, value: bud.budget }, bud.message);
  publish(ctx, { section: "checklist", version, value: chk.tasks }, chk.message);

  const draft: Draft = { ...s.draft, schedule: sch.items, risks: rk.risks, budget: bud.budget, checklist: chk.tasks };
  return { draft, firstDraft: draft, version, criticalPath: chk.criticalPath };
}

/** Replan items are change notes, not objections: they never get fix.applied events. */
const isChangeItem = (o: Objection) => o.id.startsWith("change-");

/** Budget categories in `before` that have no line (or a ₹0 line) in `after`. */
export function droppedCategories(before: Draft, after: Draft["budget"]): string[] {
  const kept = new Set((after?.lines ?? []).filter((l) => l.amount > 0).map((l) => l.category.toLowerCase()));
  return (before.budget?.lines ?? []).filter((l) => l.amount > 0 && !kept.has(l.category.toLowerCase())).map((l) => l.category);
}

/** The rule item that asks the checklist to follow dropped budget categories (spec 03 §3). */
function droppedCategoriesItem(dropped: string[]): Objection {
  return {
    id: "change-checklist",
    round: 1,
    checkId: "change.budget",
    severity: "major",
    step: "checklist",
    title: "Budget categories dropped",
    evidence: `The new budget no longer covers: ${dropped.join(", ")}.`,
    affectedIds: [],
    suggestedFix: `Remove or replace the tasks for ${dropped.join(", ")}.`,
    source: "rule",
    status: "open",
  };
}

/** Links each answered objection to the item that changed and emits fix.applied for it. */
function linkFixes(
  ctx: AgentCtx,
  s: GraphState,
  objections: Objection[],
  next: Draft,
  modelFixes: Fixes,
  modelChanged: Set<string>,
): FixRecord[] {
  const fixes: FixRecord[] = [];
  const claimed = new Set<string>();
  for (const o of objections) {
    if (isChangeItem(o)) continue;
    const reason = modelFixes.find((f) => f.objectionId === o.id)?.what?.trim() || o.suggestedFix;
    const change = changeFor(o, s.draft, next, reason, modelChanged, claimed);
    if (!change) continue;
    fixes.push({ objectionId: o.id, change });
    ctx.emit({ type: "fix.applied", agent: "workhorse", data: { objectionId: o.id, change } });
  }
  return fixes;
}

async function reviseFailing(ctx: AgentCtx, s: GraphState, objections: Objection[]): Promise<GraphUpdate> {
  const version = s.version + 1;
  const forStep = (k: StepKind) => objections.filter((o) => o.step === k);
  const steps = STEP_ORDER.filter((k) => forStep(k).length > 0);
  const real = objections.filter((o) => !isChangeItem(o)).length;
  started(
    ctx,
    "workhorse",
    real > 0 ? `Fixing ${real} objection${real === 1 ? "" : "s"} in ${steps.join(", ")}` : `Updating ${steps.join(", ")} for the change`,
  );

  const next: Draft = { ...s.draft };
  const modelFixes: Fixes = [];
  const modelChanged = new Set<string>();
  const noteEdits = <T extends Item>(before: T[], after: T[], strip: (x: T) => unknown = (x) => x): void => {
    const prev = new Map(before.map((x) => [x.id, JSON.stringify(strip(x))]));
    for (const x of after) if (prev.get(x.id) !== JSON.stringify(strip(x))) modelChanged.add(x.id);
  };
  let infeasible: Infeasible | null = s.infeasible;
  let criticalPath = s.criticalPath;

  const [sch, rk] = await Promise.all([
    steps.includes("schedule") ? writeSchedule(ctx, s, "revision", forStep("schedule")) : null,
    steps.includes("risks") ? writeRisks(ctx, s, "revision", forStep("risks")) : null,
  ]);
  if (sch) {
    noteEdits(s.draft.schedule, sch.items);
    next.schedule = runTool(
      ctx,
      "workhorse",
      "schedule.place",
      { items: sch.items.length, start: s.input.startTime, end: s.input.endTime },
      () => placeSchedule(s.input, sch.items, scheduleRules(s.playbook!)),
      (r) => `${r.length} slots placed without overlaps, with setup, teardown and buffers`,
    );
    modelFixes.push(...sch.fixes);
    publish(ctx, { section: "schedule", version, value: next.schedule }, sch.message);
  }
  if (rk) {
    noteEdits(s.draft.risks, rk.risks);
    next.risks = rk.risks;
    modelFixes.push(...rk.fixes);
    publish(ctx, { section: "risks", version, value: next.risks }, rk.message);
  }
  throwIfAborted(ctx);

  const stateForB: GraphState = { ...s, draft: next };
  const checklistItems = forStep("checklist");
  const datesOnly = checklistItems.length > 0 && checklistItems.every((o) => o.checkId === "change.date");
  const [bud, firstChk] = await Promise.all([
    steps.includes("budget") ? reviseBudget(ctx, stateForB, forStep("budget")) : null,
    !steps.includes("checklist")
      ? null
      : datesOnly
        ? redateChecklist(ctx, stateForB)
        : writeChecklist(ctx, stateForB, "revision", next.schedule, (next.budget?.lines ?? []).map((l) => l.category), checklistItems),
  ]);
  let chk = firstChk;
  // replan, budget change: when budget categories drop, the checklist follows (spec 03 §3)
  const dropped = bud && !chk && s.mode === "replan" ? droppedCategories(s.draft, bud.budget) : [];
  if (dropped.length > 0) {
    const item = droppedCategoriesItem(dropped);
    chk = await writeChecklist(ctx, { ...s, draft: { ...next, budget: bud!.budget } }, "revision", next.schedule, bud!.budget.lines.map((l) => l.category), [item]);
  }
  if (bud) {
    next.budget = bud.budget;
    infeasible = bud.infeasible;
    modelFixes.push(...bud.fixes);
    publish(ctx, { section: "budget", version, value: bud.budget }, bud.message);
  }
  if (chk) {
    noteEdits(s.draft.checklist, chk.tasks, (t) => omit(t, "dueDate"));
    next.checklist = chk.tasks;
    criticalPath = chk.criticalPath;
    modelFixes.push(...chk.fixes);
    publish(ctx, { section: "checklist", version, value: chk.tasks }, chk.message);
  }

  const fixes = linkFixes(ctx, s, objections, next, modelFixes, modelChanged);
  if (infeasible) say(ctx, "workhorse", `Even the minimum costs exceed the budget by ${inr(infeasible.shortfall)}.`);

  return { draft: next, version, fixes: [...s.fixes, ...fixes], infeasible, criticalPath };
}

/** Graph node: drafts every section in round 0, otherwise revises only the steps with open objections. */
export async function workhorseNode(state: GraphState, config: LangGraphRunnableConfig): Promise<GraphUpdate> {
  const ctx = ctxOf(config);
  throwIfAborted(ctx);
  if (state.mode === "replan" && state.round === 0) return reviseFailing(ctx, state, state.replanItems);
  return state.round === 0 ? draftAll(ctx, state) : reviseFailing(ctx, state, state.openObjections);
}

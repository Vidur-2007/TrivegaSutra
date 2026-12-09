/**
 * workhorse (spec 03 §3.3). Draft mode (round 1): the model writes the schedule with explicit
 * times and the budget with explicit amounts, so the review is real. Revision mode: only steps
 * with open objections rerun; the schedule placer, the LP budget optimiser and the due-date
 * calculator (engine) repair the model's revised items. Due dates always come from the engine.
 */
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import type { LangGraphRunnableConfig } from "@langchain/langgraph";
import type {
  BudgetLine,
  BudgetProposal,
  Change,
  DueDatesResult,
  EventInput,
  MastermindBrief,
  Objection,
  Playbook,
  Risk,
  ScheduleItem,
  ScheduleRules,
  StepKind,
  Task,
} from "@/lib/contracts";
import { allocateBudget, computeDueDates, placeSchedule } from "@/lib/engine";
import { structured } from "@/lib/llm/structured";
import { ctxOf, llmOpts, runTool, say, started, throwIfAborted, type AgentCtx } from "../context";
import { renderPrompt } from "../prompts";
import { BudgetDraftOut, BudgetRevisionOut, ChecklistOut, RisksOut, ScheduleOut } from "../schemas";
import type { Draft, FixRecord, GraphState, GraphUpdate, Infeasible } from "../state";
import { budgetFrom, clampInt, HHMM, inr, omit, toMin, uniqueIds } from "../util";

type Mode = "draft" | "revision";
type Fixes = { objectionId: string; what: string }[];
const STEP_ORDER: readonly StepKind[] = ["schedule", "budget", "checklist", "risks"];

// ───────────────────────────── shared input ─────────────────────────────

function baseContext(input: EventInput, brief: MastermindBrief, kind: StepKind) {
  const step = brief.steps.find((s) => s.kind === kind);
  return {
    event: input,
    step: { goal: step?.goal ?? "", constraints: step?.constraints ?? [] },
    brief: { summary: brief.summary, constraints: brief.constraints, assumptions: brief.assumptions },
  };
}

const compactObjection = (o: Objection) => ({
  id: o.id,
  severity: o.severity,
  title: o.title ?? o.checkId,
  evidence: o.evidence,
  affectedIds: o.affectedIds,
  suggestedFix: o.suggestedFix,
});

function messages(prompt: Parameters<typeof renderPrompt>[0], mode: Mode, payload: unknown) {
  const { text } = renderPrompt(prompt, { mode });
  return [new SystemMessage(text), new HumanMessage(JSON.stringify(payload))];
}

// ───────────────────────────── schedule ─────────────────────────────

export function scheduleIssues(input: EventInput): (d: ScheduleOut) => string[] {
  return (d: ScheduleOut): string[] => {
    const issues: string[] = [];
    if (d.items.length === 0) issues.push("items: the schedule is empty");
    d.items.forEach((it, i) => {
      if (!HHMM.test(it.start) || !HHMM.test(it.end)) issues.push(`items.${i} (${it.id}): start and end must be HH:mm (24 h)`);
      else if (toMin(it.end) <= toMin(it.start)) issues.push(`items.${i} (${it.id}): end ${it.end} must be after start ${it.start}`);
      if (it.day < 1 || it.day > input.days) issues.push(`items.${i} (${it.id}): day must be between 1 and ${input.days}`);
    });
    return issues;
  };
}

const toScheduleItems = (d: ScheduleOut, input: EventInput): ScheduleItem[] =>
  uniqueIds(
    d.items.map((it) => ({
      id: it.id,
      day: clampInt(it.day, 1, input.days),
      start: it.start,
      end: it.end,
      title: it.title.trim() || "Untitled slot",
      kind: it.kind,
      space: it.space.trim() || "Main venue",
      ownerRole: it.ownerRole.trim(),
      ...(it.notes.trim() ? { notes: it.notes.trim() } : {}),
      rationale: it.rationale.trim(),
      ...(it.fixed ? { fixed: true } : {}),
    })),
    "s",
  );

async function writeSchedule(ctx: AgentCtx, s: GraphState, mode: Mode, objections: Objection[]) {
  const pb = s.playbook!;
  const payload = {
    ...baseContext(s.input, s.brief!, "schedule"),
    playbook: { setupMinutes: pb.setupMinutes, teardownMinutes: pb.teardownMinutes, bufferMinutes: pb.bufferMinutes, blocks: pb.scheduleBlocks },
    ...(mode === "revision" ? { current: s.draft.schedule, objections: objections.map(compactObjection) } : {}),
  };
  const { data } = await structured("workhorse", ScheduleOut, messages("workhorse-schedule", mode, payload), llmOpts(ctx, "workhorse", "Schedule", { check: scheduleIssues(s.input) }));
  return { items: toScheduleItems(data, s.input), fixes: data.fixes, message: data.message };
}

// ───────────────────────────── risks ─────────────────────────────

const toRisks = (d: RisksOut): Risk[] =>
  uniqueIds(
    d.risks.map((r) => ({
      id: r.id,
      title: r.title.trim(),
      category: r.category.trim() || "general",
      severity: clampInt(r.severity, 1, 5),
      likelihood: clampInt(r.likelihood, 1, 5),
      mitigation: r.mitigation.trim(),
      source: "llm" as const,
    })),
    "r",
  );

async function writeRisks(ctx: AgentCtx, s: GraphState, mode: Mode, objections: Objection[]) {
  const pb = s.playbook!;
  const payload = {
    ...baseContext(s.input, s.brief!, "risks"),
    playbook: { risks: pb.risks, permissions: pb.permissions },
    retrieved: s.retrieval.map((h) => ({ title: h.title, text: h.text.slice(0, 400) })),
    ...(mode === "revision" ? { current: s.draft.risks, objections: objections.map(compactObjection) } : {}),
  };
  const { data } = await structured("workhorse", RisksOut, messages("workhorse-risks", mode, payload), llmOpts(ctx, "workhorse", "Risks", {
    check: (d) => (d.risks.length === 0 ? ["risks: list at least 3 risks"] : []),
  }));
  return { risks: toRisks(data), fixes: data.fixes, message: data.message };
}

// ───────────────────────────── budget ─────────────────────────────

function budgetPayload(s: GraphState, schedule: ScheduleItem[]) {
  const pb = s.playbook!;
  return {
    ...baseContext(s.input, s.brief!, "budget"),
    computed: { budgetPerGuest: Math.round(s.input.budget / s.input.guests), quantities: s.draft.quantities },
    playbook: {
      categories: pb.budgetCategories.map((c) => ({
        category: c.category,
        perGuestMin: c.perGuestMin,
        perGuestTypical: c.perGuestTypical,
        perGuestMax: c.perGuestMax,
        forAllGuestsMin: c.perGuestMin * s.input.guests,
        forAllGuestsMax: c.perGuestMax * s.input.guests,
      })),
      contingencyPctAtLeast: Math.max(0.05, pb.contingencyPct),
      cateringCategory: pb.cateringCategory,
      note: "planning rules of thumb, not quotes",
    },
    schedule: schedule.map((i) => ({ id: i.id, title: i.title, kind: i.kind, start: i.start, end: i.end, space: i.space })),
  };
}

async function draftBudget(ctx: AgentCtx, s: GraphState, schedule: ScheduleItem[]) {
  const { data } = await structured("workhorse", BudgetDraftOut, messages("workhorse-budget", "draft", budgetPayload(s, schedule)), llmOpts(ctx, "workhorse", "BudgetDraft", {
    check: (d) => (d.lines.length === 0 ? ["lines: the budget needs at least one line"] : []),
  }));
  const lines: BudgetLine[] = uniqueIds(
    data.lines.map((l) => ({ id: l.id, category: l.category.trim(), amount: Math.round(l.amount), priority: clampInt(l.priority, 1, 5), rationale: l.rationale.trim() })),
    "b",
  );
  return { budget: budgetFrom(lines, Math.round(data.contingency), s.input.guests), message: data.message };
}

async function reviseBudget(ctx: AgentCtx, s: GraphState, objections: Objection[]) {
  const payload = { ...budgetPayload(s, s.draft.schedule), current: s.draft.budget, objections: objections.map(compactObjection) };
  const { data } = await structured("workhorse", BudgetRevisionOut, messages("workhorse-budget", "revision", payload), llmOpts(ctx, "workhorse", "BudgetRevision", {
    check: (d) => (d.lines.length === 0 ? ["lines: the budget needs at least one line"] : []),
  }));
  const proposal: BudgetProposal = {
    lines: uniqueIds(
      data.lines.map((l) => ({
        id: l.id,
        category: l.category.trim(),
        priority: clampInt(l.priority, 1, 5),
        ...(l.minAmount > 0 ? { minAmount: Math.round(l.minAmount) } : {}),
        ...(l.maxAmount > 0 ? { maxAmount: Math.round(l.maxAmount) } : {}),
        rationale: l.rationale.trim(),
      })),
      "b",
    ),
    ...(data.contingencyPct > 0 && data.contingencyPct < 0.5 ? { contingencyPct: data.contingencyPct } : {}),
  };
  const result = runTool(
    ctx,
    "workhorse",
    "budget.allocate",
    { lines: proposal.lines.length, budget: s.input.budget, contingencyPct: proposal.contingencyPct ?? "default" },
    () => allocateBudget(s.input, proposal, s.playbook!),
    (r) =>
      r.feasible
        ? `${r.budget.lines.length} lines allocated, ${inr(r.budget.contingency)} contingency, total ${inr(r.budget.total)}`
        : `Infeasible: minimum costs exceed the budget by ${inr(r.shortfall ?? 0)}`,
  );
  const infeasible: Infeasible | null = result.feasible ? null : { shortfall: result.shortfall ?? 0, options: result.options ?? [] };
  return { budget: result.budget, infeasible, fixes: data.fixes, message: data.message };
}

// ───────────────────────────── checklist ─────────────────────────────

/**
 * Due dates from the engine, with event-day tasks occupying the event day: the engine treats an
 * event-day task as 0 days long, so its prerequisites (booking the caterer, the sound vendor) would
 * be due on the event day itself. Passing them as 1 day long puts prep work on the day before at
 * the latest; their own durations and the event date are restored afterwards.
 */
export function dueDates(input: EventInput, tasks: Task[]): DueDatesResult {
  const r = computeDueDates(
    input,
    tasks.map((t) => (t.eventDay ? { ...t, durationDays: Math.max(1, t.durationDays) } : t)),
  );
  const original = new Map(tasks.map((t) => [t.id, t]));
  return {
    ...r,
    tasks: r.tasks.map((t) => {
      const o = original.get(t.id)!;
      return { ...t, durationDays: o.durationDays, ...(o.eventDay && t.dueDate && t.dueDate < input.date ? { dueDate: input.date } : {}) };
    }),
  };
}

function toTasks(d: ChecklistOut): Task[] {
  const tasks = uniqueIds(
    d.tasks.map((t) => ({
      id: t.id,
      title: t.title.trim(),
      category: t.category.trim() || "General",
      ownerRole: t.ownerRole.trim(),
      durationDays: Math.max(0, Number.isFinite(t.durationDays) ? t.durationDays : 0),
      dependsOn: t.dependsOn,
      priority: t.priority,
      status: "todo" as const,
      rationale: t.rationale.trim(),
      ...(t.eventDay ? { eventDay: true } : {}),
    })),
    "t",
  );
  const ids = new Set(tasks.map((t) => t.id));
  // a dependency on an id that does not exist cannot be scheduled; cycles are left for the rule check
  return tasks.map((t) => ({ ...t, dependsOn: [...new Set(t.dependsOn)].filter((d) => d !== t.id && ids.has(d)) }));
}

async function writeChecklist(ctx: AgentCtx, s: GraphState, mode: Mode, schedule: ScheduleItem[], categories: string[], objections: Objection[]) {
  const pb = s.playbook!;
  const payload = {
    ...baseContext(s.input, s.brief!, "checklist"),
    playbook: { tasks: pb.tasks, permissions: pb.permissions },
    schedule: schedule.map((i) => ({ id: i.id, title: i.title, kind: i.kind, space: i.space })),
    budget: { categories },
    ...(mode === "revision"
      ? { current: s.draft.checklist.map((t) => omit(t, "dueDate", "status")), objections: objections.map(compactObjection) }
      : {}),
  };
  const { data } = await structured("workhorse", ChecklistOut, messages("workhorse-checklist", mode, payload), llmOpts(ctx, "workhorse", "Checklist", {
    check: (d) => (d.tasks.length === 0 ? ["tasks: the checklist is empty"] : []),
  }));
  const tasks = toTasks(data);
  const due = runTool(
    ctx,
    "workhorse",
    "checklist.dueDates",
    { tasks: tasks.length, eventDate: s.input.date },
    () => dueDates(s.input, tasks),
    (r) => `Due dates set for ${r.tasks.length} tasks; critical path ${r.criticalPath.length} tasks${r.cycles.length ? `; ${r.cycles.length} cycle(s) found` : ""}`,
  );
  return { tasks: due.tasks, criticalPath: due.criticalPath, fixes: data.fixes, message: data.message };
}

/** Replan after a date change: the tasks stay, only the engine recomputes the due dates (no model call). */
function redateChecklist(ctx: AgentCtx, s: GraphState) {
  const tasks: Task[] = s.draft.checklist.map((t) => omit(t, "dueDate"));
  const due = runTool(
    ctx,
    "workhorse",
    "checklist.dueDates",
    { tasks: tasks.length, eventDate: s.input.date },
    () => dueDates(s.input, tasks),
    (r) => `Due dates set for ${r.tasks.length} tasks; critical path ${r.criticalPath.length} tasks`,
  );
  const fixes: Fixes = [];
  return { tasks: due.tasks, criticalPath: due.criticalPath, fixes, message: `Moved every due date to fit the new event date ${s.input.date}.` };
}

// ───────────────────────────── fixes → changes ─────────────────────────────

type Item = ScheduleItem | BudgetLine | Task | Risk;
const sectionItems = (d: Draft, step: StepKind): Item[] =>
  step === "schedule" ? d.schedule : step === "budget" ? (d.budget?.lines ?? []) : step === "checklist" ? d.checklist : d.risks;

/** One-line text of a draft item for a change record: times for slots, amounts for lines, durations for tasks. */
function describe(it: Item | undefined): string | null {
  if (!it) return null;
  if ("start" in it) return `${it.title} ${it.start}–${it.end} (${it.space})`;
  if ("amount" in it) return `${it.category} ${inr(it.amount)}`;
  if ("durationDays" in it) return `${it.title} (${it.durationDays} d${it.dueDate ? `, due ${it.dueDate}` : ""})`;
  return it.title;
}

/** Names of the fields whose values differ between two versions of an item. */
function changedFields(before: Item | undefined, after: Item | undefined): string[] {
  const value = (x: Item | undefined, k: string): unknown => (x ? Reflect.get(x, k) : undefined);
  return Object.keys({ ...before, ...after }).filter((k) => JSON.stringify(value(before, k)) !== JSON.stringify(value(after, k)));
}

/**
 * The concrete change a revision made for one objection, computed by comparing drafts by id.
 * `modelChanged` holds the ids the model itself edited; a placement tool may also shift
 * neighbours, so the model's own edits are preferred when picking the change to show.
 */
export function changeFor(
  o: Objection,
  before: Draft,
  after: Draft,
  reason: string,
  modelChanged: Set<string> = new Set(),
  /** added items already linked to another objection in this revision */
  claimed: Set<string> = new Set(),
): Change | null {
  const b = new Map(sectionItems(before, o.step).map((x) => [x.id, x]));
  const a = new Map(sectionItems(after, o.step).map((x) => [x.id, x]));
  const differs = (id: string) => JSON.stringify(b.get(id)) !== JSON.stringify(a.get(id));
  const mk = (id: string): Change => {
    const was = describe(b.get(id));
    let now = describe(a.get(id));
    if (was !== null && was === now) {
      const fields = changedFields(b.get(id), a.get(id));
      now = `${now} — changed ${fields.join(", ")}`;
    }
    return { path: `${o.step}.${id}`, before: was, after: now, reason, objectionId: o.id };
  };
  const candidates = o.affectedIds.filter((id) => (b.has(id) || a.has(id)) && differs(id));
  const affected = candidates.find((id) => modelChanged.has(id)) ?? candidates[0];
  if (affected) return mk(affected);
  if (o.step === "budget" && before.budget && after.budget && before.budget.total !== after.budget.total) {
    return { path: "budget.total", before: inr(before.budget.total), after: inr(after.budget.total), reason, objectionId: o.id };
  }
  // a new item (e.g. a missing task) answers an objection whose items did not change; each new item answers one objection
  const added = [...a.keys()].find((id) => !b.has(id) && !claimed.has(id));
  if (added) {
    claimed.add(added);
    return mk(added);
  }
  return null;
}

const scheduleRules = (pb: Playbook): ScheduleRules => ({
  setupMinutes: pb.setupMinutes,
  teardownMinutes: pb.teardownMinutes,
  bufferMinutes: pb.bufferMinutes,
  mealEveryHours: 4,
});

// ───────────────────────────── node ─────────────────────────────

async function draftAll(ctx: AgentCtx, s: GraphState): Promise<GraphUpdate> {
  const version = s.version + 1;
  started(ctx, "workhorse", "Drafting the schedule, budget, checklist and risks");
  const [sch, rk] = await Promise.all([writeSchedule(ctx, s, "draft", []), writeRisks(ctx, s, "draft", [])]);
  ctx.emit({ type: "draft.section", agent: "workhorse", data: { section: "schedule", version, value: sch.items } });
  say(ctx, "workhorse", sch.message);
  ctx.emit({ type: "draft.section", agent: "workhorse", data: { section: "risks", version, value: rk.risks } });
  say(ctx, "workhorse", rk.message);
  throwIfAborted(ctx);

  const categories = s.playbook!.budgetCategories.map((c) => c.category);
  const [bud, chk] = await Promise.all([draftBudget(ctx, s, sch.items), writeChecklist(ctx, s, "draft", sch.items, categories, [])]);
  ctx.emit({ type: "draft.section", agent: "workhorse", data: { section: "budget", version, value: bud.budget } });
  say(ctx, "workhorse", bud.message);
  ctx.emit({ type: "draft.section", agent: "workhorse", data: { section: "checklist", version, value: chk.tasks } });
  say(ctx, "workhorse", chk.message);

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
    ctx.emit({ type: "draft.section", agent: "workhorse", data: { section: "schedule", version, value: next.schedule } });
    say(ctx, "workhorse", sch.message);
  }
  if (rk) {
    noteEdits(s.draft.risks, rk.risks);
    next.risks = rk.risks;
    modelFixes.push(...rk.fixes);
    ctx.emit({ type: "draft.section", agent: "workhorse", data: { section: "risks", version, value: next.risks } });
    say(ctx, "workhorse", rk.message);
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
    const item: Objection = {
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
    chk = await writeChecklist(ctx, { ...s, draft: { ...next, budget: bud!.budget } }, "revision", next.schedule, bud!.budget.lines.map((l) => l.category), [item]);
  }
  if (bud) {
    next.budget = bud.budget;
    infeasible = bud.infeasible;
    modelFixes.push(...bud.fixes);
    ctx.emit({ type: "draft.section", agent: "workhorse", data: { section: "budget", version, value: bud.budget } });
    say(ctx, "workhorse", bud.message);
  }
  if (chk) {
    noteEdits(s.draft.checklist, chk.tasks, (t) => omit(t, "dueDate"));
    next.checklist = chk.tasks;
    criticalPath = chk.criticalPath;
    modelFixes.push(...chk.fixes);
    ctx.emit({ type: "draft.section", agent: "workhorse", data: { section: "checklist", version, value: chk.tasks } });
    say(ctx, "workhorse", chk.message);
  }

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
  if (infeasible) say(ctx, "workhorse", `Even the minimum costs exceed the budget by ${inr(infeasible.shortfall)}.`);

  return { draft: next, version, fixes: [...s.fixes, ...fixes], infeasible, criticalPath };
}

export async function workhorseNode(state: GraphState, config: LangGraphRunnableConfig): Promise<GraphUpdate> {
  const ctx = ctxOf(config);
  throwIfAborted(ctx);
  if (state.mode === "replan" && state.round === 0) return reviseFailing(ctx, state, state.replanItems);
  return state.round === 0 ? draftAll(ctx, state) : reviseFailing(ctx, state, state.openObjections);
}

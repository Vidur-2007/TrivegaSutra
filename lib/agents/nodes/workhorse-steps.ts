/**
 * Workhorse step writers (spec 03 §3.3): one model call per step (schedule, risks, budget,
 * checklist) in draft or revision mode, plus the engine tools that repair the model's output
 * (budget.allocate, checklist.dueDates). Used by nodes/workhorse.ts.
 */
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import type {
  BudgetLine,
  BudgetProposal,
  DueDatesResult,
  EventInput,
  MastermindBrief,
  Objection,
  Risk,
  ScheduleItem,
  StepKind,
  Task } from "@/lib/contracts";
import { allocateBudget, computeDueDates } from "@/lib/engine";
import { structured } from "@/lib/llm/structured";
import { llmOpts, runTool, type AgentCtx } from "../context";
import { renderPrompt } from "../prompts";
import { BudgetDraftOut, BudgetRevisionOut, ChecklistOut, RisksOut, ScheduleOut } from "../schemas";
import type { GraphState, Infeasible } from "../state";
import { budgetFrom, clampInt, HHMM, inr, omit, toMin, uniqueIds } from "../util";

/** Draft writes a section from scratch; revision answers objections against the current section. */
export type Mode = "draft" | "revision";
/** What the model says it fixed, per objection id. */
export type Fixes = { objectionId: string; what: string }[];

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

/** Returns a validator for structured(): lists schedule problems (empty, bad HH:mm, end before start, day out of range). */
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

/** Asks the model for the schedule (draft or revision); returns items, fixes and a message. */
export async function writeSchedule(ctx: AgentCtx, s: GraphState, mode: Mode, objections: Objection[]) {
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

/** Asks the model for the risk register (draft or revision); returns risks, fixes and a message. */
export async function writeRisks(ctx: AgentCtx, s: GraphState, mode: Mode, objections: Objection[]) {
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

/** Drafts the budget: model amounts, then the LP optimiser fits them to the total. */
export async function draftBudget(ctx: AgentCtx, s: GraphState, schedule: ScheduleItem[]) {
  const { data } = await structured("workhorse", BudgetDraftOut, messages("workhorse-budget", "draft", budgetPayload(s, schedule)), llmOpts(ctx, "workhorse", "BudgetDraft", {
    check: (d) => (d.lines.length === 0 ? ["lines: the budget needs at least one line"] : []),
  }));
  const lines: BudgetLine[] = uniqueIds(
    data.lines.map((l) => ({ id: l.id, category: l.category.trim(), amount: Math.round(l.amount), priority: clampInt(l.priority, 1, 5), rationale: l.rationale.trim() })),
    "b",
  );
  return { budget: budgetFrom(lines, Math.round(data.contingency), s.input.guests), message: data.message };
}

/** Revises the budget against its objections and re-runs the optimiser. */
export async function reviseBudget(ctx: AgentCtx, s: GraphState, objections: Objection[]) {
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

/** Asks the model for checklist tasks; due dates and the critical path come from the engine. */
export async function writeChecklist(ctx: AgentCtx, s: GraphState, mode: Mode, schedule: ScheduleItem[], categories: string[], objections: Objection[]) {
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
export function redateChecklist(ctx: AgentCtx, s: GraphState) {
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

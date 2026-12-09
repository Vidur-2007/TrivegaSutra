/**
 * replan (spec 03 §3, "Replanning"): the Mastermind reads the old plan and one change, picks the
 * affected steps from the map below, explains it in one message, and hands the Workhorse change
 * items so only those steps rerun in revision mode. The Devil's Advocate then re-reviews the whole
 * plan and finalize diffs against the previous version.
 */
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import type { LangGraphRunnableConfig } from "@langchain/langgraph";
import type { EventInput, MastermindBrief, Objection, Plan, Quantities, ReplanChange, StepKind } from "@/lib/contracts";
import { computeQuantities } from "@/lib/engine";
import { getPlaybook, retrieve } from "@/lib/knowledge";
import { LlmError, structured } from "@/lib/llm/structured";
import { ctxOf, llmOpts, runTool, say, started, throwIfAborted, type AgentCtx } from "../context";
import { AgentRunError } from "../errors";
import { renderPrompt } from "../prompts";
import { ReplanOut } from "../schemas";
import type { Draft, GraphState, GraphUpdate } from "../state";
import { checkInput, INJECTION_PATTERNS } from "./guard";
import { codeConstraints, retrievalQuery, STEP_IDS } from "./mastermind";
import { inr } from "../util";

/** Organiser free-text quoted in a change note is cut to this many characters (keeps the note one line). */
const MAX_CHANGE_NOTE_CHARS = 160;
const ALL_STEPS: StepKind[] = ["schedule", "budget", "checklist", "risks"];

/** spec 03 §3: which steps each kind of change reruns. `custom` is decided by the model. */
export const AFFECTED_STEPS: Record<Exclude<ReplanChange["kind"], "custom">, StepKind[]> = {
  guests: ["budget", "checklist"],
  budget: ["budget"],
  date: ["checklist"],
  vendor_cancel: ["budget", "checklist", "risks"],
};

const fmt = (n: number) => n.toLocaleString("en-IN");
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function stop(ctx: AgentCtx, code: string, message: string): never {
  say(ctx, "system", message);
  throw new AgentRunError(code, message, true);
}

/** Applies the change to the event input; throws a guard error for a value that cannot be used. */
export function applyChange(ctx: AgentCtx, input: EventInput, change: ReplanChange): { input: EventInput; notes: string[] } {
  const text = [typeof change.value === "string" ? change.value : "", change.note ?? ""].join("\n");
  if (INJECTION_PATTERNS.some((re) => re.test(text))) {
    stop(ctx, "guard.injection", "The change contains text that tries to change the planners' instructions, so replanning stopped. Please describe only the change.");
  }
  const num = typeof change.value === "number" ? change.value : Number(String(change.value).replace(/[,₹\s]/g, ""));
  let next: EventInput = input;
  switch (change.kind) {
    case "guests":
      if (!Number.isInteger(num) || num < 1) stop(ctx, "replan.invalid_change", "The new guest count must be a whole number of at least 1.");
      next = { ...input, guests: num };
      break;
    case "budget":
      if (!Number.isFinite(num) || num <= 0) stop(ctx, "replan.invalid_change", "The new budget must be an amount above ₹0.");
      next = { ...input, budget: Math.round(num) };
      break;
    case "date":
      if (typeof change.value !== "string" || !DATE.test(change.value)) stop(ctx, "replan.invalid_change", "The new date must look like YYYY-MM-DD.");
      next = { ...input, date: change.value };
      break;
    case "vendor_cancel":
    case "custom":
      if (!String(change.value).trim()) stop(ctx, "replan.invalid_change", "Please say what changed.");
      break;
  }
  const finding = checkInput(next, ctx.today);
  if (finding.stop) stop(ctx, finding.stop.code, finding.stop.message);
  return { input: next, notes: finding.notes };
}

/** One-line, organiser-facing description of a change (old value → new value). */
export function describeChange(change: ReplanChange, before: EventInput, after: EventInput): string {
  switch (change.kind) {
    case "guests":
      return `Guests ${fmt(before.guests)} → ${fmt(after.guests)}`;
    case "budget":
      return `Budget ${inr(before.budget)} → ${inr(after.budget)}`;
    case "date":
      return `Date ${before.date} → ${after.date}`;
    case "vendor_cancel":
      return `The ${String(change.value)} vendor cancelled`;
    case "custom":
      return `Change: ${String(change.value).slice(0, 120)}`;
  }
}

const matches = (category: string, text: string) => {
  const c = category.toLowerCase().trim();
  const t = text.toLowerCase();
  return c.length > 0 && (t.includes(c) || c.split(/[\s&/,]+/).some((w) => w.length > 3 && t.includes(w)));
};

/** Ids in the old plan that the change touches directly, per step. */
export function affectedIds(change: ReplanChange, plan: Plan, step: StepKind): string[] {
  if (change.kind !== "vendor_cancel") return [];
  const cat = String(change.value);
  if (step === "budget") return plan.budget.lines.filter((l) => matches(cat, l.category)).map((l) => l.id);
  if (step === "checklist") return plan.checklist.filter((t) => matches(cat, `${t.category} ${t.title}`)).map((t) => t.id);
  if (step === "risks") return plan.risks.filter((r) => matches(cat, `${r.category} ${r.title}`)).map((r) => r.id);
  return plan.schedule.filter((s) => matches(cat, s.title)).map((s) => s.id);
}

const DEFAULT_WHAT: Record<ReplanChange["kind"], Partial<Record<StepKind, string>>> = {
  guests: {
    budget: "Re-split the budget for the new guest count and the recomputed quantities.",
    checklist: "Update catering, seating and volunteer tasks for the new guest count.",
  },
  budget: { budget: "Re-split the new budget across the categories, keeping a contingency." },
  date: { checklist: "Recompute every due date from the new event date." },
  vendor_cancel: {
    budget: "Re-allocate the cancelled vendor's budget line for a replacement vendor.",
    checklist: "Add a task to find and book a replacement vendor, due as early as possible.",
    risks: "Add the risk of a late or more expensive replacement vendor, with a mitigation.",
  },
  custom: {},
};

/** Change items: objection-shaped notes the Workhorse revises against. Ids start with `change-`. */
export function changeItems(change: ReplanChange, label: string, plan: Plan, steps: StepKind[], what: Partial<Record<StepKind, string>>): Objection[] {
  return steps.map((step) => ({
    id: `change-${step}`,
    round: 1,
    checkId: `change.${change.kind}`,
    severity: "major" as const,
    step,
    title: label,
    evidence: `${label}${change.note ? ` (${change.note})` : ""}.`,
    affectedIds: affectedIds(change, plan, step),
    suggestedFix: what[step]?.trim() || DEFAULT_WHAT[change.kind][step] || `Update the ${step} for this change: ${label}.`,
    source: "rule" as const,
    status: "open" as const,
  }));
}

function defaultMessage(label: string, steps: StepKind[], quantities: boolean): string {
  const redo = steps.length ? `The Workhorse will redo the ${steps.join(", ")}` : "No step needs redoing";
  return `${label}${quantities ? ", so quantities were recomputed" : ""}. ${redo}; the Devil's Advocate then re-checks the whole plan.`;
}

/** Old constraints computed in code are replaced with the ones for the new input. */
function updatedBrief(brief: MastermindBrief, before: EventInput, after: EventInput, summary: string, extra: string | null): MastermindBrief {
  const old = new Set(codeConstraints(before));
  const rest = brief.constraints.filter((c) => !old.has(c));
  return {
    ...brief,
    summary: summary.trim() || brief.summary,
    constraints: [...codeConstraints(after), ...(extra ? [extra] : []), ...rest].slice(0, 14),
  };
}

const draftOf = (p: Plan): Draft => ({ schedule: p.schedule, budget: p.budget, checklist: p.checklist, risks: p.risks, quantities: p.quantities });

/** Graph node: applies the organiser's change to the input and queues the affected steps for rework. */
export async function replanNode(state: GraphState, config: LangGraphRunnableConfig): Promise<GraphUpdate> {
  const ctx = ctxOf(config);
  throwIfAborted(ctx);
  const change = state.replanChange;
  const prev = state.basePlan;
  if (!change || !prev) throw new AgentRunError("replan.invalid_change", "There is no plan or change to replan.", true);
  started(ctx, "mastermind", "Reading the change and deciding what to redo");

  const before = prev.input;
  const { input, notes } = applyChange(ctx, before, change);
  for (const n of notes) say(ctx, "system", n);
  const label = describeChange(change, before, input);
  const pb = getPlaybook(input.eventType);
  const version = prev.version + 1;

  let quantities: Quantities = prev.quantities;
  const recompute = input.guests !== before.guests;
  if (recompute) {
    quantities = runTool(
      ctx,
      "mastermind",
      "quantities.compute",
      { guests: input.guests, days: input.days, playbook: pb.id },
      () => computeQuantities(input, pb),
      (q) => `${q.foodPortions} food portions, ${q.waterLitres} L water, ${q.volunteers} volunteers, ${q.accessibleSeats} accessible seats`,
    );
    ctx.emit({ type: "draft.section", agent: "mastermind", data: { section: "quantities", version, value: quantities } });
  }

  const mapped = change.kind === "custom" ? null : AFFECTED_STEPS[change.kind];
  let steps: StepKind[] = mapped ?? ALL_STEPS;
  let summary = "";
  let message = "";
  const what: Partial<Record<StepKind, string>> = {};
  try {
    const { text } = renderPrompt("replan", { today: ctx.today });
    const human = JSON.stringify({
      change,
      before: { guests: before.guests, budget: before.budget, date: before.date, budgetPerGuest: Math.round(before.budget / before.guests), quantities: { ...prev.quantities, notes: undefined } },
      after: { guests: input.guests, budget: input.budget, date: input.date, budgetPerGuest: Math.round(input.budget / input.guests), quantities: { ...quantities, notes: undefined } },
      defaultSteps: mapped ?? [],
      plan: {
        summary: prev.brief.summary,
        schedule: prev.schedule.map((s) => `${s.id}: ${s.title} ${s.start}–${s.end}`),
        budget: prev.budget.lines.map((l) => `${l.id}: ${l.category} ${inr(l.amount)}`),
        checklist: prev.checklist.map((t) => `${t.id}: ${t.title}`),
        risks: prev.risks.map((r) => `${r.id}: ${r.title}`),
      },
    });
    const { data } = await structured("mastermind", ReplanOut, [new SystemMessage(text), new HumanMessage(human)], llmOpts(ctx, "mastermind", "ReplanDecision"));
    if (!mapped) steps = ALL_STEPS.filter((k) => data.steps.includes(k));
    summary = data.summary;
    message = data.message.trim();
    for (const i of data.instructions) if (steps.includes(i.step)) what[i.step] = i.what;
  } catch (e) {
    if (ctx.signal.aborted || !(e instanceof LlmError)) throw e;
    // the map in code still decides; only the wording falls back
  }

  if (!message) message = defaultMessage(label, steps, recompute);
  say(ctx, "mastermind", message);
  if (steps.length === 0) {
    stop(ctx, "replan.no_steps", "This change does not need any part of the plan to be redone, or it could not be applied. Please describe the change differently.");
  }

  const extra =
    change.kind === "vendor_cancel"
      ? `The ${String(change.value)} vendor cancelled; a replacement must be found and booked`
      : change.kind === "custom"
        ? `Organiser change: ${String(change.value).slice(0, MAX_CHANGE_NOTE_CHARS)}`
        : null;
  const brief = updatedBrief(prev.brief, before, input, summary, extra);
  for (const step of brief.steps.filter((s) => steps.includes(s.kind))) {
    ctx.emit({ type: "step.assigned", agent: "mastermind", data: { step: { ...step, id: STEP_IDS[step.kind] } } });
  }

  const old = draftOf(prev);
  return {
    input,
    brief,
    playbook: pb,
    retrieval: retrieve(retrievalQuery(input), 4),
    guardNotes: notes,
    draft: { ...old, quantities },
    firstDraft: old,
    version: prev.version,
    criticalPath: prev.criticalPath ?? [],
    replanItems: changeItems(change, label, prev, steps, what),
  };
}

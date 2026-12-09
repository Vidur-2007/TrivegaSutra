/**
 * mastermind (spec 03 §3.2): retrieve the playbook and guides, compute quantities in code,
 * then write the brief and assign the four steps to the Workhorse.
 */
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import type { LangGraphRunnableConfig } from "@langchain/langgraph";
import type { BriefStep, EventInput, MastermindBrief, Playbook, StepKind } from "@/lib/contracts";
import { computeQuantities } from "@/lib/engine";
import { getPlaybook, playbookExcerpt, retrieveHybrid } from "@/lib/knowledge";
import { structured } from "@/lib/llm/structured";
import { ctxOf, llmOpts, runTool, say, started, throwIfAborted } from "../context";
import { renderPrompt } from "../prompts";
import { MastermindOut } from "../schemas";
import type { GraphState, GraphUpdate } from "../state";
import { eventHours, inr } from "../util";

export const STEP_IDS: Record<StepKind, string> = {
  schedule: "step-schedule",
  budget: "step-budget",
  checklist: "step-checklist",
  risks: "step-risks",
};
const DEPENDS: Record<StepKind, StepKind[]> = { schedule: [], risks: [], budget: ["schedule"], checklist: ["schedule", "budget"] };
const DEFAULT_GOAL: Record<StepKind, string> = {
  schedule: "Timed plan for the day with setup, meals, breaks and teardown",
  budget: "Split the budget across the needed categories with a contingency",
  checklist: "Tasks with owners, durations and dependencies up to the event day",
  risks: "Realistic risks with concrete mitigations",
};
const ORDER: StepKind[] = ["schedule", "budget", "checklist", "risks"];

/** Builds the knowledge-retrieval query for an event (type, setting, size, accessibility). */
export function retrievalQuery(input: EventInput): string {
  const a = input.accessibility;
  return [
    input.eventType.replace("_", " "),
    input.customType ?? "",
    input.venueType,
    input.preferences ?? "",
    a.wheelchairUsers > 0 ? "wheelchair ramp accessible" : "",
    a.hearingSupport ? "hearing interpreter captions" : "",
    a.visualSupport ? "visual large print audio" : "",
    a.quietRoom ? "quiet room" : "",
    input.guests >= 300 ? "crowd safety permissions police" : "",
    input.venueType !== "indoor" ? "outdoor weather rain" : "",
  ]
    .filter(Boolean)
    .join(" ")
    .slice(0, 400);
}

/** Constraints computed in code that must always reach the Workhorse, whatever the model wrote. */
export function codeConstraints(input: EventInput): string[] {
  const a = input.accessibility;
  const out = [`Total spend at most ${inr(input.budget)} (${inr(Math.round(input.budget / input.guests))} per guest)`];
  out.push(`Programme between ${input.startTime} and ${input.endTime}${input.days > 1 ? ` on each of ${input.days} days` : ""}`);
  if (a.wheelchairUsers > 0) out.push(`Step-free access, ramp check and reserved seats for ${a.wheelchairUsers} wheelchair user${a.wheelchairUsers === 1 ? "" : "s"}`);
  if (a.hearingSupport) out.push("Sign-language interpreter or live captions for speeches and announcements");
  if (a.visualSupport) out.push("Large-print or audio programme for guests with visual support needs");
  if (a.quietRoom) out.push("A quiet room away from the speakers");
  return out;
}

/** Turns the model's brief into a MastermindBrief, filling gaps from the playbook. */
export function normalizeBrief(out: MastermindOut, input: EventInput, pb: Playbook): MastermindBrief {
  const steps: BriefStep[] = ORDER.map((kind) => {
    const m = out.steps.find((s) => s.kind === kind);
    return {
      id: STEP_IDS[kind],
      kind,
      goal: m?.goal?.trim() || DEFAULT_GOAL[kind],
      constraints: (m?.constraints ?? []).filter((c) => c.trim()).slice(0, 8),
      dependsOn: DEPENDS[kind].map((k) => STEP_IDS[k]),
    };
  });
  const required = codeConstraints(input);
  const modelConstraints = out.constraints.filter((c) => c.trim());
  return {
    summary: out.summary.trim(),
    objectives: out.objectives.filter((o) => o.trim()).slice(0, 6),
    constraints: [...required, ...modelConstraints].slice(0, 14),
    assumptions: out.assumptions.filter((a) => a.trim()).slice(0, 8),
    playbookIds: [pb.id],
    steps,
  };
}

/** Graph node: picks the playbook, retrieves knowledge and writes the brief and step assignments. */
export async function mastermindNode(state: GraphState, config: LangGraphRunnableConfig): Promise<GraphUpdate> {
  const ctx = ctxOf(config);
  throwIfAborted(ctx);
  const input = state.input;
  started(ctx, "mastermind", "Reading the request and breaking it into steps");

  const pb = getPlaybook(input.eventType);
  const query = retrievalQuery(input);
  const hits = await retrieveHybrid(query, 4, { signal: ctx.signal });
  ctx.emit({
    type: "retrieval.hits",
    agent: "mastermind",
    data: {
      query,
      hits: [
        { id: `playbook:${pb.id}`, title: pb.title, score: 1 },
        ...hits.filter((h) => h.id !== `playbook:${pb.id}`).map(({ id, title, score }) => ({ id, title, score })),
      ],
    },
  });

  const quantities = runTool(
    ctx,
    "mastermind",
    "quantities.compute",
    { guests: input.guests, days: input.days, playbook: pb.id },
    () => computeQuantities(input, pb),
    (q) => `${q.foodPortions} food portions, ${q.waterLitres} L water, ${q.volunteers} volunteers, ${q.accessibleSeats} accessible seats`,
  );
  ctx.emit({ type: "draft.section", agent: "mastermind", data: { section: "quantities", version: 1, value: quantities } });

  const hours = eventHours(input);
  const computed = {
    budgetPerGuest: Math.round(input.budget / input.guests),
    eventHoursPerDay: hours,
    mealsExpected: [...pb.mealsByDuration].sort((a, b) => b.minHours - a.minHours).find((m) => hours >= m.minHours)?.meals ?? 0,
    quantities: { ...quantities, notes: undefined },
  };
  const { text } = renderPrompt("mastermind", { today: ctx.today });
  const human = JSON.stringify({
    event: input,
    computed,
    playbook: playbookExcerpt(pb, input.guests),
    retrieved: hits.map((h) => ({ title: h.title, text: h.text.slice(0, 500) })),
    guardNotes: state.guardNotes,
  });
  const { data } = await structured("mastermind", MastermindOut, [new SystemMessage(text), new HumanMessage(human)], llmOpts(ctx, "mastermind", "MastermindBrief"));
  const brief = normalizeBrief(data, input, pb);

  for (const m of data.messages.slice(0, 4)) say(ctx, "mastermind", m);
  for (const step of brief.steps) ctx.emit({ type: "step.assigned", agent: "mastermind", data: { step } });

  return {
    brief,
    playbook: pb,
    retrieval: hits,
    draft: { ...state.draft, quantities },
  };
}

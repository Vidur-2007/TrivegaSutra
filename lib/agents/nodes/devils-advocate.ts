/**
 * devils_advocate (spec 03 §3.4): (a) deterministic rule checks (engine), (b) real weather from
 * Open-Meteo for outdoor or mixed events with a city, (c) an LLM review on a different model
 * family for what rules cannot see, (d) the health score. Objection ids stay stable across
 * rounds, so the UI can turn the same card green when it is fixed.
 */
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import type { LangGraphRunnableConfig } from "@langchain/langgraph";
import type { CheckResult, Objection, PlanDraft, Review } from "@/lib/contracts";
import { healthScore, runChecks } from "@/lib/engine";
import { structured } from "@/lib/llm/structured";
import { getWeatherRisk, type WeatherRisk } from "@/lib/tools";
import { ctxOf, llmOpts, runTool, runToolAsync, say, started, throwIfAborted, type AgentCtx } from "../context";
import { renderPrompt } from "../prompts";
import { ReviewOut } from "../schemas";
import type { Draft, GraphState, GraphUpdate } from "../state";
import { bySeverity, isSentBack, slug } from "../util";

const allIds = (d: Draft) =>
  new Set([...d.schedule.map((i) => i.id), ...(d.budget?.lines ?? []).map((l) => l.id), ...d.checklist.map((t) => t.id), ...d.risks.map((r) => r.id)]);

function compactDraft(d: Draft) {
  return {
    schedule: d.schedule.map(({ id, day, start, end, title, kind, space, ownerRole }) => ({ id, day, start, end, title, kind, space, ownerRole })),
    budget: d.budget && {
      total: d.budget.total,
      contingency: d.budget.contingency,
      lines: d.budget.lines.map(({ id, category, amount }) => ({ id, category, amount })),
    },
    checklist: d.checklist.map(({ id, title, ownerRole, durationDays, dependsOn, dueDate, eventDay }) => ({ id, title, ownerRole, durationDays, dependsOn, dueDate, eventDay })),
    risks: d.risks.map(({ id, title, category, severity, likelihood }) => ({ id, title, category, severity, likelihood })),
    quantities: d.quantities && { ...d.quantities, notes: undefined },
  };
}

/** Real forecast for outdoor or mixed venues with a city (cached 30 min by the tool). */
async function weatherFor(ctx: AgentCtx, s: GraphState): Promise<WeatherRisk | null> {
  const i = s.input;
  if (i.venueType === "indoor" || !i.city?.trim()) return null;
  try {
    return await runToolAsync(
      ctx,
      "devils_advocate",
      "weather.forecast",
      { city: i.city, date: i.date },
      () => getWeatherRisk(i.city!, i.date, { venueType: i.venueType, today: ctx.today, signal: ctx.signal }),
      (w) => (w.available ? w.summary : w.note),
    );
  } catch (e) {
    if (ctx.signal.aborted) throw e;
    return null; // no forecast: the review runs without the weather risk (tool.result already says it failed)
  }
}

async function llmReview(ctx: AgentCtx, s: GraphState, round: number, failed: CheckResult[], weather: WeatherRisk | null) {
  const { text } = renderPrompt("devils-advocate", { round, maxRounds: ctx.maxRounds });
  const payload = {
    event: s.input,
    brief: { constraints: s.brief?.constraints ?? [], assumptions: s.brief?.assumptions ?? [] },
    draft: compactDraft(s.draft),
    weather: weather
      ? weather.available
        ? { source: "Open-Meteo", summary: weather.summary, rainProbabilityPct: weather.precipitationProbabilityMax, maxTempC: weather.temperatureMax }
        : { available: false, note: weather.note }
      : { available: false, note: "Indoor venue or no city given; no forecast used." },
    ruleResults: failed.map((c) => ({ id: c.id, label: c.label, evidence: c.evidence })),
    previousObjections: s.allObjections
      .filter((o) => o.source === "llm")
      .map((o) => ({ id: o.id, title: o.title, evidence: o.evidence, status: o.status })),
  };
  try {
    const out = await structured("reviewer", ReviewOut, [new SystemMessage(text), new HumanMessage(JSON.stringify(payload))], llmOpts(ctx, "devils_advocate", "Review"));
    return out.data;
  } catch (e) {
    if (ctx.signal.aborted) throw e;
    say(ctx, "devils_advocate", "My model review is unavailable this round; the rule checks still ran.");
    return null;
  }
}

/** LLM objections become contract objections; unknown ids are dropped; rule duplicates are skipped. */
export function llmObjections(out: { objections: ReviewOut["objections"] }, round: number, draft: Draft, rule: Objection[]): Objection[] {
  const ids = allIds(draft);
  const result: Objection[] = [];
  for (const o of out.objections) {
    const affectedIds = o.affectedIds.filter((id) => ids.has(id));
    const dup = rule.some((r) => r.step === o.step && affectedIds.length > 0 && affectedIds.every((id) => r.affectedIds.includes(id)));
    if (dup || !o.evidence.trim()) continue;
    result.push({
      id: "",
      round,
      checkId: `llm.${slug(o.topic)}`,
      severity: o.severity,
      step: o.step,
      title: o.title.trim(),
      evidence: o.evidence.trim(),
      affectedIds,
      suggestedFix: o.suggestedFix.trim(),
      source: "llm",
      status: "open",
    });
  }
  return result;
}

/**
 * Reuse the id of a still-open earlier objection for the same problem (same check; for LLM
 * objections also an overlapping item or the same title). Earlier open objections that are
 * not raised again are marked fixed.
 */
export function reconcile(prev: Objection[], current: Objection[], round: number): { current: Objection[]; all: Objection[] } {
  const open = prev.filter((o) => o.status === "open");
  const used = new Set<string>();
  const counters = new Map<string, number>();
  const withIds = current.map((o) => {
    const match = open.find(
      (p) =>
        !used.has(p.id) &&
        p.checkId === o.checkId &&
        (o.source === "rule" || p.title === o.title || p.affectedIds.some((id) => o.affectedIds.includes(id))),
    );
    if (match) {
      used.add(match.id);
      return { ...o, id: match.id };
    }
    const base = `obj-${round}-${o.checkId.replace(/[^a-z0-9]+/gi, "-")}`;
    const n = (counters.get(base) ?? 0) + 1;
    counters.set(base, n);
    return { ...o, id: n === 1 ? base : `${base}-${n}` };
  });
  const currentIds = new Set(withIds.map((o) => o.id));
  const all = [
    ...prev.map((p) => (p.status === "open" && !currentIds.has(p.id) ? { ...p, status: "fixed" as const } : p)).filter((p) => !currentIds.has(p.id)),
    ...withIds,
  ];
  return { current: withIds, all };
}

/** Graph node: runs the engine checks plus the model review and returns the round's objections. */
export async function devilsAdvocateNode(state: GraphState, config: LangGraphRunnableConfig): Promise<GraphUpdate> {
  const ctx = ctxOf(config);
  throwIfAborted(ctx);
  const round = state.round + 1;
  started(ctx, "devils_advocate", `Checking draft v${state.version} (round ${round} of ${ctx.maxRounds})`);
  if (round === 1) say(ctx, "devils_advocate", "Reviewing on a different model so I don't share the Workhorse's blind spots.");

  // (b) real weather: the forecast risk joins the plan's risks once
  const weather = await weatherFor(ctx, state);
  let d = state.draft;
  if (weather?.available && weather.risk && !d.risks.some((r) => r.source === "weather")) {
    d = { ...d, risks: [...d.risks, { ...weather.risk, source: "weather" as const }] };
    ctx.emit({ type: "draft.section", agent: "devils_advocate", data: { section: "risks", version: state.version, value: d.risks } });
    say(ctx, "devils_advocate", `Forecast risk added: ${weather.summary}`);
  } else if (round === 1 && weather && !weather.available) {
    say(ctx, "devils_advocate", `No forecast yet: ${weather.note}`);
  }

  const planDraft: PlanDraft = {
    version: state.version,
    schedule: d.schedule,
    budget: d.budget!,
    checklist: d.checklist,
    risks: d.risks,
    quantities: d.quantities!,
    ...(state.brief ? { brief: state.brief } : {}),
    ...(state.playbook ? { playbook: state.playbook } : {}),
    today: ctx.today,
  };
  const rules = runTool(
    ctx,
    "devils_advocate",
    "engine.runChecks",
    { version: state.version, items: d.schedule.length, lines: d.budget?.lines.length ?? 0, tasks: d.checklist.length },
    () => runChecks(planDraft, state.input),
    (r) => `${r.checks.filter((c) => c.passed).length} of ${r.checks.length} rule checks passed`,
  );
  const ruleObjs = rules.objections.map((o) => ({ ...o, round, source: "rule" as const, status: "open" as const }));

  const review = await llmReview(ctx, { ...state, draft: d }, round, rules.checks.filter((c) => !c.passed), weather);
  const fromLlm = review ? llmObjections(review, round, d, ruleObjs) : [];
  const { current, all } = reconcile(state.allObjections, [...ruleObjs, ...fromLlm].sort(bySeverity), round);

  const score = healthScore(rules.checks, current);
  const sentBack = current.filter(isSentBack);
  const passed = sentBack.length === 0;
  const fixedNow = all.filter((o) => o.status === "fixed" && state.allObjections.some((p) => p.id === o.id && p.status === "open"));

  for (const objection of current) ctx.emit({ type: "objection.raised", agent: "devils_advocate", data: { objection } });

  const result: Review = {
    round,
    passed,
    healthScore: score,
    objections: current,
    checks: rules.checks,
    summary: review?.summary?.trim() || (passed ? "No blocking problems found." : `${sentBack.length} problems must be fixed.`),
  };
  ctx.emit({ type: "review.completed", agent: "devils_advocate", data: { review: result } });
  ctx.emit({ type: "plan.version", agent: "devils_advocate", data: { version: state.version, healthScore: score } });

  if (fixedNow.length > 0) say(ctx, "devils_advocate", `Confirmed fixed: ${fixedNow.length} earlier objection${fixedNow.length === 1 ? "" : "s"}.`);
  if (passed) {
    say(ctx, "devils_advocate", current.length ? `No blockers left; ${current.length} minor note${current.length === 1 ? "" : "s"} kept.` : "Every check passes. Nothing to send back.");
  } else if (state.infeasible || round >= ctx.maxRounds) {
    say(ctx, "devils_advocate", `${sentBack.length} problem${sentBack.length === 1 ? "" : "s"} remain after round ${round}.`);
  } else {
    const steps = [...new Set(sentBack.map((o) => o.step))].join(", ");
    say(ctx, "devils_advocate", `${sentBack.length} objection${sentBack.length === 1 ? "" : "s"}; sending ${steps} back to the Workhorse.`);
  }

  return { round, reviews: [...state.reviews, result], openObjections: sentBack, allObjections: all, draft: d };
}

/** Conditional edge after the review (spec 03 §3). */
export function routeAfterReview(state: GraphState, maxRounds: number): "workhorse" | "finalize" {
  const last = state.reviews.at(-1);
  if (!last || last.passed) return "finalize";
  if (state.infeasible) return "finalize";
  if (state.round >= maxRounds) return "finalize";
  return "workhorse";
}

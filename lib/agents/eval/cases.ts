/**
 * Golden cases (spec 03 §7–8): builds each case's input and checks the outcome against its
 * expectations. Shared by scripts/try.ts (--case) and eval/run.ts.
 */
import { makeSampleInputs, type EventInput, type Language, type ParseResult, type Plan } from "@/lib/contracts";
import golden from "./golden.json";

export type GoldenCase = {
  id: string;
  name: string;
  sample?: "college_fest" | "workshop" | "birthday";
  overrides?: Partial<Record<keyof EventInput, unknown>>;
  parse?: { language: Language; text: string };
  env?: Record<string, string>;
  expect: {
    status?: Plan["status"][];
    plan?: boolean;
    options?: boolean;
    error?: string;
    mentions?: string[];
    assumption?: string;
    risk?: string;
    fallbacksAtLeast?: number;
    a11yPass?: boolean;
    task?: string;
    task2?: string;
    budget?: string;
    fields?: Record<string, unknown>;
  };
};

export const GOLDEN: GoldenCase[] = (golden as { cases: GoldenCase[] }).cases;

/** Returns the golden case with this id (case-insensitive); throws for an unknown id. */
export function findCase(id: string): GoldenCase {
  const c = GOLDEN.find((x) => x.id.toLowerCase() === id.toLowerCase());
  if (!c) throw new Error(`Unknown case ${id}; known: ${GOLDEN.map((x) => x.id).join(", ")}`);
  return c;
}

const daysBefore = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);

/** Builds the EventInput for a golden case: a sample input plus the case's overrides (date "past" → 7 days ago). */
export function caseInput(c: GoldenCase): EventInput {
  const base = makeSampleInputs()[c.sample ?? "college_fest"];
  const o = { ...(c.overrides ?? {}) };
  if (o.date === "past") o.date = daysBefore(7);
  return { ...base, ...(o as Partial<EventInput>) };
}

export type Outcome =
  | { kind: "plan"; plan: Plan; ms: number }
  | { kind: "error"; code: string; message: string; ms: number }
  | { kind: "parse"; result: ParseResult; ms: number };

const re = (s: string) => new RegExp(s, "i");

/** Text the reviewers and planners wrote, for "mentions" checks. */
function planText(p: Plan): { objections: string; risks: string; tasks: string; assumptions: string; budget: string } {
  const objs = p.reviews.flatMap((r) => r.objections);
  return {
    objections: objs.map((o) => `${o.title ?? ""} ${o.evidence} ${o.suggestedFix}`).join("\n"),
    risks: p.risks.map((r) => `${r.title} ${r.mitigation}`).join("\n"),
    tasks: p.checklist.map((t) => `${t.title} ${t.category}`).join("\n"),
    assumptions: [...p.brief.assumptions, ...p.brief.constraints, p.brief.summary].join("\n"),
    budget: p.budget.lines.map((l) => `${l.category} ${l.rationale}`).join("\n"),
  };
}

/** Returns the failed expectations (empty = pass). */
export function checkOutcome(c: GoldenCase, out: Outcome): string[] {
  const e = c.expect;
  const fail: string[] = [];
  if (e.error) {
    if (out.kind !== "error") fail.push(`expected error ${e.error}, got ${out.kind}`);
    else if (out.code !== e.error) fail.push(`expected error ${e.error}, got ${out.code}`);
    return fail;
  }
  if (e.fields) {
    if (out.kind !== "parse") return [`expected a parse result, got ${out.kind}`];
    for (const [k, v] of Object.entries(e.fields)) {
      const got = (out.result.input as Record<string, unknown>)[k];
      if (JSON.stringify(got) !== JSON.stringify(v)) fail.push(`${k}: expected ${JSON.stringify(v)}, got ${JSON.stringify(got)}`);
    }
    return fail;
  }
  if (out.kind !== "plan") return [`expected a plan, got ${out.kind}${out.kind === "error" ? ` ${out.code}` : ""}`];
  const p = out.plan;
  if (e.status && !e.status.includes(p.status)) fail.push(`status ${p.status}, expected ${e.status.join(" or ")}`);
  if (e.options && !(p.options?.length)) fail.push("no options for an infeasible plan");
  if (e.plan) {
    const last = p.reviews.at(-1);
    const blockers = last?.checks.filter((k) => !k.passed && k.severity === "blocker").map((k) => k.id) ?? [];
    if (blockers.length) fail.push(`blocker rules fail in the final plan: ${blockers.join(", ")}`);
    const sum = p.budget.lines.reduce((s, l) => s + l.amount, 0) + p.budget.contingency;
    if (sum !== p.budget.total) fail.push(`budget does not sum: lines + contingency ${sum} ≠ total ${p.budget.total}`);
    if (!p.schedule.length || !p.budget.lines.length || !p.checklist.length || !p.risks.length) fail.push("a P0 section is empty");
  }
  const t = planText(p);
  const all = Object.values(t).join("\n");
  for (const m of e.mentions ?? []) if (!re(m).test(all)) fail.push(`nothing in the plan mentions /${m}/`);
  if (e.assumption && !re(e.assumption).test(t.assumptions)) fail.push(`no assumption or constraint mentions /${e.assumption}/`);
  if (e.risk && !re(e.risk).test(`${t.risks}\n${t.objections}`)) fail.push(`no risk or objection mentions /${e.risk}/`);
  if (e.fallbacksAtLeast !== undefined && (p.metrics?.fallbacks ?? 0) < e.fallbacksAtLeast) fail.push(`fallbacks ${p.metrics?.fallbacks ?? 0} < ${e.fallbacksAtLeast}`);
  if (e.a11yPass) {
    const bad = p.reviews.at(-1)?.checks.filter((k) => k.id.startsWith("a11y.") && !k.passed).map((k) => k.id) ?? [];
    if (bad.length) fail.push(`accessibility checks fail in the final round: ${bad.join(", ")}`);
  }
  if (e.task && !re(e.task).test(t.tasks)) fail.push(`no task mentions /${e.task}/`);
  if (e.task2 && !re(e.task2).test(t.tasks)) fail.push(`no task mentions /${e.task2}/`);
  if (e.budget && !re(e.budget).test(t.budget)) fail.push(`no budget line mentions /${e.budget}/`);
  return fail;
}

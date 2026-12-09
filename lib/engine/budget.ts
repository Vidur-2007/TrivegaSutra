/**
 * Budget allocation (spec 02 §2.2) with javascript-lp-solver.
 *
 * Per line: amount = lo + base + extra, where lo..hi are the bounds from the proposal and the
 * playbook per-guest range, `base` fills the gap from lo up to the playbook typical amount and
 * `extra` goes above typical up to hi. Objective, in order of weight:
 *   1. maximise t, where every line gets at least t × (priority ÷ 5) of its gap to typical —
 *      a shortfall is shared across lines, weighted by priority, instead of starving big lines;
 *   2. Σ priority × base ÷ typical (the spec's objective) for the rest of the way to typical;
 *   3. money above typical goes by priority first (÷ typical alone would send it to the smallest
 *      categories, e.g. decor before catering).
 * Spending is capped at total − contingency; anything the bounds cannot absorb stays in contingency.
 */
import solver, { type Model } from "javascript-lp-solver";
import type { AllocateBudget, BudgetLine, EventInput, Playbook } from "@/lib/contracts";
import { findCategory, inr } from "./util";

type Bounded = {
  id: string;
  category: string;
  priority: number;
  rationale: string;
  lo: number;
  hi: number;
  typical: number;
};

const roundUp100 = (x: number) => Math.ceil(x / 100 - 1e-9) * 100;

export function contingencyFor(total: number, playbook: Playbook, proposalPct?: number) {
  const pct = Math.max(0.05, playbook.contingencyPct, proposalPct ?? 0);
  return { pct, amount: Math.min(total, roundUp100(total * pct)) };
}

export const allocateBudget: AllocateBudget = (input, proposal, playbook) => {
  const total = input.budget;
  const { pct, amount: contingency } = contingencyFor(total, playbook, proposal.contingencyPct);
  const available = total - contingency;
  const lines = bound(input, proposal.lines, playbook, available);
  const loSum = lines.reduce((s, l) => s + l.lo, 0);

  if (lines.length === 0) {
    return { budget: { total, contingency: total, lines: [], perGuest: perGuest(total, input.guests) }, feasible: true };
  }

  if (loSum > available) {
    const shortfall = loSum - available;
    return {
      budget: scaledToFit(input, lines, contingency, available),
      feasible: false,
      shortfall,
      options: infeasibleOptions(input, lines, pct, shortfall, available),
    };
  }

  const amounts = solve(lines, available - loSum);
  const rounded = roundTo100(lines, amounts, Math.min(available, Math.round(amounts.reduce((s, a) => s + a, 0))));
  const spent = rounded.reduce((s, a) => s + a, 0);
  const out: BudgetLine[] = lines.map((l, i) => ({
    id: l.id,
    category: l.category,
    amount: rounded[i],
    minAmount: Math.round(l.lo),
    ...(Number.isFinite(l.hi) ? { maxAmount: Math.round(l.hi) } : {}),
    priority: l.priority,
    rationale: l.rationale,
  }));
  return {
    budget: { total, contingency: total - spent, lines: out, perGuest: perGuest(total, input.guests) },
    feasible: true,
  };
};

function perGuest(total: number, guests: number) {
  return Math.round((total / guests) * 100) / 100;
}

function bound(input: EventInput, proposal: Parameters<AllocateBudget>[1]["lines"], playbook: Playbook, available: number): Bounded[] {
  const n = Math.max(1, proposal.length);
  return proposal.map((p) => {
    const cat = findCategory(playbook, p.category);
    const g = input.guests;
    const lo = Math.max(0, p.minAmount ?? 0, cat ? cat.perGuestMin * g : 0);
    let hi = Math.min(p.maxAmount ?? Infinity, cat ? cat.perGuestMax * g : Infinity);
    const guess = p.amount && p.amount > 0 ? p.amount : available / n;
    if (!Number.isFinite(hi)) hi = Math.max(lo, guess * 1.5);
    if (lo > hi) hi = lo; // an explicit minimum wins over the playbook ceiling
    const typical = cat ? Math.min(hi, Math.max(lo, cat.perGuestTypical * g)) : Math.min(hi, Math.max(lo, guess));
    return { id: p.id, category: p.category, priority: p.priority, rationale: p.rationale, lo, hi, typical };
  });
}

/** Amounts per line (unrounded) spending at most `slack` above the minimums. */
function solve(lines: Bounded[], slack: number): number[] {
  const constraints: Model["constraints"] = { spend: { max: slack }, t_cap: { max: 1 } };
  const variables: Model["variables"] = { t: { obj: 1e4, t_cap: 1 } };
  // extras must always rank below every base fill: scale them under the smallest base weight
  const minBase = Math.min(...lines.map((l) => (10 * l.priority) / Math.max(1, l.typical)));
  const maxW = Math.max(...lines.map((l) => l.priority / Math.max(1, l.typical)));
  lines.forEach((l, i) => {
    const gap = Math.max(0, l.typical - l.lo);
    const room = Math.max(0, l.hi - l.lo - gap);
    const w = l.priority / Math.max(1, l.typical);
    constraints[`gap_${i}`] = { max: gap };
    constraints[`room_${i}`] = { max: room };
    constraints[`share_${i}`] = { min: 0 };
    variables[`b_${i}`] = { obj: 10 * w, spend: 1, [`gap_${i}`]: 1, [`share_${i}`]: 1 };
    // within one priority, the spec's ÷ typical breaks the tie (small lines reach their max first)
    variables[`e_${i}`] = { obj: ((0.5 * minBase * l.priority) / 5) * (1 + (0.1 * w) / maxW), spend: 1, [`room_${i}`]: 1 };
    (variables.t as Record<string, number>)[`share_${i}`] = -(gap * l.priority) / 5;
  });
  const res = solver.Solve({ optimize: "obj", opType: "max", constraints, variables }) as Record<string, number | boolean | undefined>;
  if (!res.feasible) {
    // cannot happen with these bounds (all-zero is feasible); fall back to the minimums
    return lines.map((l) => l.lo);
  }
  const v = (k: string) => (typeof res[k] === "number" ? (res[k] as number) : 0);
  return lines.map((l, i) => l.lo + v(`b_${i}`) + v(`e_${i}`));
}

/**
 * Round to ₹100 by largest remainder so the rounded lines sum to exactly `target`
 * (any sub-₹100 remainder goes into the highest-priority line).
 */
function roundTo100(lines: Pick<Bounded, "priority" | "hi">[], amounts: number[], target: number): number[] {
  const floored = amounts.map((a) => Math.max(0, Math.floor(a / 100 + 1e-9) * 100));
  let rest = target - floored.reduce((s, a) => s + a, 0);
  const order = amounts
    .map((a, i) => ({ i, frac: a - floored[i] }))
    .sort((x, y) => y.frac - x.frac || lines[y.i].priority - lines[x.i].priority);
  for (const { i } of order) {
    if (rest < 100) break;
    if (floored[i] + 100 > lines[i].hi + 100) continue;
    floored[i] += 100;
    rest -= 100;
  }
  if (rest !== 0) {
    const top = lines.reduce((best, l, i) => (l.priority > lines[best].priority ? i : best), 0);
    floored[top] += rest;
  }
  return floored;
}

function scaledToFit(input: EventInput, lines: Bounded[], contingency: number, available: number) {
  const loSum = lines.reduce((s, l) => s + l.lo, 0) || 1;
  const amounts = lines.map((l) => (l.lo * available) / loSum);
  const rounded = roundTo100(lines.map((l) => ({ priority: l.priority, hi: Infinity })), amounts, available);
  return {
    total: input.budget,
    contingency,
    lines: lines.map((l, i) => ({ id: l.id, category: l.category, amount: rounded[i], minAmount: Math.round(l.lo), priority: l.priority, rationale: l.rationale })),
    perGuest: perGuest(input.budget, input.guests),
  };
}

/** Alternatives computed in code: fewer guests, more budget, or drop low-priority lines. */
function infeasibleOptions(input: EventInput, lines: Bounded[], pct: number, shortfall: number, available: number): string[] {
  const options: string[] = [];
  const g = input.guests;
  const loSum = lines.reduce((s, l) => s + l.lo, 0);

  // guests that fit: assume minimums scale with guests (playbook per-guest minimums do)
  const perGuestMin = loSum / g;
  if (perGuestMin > 0) {
    let fit = Math.floor(available / perGuestMin);
    while (fit > 0 && fit * perGuestMin > available) fit--;
    if (fit >= 1 && fit < g) options.push(`Reduce guests to ${fit} to fit ${inr(input.budget)}`);
  }

  // budget that fits the guests: smallest multiple of ₹1,000 whose spendable part covers the minimums
  let need = Math.ceil(loSum / (1 - pct) / 1000) * 1000;
  while (need - roundUp100(need * pct) < loSum) need += 1000;
  options.push(`Raise the budget to ${inr(need)} for ${g} guests`);

  // drop the lowest-priority lines until the shortfall is covered
  const drop: Bounded[] = [];
  let saved = 0;
  for (const l of [...lines].sort((a, b) => a.priority - b.priority || b.lo - a.lo)) {
    if (saved >= shortfall) break;
    if (l.priority >= 5) break;
    drop.push(l);
    saved += l.lo;
  }
  if (saved >= shortfall && drop.length) {
    options.push(`Drop ${drop.map((l) => l.category).join(", ")} (saves ${inr(saved)} of minimum spend)`);
  }
  return options;
}

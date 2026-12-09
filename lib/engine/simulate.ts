/**
 * Instant what-if simulator (no model calls): quantities, an LP budget split with the playbook's
 * default priorities, the minimum and typical budget for a guest count, and savings suggestions.
 * Every rupee figure comes from playbook per-guest bands (planning estimates).
 */
import type { Budget, BudgetProposal, EventInput, Playbook, Quantities } from "@/lib/contracts";
import { allocateBudget, contingencyFor } from "./budget";
import { computeQuantities } from "./quantities";
import { findCategory, inr, isCatering } from "./util";

export type SimulateResult = {
  quantities: Quantities;
  budget: Budget;
  feasible: boolean;
  /** ₹ missing to cover the playbook minimums (0 when feasible) */
  shortfall: number;
  /** ₹ per guest of the input budget */
  perGuest: number;
  /** smallest budget that covers every playbook minimum plus contingency, to ₹100 */
  minimumBudget: number;
};

export type BudgetCurvePoint = { guests: number; minimumBudget: number; typicalBudget: number };

export type SavingSuggestion = {
  id: string;
  category: string;
  /** whole rupees saved */
  amount: number;
  reason: string;
};

const DEFAULT_PRIORITY = 3;

/** The playbook's categories as a budget proposal with their default priorities. */
export function playbookProposal(playbook: Playbook): BudgetProposal {
  return {
    lines: playbook.budgetCategories.map((c, i) => ({
      id: `sim-${i + 1}`,
      category: c.category,
      priority: c.priority ?? DEFAULT_PRIORITY,
      rationale: `${c.category}: ${inr(c.perGuestMin)}–${inr(c.perGuestMax)} per guest (planning estimate)`,
    })),
  };
}

/** Smallest budget B (multiple of ₹100) with B − contingency(B) ≥ spend. */
export function budgetCovering(spend: number, playbook: Playbook): number {
  if (spend <= 0) return 0;
  const { pct } = contingencyFor(100, playbook);
  let b = Math.ceil(spend / (1 - pct) / 100) * 100;
  while (b - contingencyFor(b, playbook).amount < spend) b += 100;
  while (b > 100 && b - 100 - contingencyFor(b - 100, playbook).amount >= spend) b -= 100;
  return b;
}

const sumPerGuest = (playbook: Playbook, key: "perGuestMin" | "perGuestTypical") =>
  playbook.budgetCategories.reduce((s, c) => s + c[key], 0);

export function simulate(input: EventInput, playbook: Playbook): SimulateResult {
  const quantities = computeQuantities(input, playbook);
  const result = allocateBudget(input, playbookProposal(playbook), playbook);
  return {
    quantities,
    budget: result.budget,
    feasible: result.feasible,
    shortfall: result.feasible ? 0 : Math.max(0, Math.round(result.shortfall ?? 0)),
    perGuest: Math.round(input.budget / input.guests),
    minimumBudget: budgetCovering(Math.ceil(sumPerGuest(playbook, "perGuestMin") * input.guests), playbook),
  };
}

export function budgetCurve(input: EventInput, playbook: Playbook, guestSteps: number[]): BudgetCurvePoint[] {
  const min = sumPerGuest(playbook, "perGuestMin");
  const typ = sumPerGuest(playbook, "perGuestTypical");
  return [...new Set(guestSteps.filter((g) => Number.isFinite(g) && g >= 1).map(Math.round))]
    .sort((a, b) => a - b)
    .map((guests) => ({
      guests,
      minimumBudget: budgetCovering(Math.ceil(min * guests), playbook),
      typicalBudget: budgetCovering(Math.ceil(typ * guests), playbook),
    }));
}

const CONTINGENCY_TARGET = 0.08;
const down100 = (x: number) => Math.floor(x / 100) * 100;

/** Up to 5 savings, largest first, each computed from playbook bands only. */
export function suggestSavings(budget: Budget, input: EventInput, playbook: Playbook): SavingSuggestion[] {
  const out: SavingSuggestion[] = [];
  for (const line of budget.lines) {
    const band = findCategory(playbook, line.category);
    if (!band) continue;
    const typical = band.perGuestTypical * input.guests;
    const save = down100(line.amount - typical);
    if (save < 100) continue;
    const perGuest = Math.round(line.amount / input.guests);
    const reason = isCatering(line.category, playbook)
      ? `Catering is ${inr(perGuest)} per guest; the typical is ${inr(band.perGuestTypical)} per guest (planning estimate)`
      : `${line.category} is ${inr(line.amount)}; the typical for ${input.guests} guests is ${inr(typical)} (planning estimate)`;
    out.push({ id: `save-${line.id}`, category: line.category, amount: save, reason });
  }
  const pct = budget.total > 0 ? budget.contingency / budget.total : 0;
  const floorPct = Math.max(CONTINGENCY_TARGET, 0.05, playbook.contingencyPct);
  if (pct > floorPct + 1e-9) {
    const keep = Math.ceil((budget.total * floorPct) / 100) * 100;
    const save = down100(budget.contingency - keep);
    if (save >= 100) {
      out.push({
        id: "save-contingency",
        category: "Contingency",
        amount: save,
        reason: `Contingency is ${Math.round(pct * 100)} %; ${Math.round(floorPct * 100)} % (${inr(keep)}) still covers surprises`,
      });
    }
  }
  return out.sort((a, b) => b.amount - a.amount).slice(0, 5);
}

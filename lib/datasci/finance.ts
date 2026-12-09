/** Data Lab, group 3: budget and financial data science (models 11–16). */
import type { Plan, Playbook } from "@/lib/contracts";
import { costModel, monteCarloBudget, mulberry32, quantile, triangular } from "@/lib/analytics";
import { clamp, fixed, rupees, type Range } from "./util";

// ───────── 11. Expense anomalies (robust z, playbook range, duplicates) ─────────

export type Expense = { category: string; amount: number; note?: string };
export type Anomaly = { what: string; why: string };

/** A budget line this far above the playbook maximum is flagged. */
const RANGE_TOLERANCE = 1.15;
/** Iglewicz–Hoaglin cut-off for the modified z-score. */
const ROBUST_Z_CUTOFF = 3.5;
/** Scales the median absolute deviation to a standard deviation for normal data. */
const MAD_SCALE = 0.6745;

const sortedCopy = (xs: number[]) => [...xs].sort((a, b) => a - b);

export function anomalies(plan: Plan, pb: Playbook, expenses: Expense[]): Anomaly[] {
  const out: Anomaly[] = [];
  for (const band of costModel(plan, pb).bands) {
    const line = plan.budget.lines.find((l) => l.category === band.category);
    if (line && line.amount > band.max * RANGE_TOLERANCE) {
      out.push({ what: `${line.category} ${rupees(line.amount)}`, why: `above the playbook range (${rupees(band.min)}–${rupees(band.max)})` });
    }
  }

  const amounts = expenses.map((e) => e.amount);
  const median = quantile(sortedCopy(amounts), 0.5);
  const mad = quantile(sortedCopy(amounts.map((a) => Math.abs(a - median))), 0.5) || 1;
  expenses.forEach((e, i) => {
    const z = (MAD_SCALE * (e.amount - median)) / mad;
    const label = `${e.category} ${rupees(e.amount)}`;
    if (z > ROBUST_Z_CUTOFF) out.push({ what: label, why: `outlier (robust z ${z.toFixed(1)} against the other expenses)` });
    const firstSame = expenses.findIndex((f) => f.category === e.category && f.amount === e.amount);
    if (firstSame < i) out.push({ what: label, why: "possible duplicate entry" });
  });
  return out;
}

// ───────── 12. Final cost (estimate at completion) ─────────

export function finalCost(plan: Plan, spent: Record<string, number>, pctDone: number) {
  const done = clamp(pctDone / 100, 0.05, 1);
  const rows = plan.budget.lines.map((l) => {
    const s = spent[l.category] ?? 0;
    // Early on trust the plan; later trust the burn rate (spend ÷ share done).
    const eac = Math.round(done * (s / done) + (1 - done) * Math.max(l.amount, s));
    return { category: l.category, planned: l.amount, spent: s, eac, over: eac - l.amount };
  });
  const eac = rows.reduce((t, r) => t + r.eac, 0) + plan.budget.contingency;
  const sorted = rows.sort((a, b) => b.over - a.over);
  return {
    rows: sorted,
    eac,
    budget: plan.input.budget,
    overrun: eac - plan.input.budget,
    drivers: sorted.filter((r) => r.over > 0).slice(0, 3).map((r) => r.category),
  };
}

// ───────── 13. Budget risk with shocks (Monte Carlo) ─────────

export type Shocks = {
  /** catering price rise, [min, max] in % */
  cateringPct: [number, number];
  overtimeP: number;
  overtimeCost: number;
  transportP: number;
  transportCost: number;
};

export function budgetRisk(plan: Plan, pb: Playbook, shocks: Shocks, runs = 2000) {
  const base = monteCarloBudget(plan, pb, runs);
  const rnd = mulberry32(7);
  const catering = plan.budget.lines.filter((l) => /cater|food/i.test(l.category)).reduce((t, l) => t + l.amount, 0);
  const [riseMin, riseMax] = shocks.cateringPct;
  const totals: number[] = [];
  for (let i = 0; i < runs; i++) {
    const baseCost = base.p50 + (base.p90 - base.p10) * (rnd() - 0.5);
    const cateringRise = (catering * triangular(rnd(), riseMin, (riseMin + riseMax) / 2, riseMax)) / 100;
    const overtime = rnd() < shocks.overtimeP ? shocks.overtimeCost : 0;
    const transport = rnd() < shocks.transportP ? shocks.transportCost : 0;
    totals.push(baseCost + cateringRise + overtime + transport);
  }
  totals.sort((a, b) => a - b);
  return {
    p10: Math.round(quantile(totals, 0.1)),
    p50: Math.round(quantile(totals, 0.5)),
    p90: Math.round(quantile(totals, 0.9)),
    pOver: fixed(totals.filter((t) => t > base.budget).length / runs, 2),
    baseOver: base.pOverBudget,
  };
}

// ───────── 14. Vendor price benchmark (normalised unit price vs range) ─────────

export function benchmark(quote: number, units: number, unitLo: number, unitHi: number) {
  const unit = quote / Math.max(units, 1);
  const position = (unit - unitLo) / (unitHi - unitLo || 1);
  const verdict =
    position > 1 ? "above range: negotiate"
    : position < 0 ? "below range: check what is excluded"
    : position > 0.7 ? "high end of range"
    : "fair";
  return { unit: Math.round(unit), percentile: Math.round(clamp(position, 0, 1) * 100), verdict };
}

// ───────── 15 + 16. Revenue scenarios and break-even ─────────

export type Revenue = {
  ticket: number;
  sponsors: { amount: number; p: number }[];
  stalls: number;
  stallFee: number;
  perHeadFnB: number;
  discountPct: number;
};

const expectedSponsorship = (r: Revenue) => r.sponsors.reduce((t, s) => t + s.amount * s.p, 0);
const netTicket = (r: Revenue) => r.ticket * (1 - r.discountPct / 100);

export function revenue(att: Range, r: Revenue) {
  const sponsorship = expectedSponsorship(r);
  const at = (n: number) => Math.round(n * netTicket(r) + sponsorship + r.stalls * r.stallFee + n * r.perHeadFnB);
  return { low: at(att.low), expected: at(att.expected), high: at(att.high), sponsorsExpected: Math.round(sponsorship) };
}

export function breakEven(cost: number, r: Revenue, attendees: number, dailySales: number, sold: number) {
  const perHead = netTicket(r) + r.perHeadFnB;
  const fixedIncome = expectedSponsorship(r) + r.stalls * r.stallFee;
  const ticketsNeeded = perHead > 0 ? Math.max(0, Math.ceil((cost - fixedIncome) / perHead)) : Infinity;
  const income = fixedIncome + perHead * attendees;
  const heads = Math.max(attendees, 1);
  return {
    ticketsNeeded,
    margin: income ? fixed(((income - cost) / income) * 100, 1) : 0,
    costPerAttendee: Math.round(cost / heads),
    revenuePerAttendee: Math.round(income / heads),
    discountCost: Math.round(r.ticket * (r.discountPct / 100) * attendees),
    daysToBreakEven:
      ticketsNeeded === Infinity ? null : Math.max(0, Math.ceil((ticketsNeeded - sold) / Math.max(dailySales, 0.01))),
  };
}

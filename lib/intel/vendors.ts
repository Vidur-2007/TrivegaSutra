/** Vendors and money: vendor scoring, the negotiation helper and the budget-leak check. */
import type { Plan, Playbook } from "@/lib/contracts";
import { findCategory, inr, labelsMatch } from "@/lib/engine/util";

// ───────────── 6. vendor reliability ─────────────

export type Vendor = { name: string; price: number; onTimePct: number; cancellations: number; jobs: number; rating: number };

/** Score weights: reliability, rating and price (cheapest = 1). */
const VENDOR_W = { reliability: 0.45, rating: 0.25, price: 0.3 };
/** Within reliability: on-time share and the share of jobs not cancelled. */
const RELIABILITY_W = { onTime: 0.6, notCancelled: 0.4 };

export function scoreVendors(vendors: Vendor[]) {
  const minPrice = Math.min(...vendors.filter((v) => v.price > 0).map((v) => v.price));
  return vendors
    .map((v) => {
      const reliability = RELIABILITY_W.onTime * (v.onTimePct / 100) + RELIABILITY_W.notCancelled * (1 - v.cancellations / Math.max(1, v.jobs));
      const priceScore = v.price > 0 ? minPrice / v.price : 0;
      const score = Math.round(100 * (VENDOR_W.reliability * reliability + VENDOR_W.rating * (v.rating / 5) + VENDOR_W.price * priceScore));
      return { ...v, reliability: Math.round(reliability * 100), score };
    })
    .sort((a, b) => b.score - a.score);
}

// ───────────── 7. negotiation helper ─────────────

/**
 * Target = the lower of the plan's budget line and the playbook typical × guests.
 * Maximum = line + contingency, capped at the playbook maximum × guests (planning estimates).
 * Returns null when there is neither a line nor a playbook band to compare against.
 */
export function negotiate(plan: Plan, playbook: Playbook, category: string, quote: number) {
  const line = plan.budget.lines.find((l) => labelsMatch(l.category, category));
  const band = findCategory(playbook, category);
  const guests = plan.input.guests;
  const lineAmount = line?.amount ?? 0;
  const target = Math.min(line?.amount ?? Infinity, band ? band.perGuestTypical * guests : Infinity);
  const max = Math.max(lineAmount, band ? Math.min(band.perGuestMax * guests, lineAmount + plan.budget.contingency) : 0);
  if (!Number.isFinite(target)) return null;

  const abovePct = Math.round(((quote - target) / target) * 100);
  const message =
    abovePct <= 0
      ? `The quote of ${inr(quote)} is within our planned ${inr(target)}. Please confirm the inclusions (GST, delivery, setup) in writing.`
      : `Thank you for the quote of ${inr(quote)} for ${guests} guests. Our planned amount for ${category.toLowerCase()} is ${inr(target)}. ` +
        `Could you offer a revised package near ${inr(target)}, for example by adjusting the menu or service hours? Our maximum is ${inr(max)}.`;
  return {
    line: line?.category ?? category,
    target,
    max,
    abovePct,
    message,
    basis: "Target = min(budget line, playbook typical × guests); maximum = line + contingency, capped at playbook max × guests (planning estimates)",
  };
}

// ───────────── 8. budget leak detector ─────────────

/** Costs that are often forgotten, and the words that show the plan covers them. */
const LEAKS: [string, RegExp][] = [
  ["GST and service charges", /gst|tax|service charge/i],
  ["Transport and delivery", /transport|delivery|logistic|travel/i],
  ["Setup and dismantling", /setup|set-up|dismantl|teardown|labou?r/i],
  ["Generator and electricity", /generator|power|electric/i],
  ["Security deposits", /deposit|advance/i],
  ["Overtime charges", /overtime|extra hour/i],
  ["Last-minute purchases", /misc|contingency|petty|last.minute/i],
];

export function budgetLeaks(plan: Plan) {
  const text = [...plan.budget.lines.map((l) => `${l.category} ${l.rationale}`), ...plan.checklist.map((t) => t.title)].join(" \n ");
  // a contingency fund covers last-minute purchases even when no line mentions them
  return LEAKS.map(([label, re]) => ({ label, covered: re.test(text) || (label.startsWith("Last") && plan.budget.contingency > 0) }));
}

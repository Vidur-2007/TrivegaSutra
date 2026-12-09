import { describe, expect, it } from "vitest";
import { makeCollegeFestInput } from "@/lib/contracts";
import { getPlaybook } from "@/lib/knowledge";
import { budgetCurve, simulate, suggestSavings } from "./simulate";

const pb = getPlaybook("college_fest");
const input = makeCollegeFestInput(new Date("2026-12-09T00:00:00+05:30"));

describe("simulate", () => {
  it("splits the college-fest sample exactly and reports the minimum budget", () => {
    const r = simulate(input, pb);
    const sum = r.budget.lines.reduce((s, l) => s + l.amount, 0) + r.budget.contingency;
    expect(sum).toBe(input.budget);
    expect(r.perGuest).toBe(400);
    expect(r.minimumBudget % 100).toBe(0);
    expect(r.feasible).toBe(r.minimumBudget <= input.budget);
    expect(r.shortfall === 0).toBe(r.feasible);
    expect(r.quantities.foodPortions).toBeGreaterThan(input.guests);
  });

  it("is infeasible with a shortfall for 500 guests on ₹20,000", () => {
    const r = simulate({ ...input, budget: 20000 }, pb);
    expect(r.feasible).toBe(false);
    expect(r.shortfall).toBeGreaterThan(0);
    expect(r.minimumBudget).toBeGreaterThan(20000);
  });
});

describe("budgetCurve", () => {
  it("is sorted, deduplicated and rises with guests; typical ≥ minimum", () => {
    const c = budgetCurve(input, pb, [1000, 100, 500, 500]);
    expect(c.map((p) => p.guests)).toEqual([100, 500, 1000]);
    for (const p of c) expect(p.typicalBudget).toBeGreaterThanOrEqual(p.minimumBudget);
    expect(c[2].minimumBudget).toBeGreaterThan(c[0].minimumBudget);
    expect(c[1].minimumBudget).toBe(simulate(input, pb).minimumBudget);
  });
});

describe("suggestSavings", () => {
  it("returns at most 5 positive savings, largest first, from playbook bands", () => {
    const rich = { ...input, budget: 1_000_000 };
    const s = suggestSavings(simulate(rich, pb).budget, rich, pb);
    expect(s.length).toBeGreaterThan(0);
    expect(s.length).toBeLessThanOrEqual(5);
    for (const x of s) expect(x.amount).toBeGreaterThan(0);
    expect([...s].sort((a, b) => b.amount - a.amount)).toEqual(s);
    expect(new Set(s.map((x) => x.id)).size).toBe(s.length);
  });

  it("suggests trimming a contingency above 8 %", () => {
    const b = simulate(input, pb).budget;
    const padded = { ...b, contingency: 24000, lines: b.lines };
    const s = suggestSavings(padded, input, pb);
    const c = s.find((x) => x.id === "save-contingency");
    expect(c?.amount).toBe(24000 - Math.ceil((200000 * Math.max(0.08, pb.contingencyPct)) / 100) * 100);
  });

  it("suggests nothing for a tight budget", () => {
    const b = simulate({ ...input, budget: 20000 }, pb).budget;
    expect(suggestSavings(b, { ...input, budget: 20000 }, pb)).toEqual([]);
  });
});

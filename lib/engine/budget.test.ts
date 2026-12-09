import { describe, expect, it } from "vitest";
import { BudgetSchema, type BudgetProposal } from "@/lib/contracts";
import { allocateBudget } from "./budget";
import { runChecks } from "./checks";
import { cleanDraft, festInput, testPlaybook } from "./__tests__/fixtures";

const proposal: BudgetProposal = {
  lines: testPlaybook.budgetCategories.map((c, i) => ({
    id: `b${i + 1}`,
    category: c.category,
    priority: c.priority ?? 3,
    rationale: "test",
  })),
};

describe("allocateBudget", () => {
  it("sums exactly to total − contingency, ₹100 lines, contingency ≥ playbook 8 %", () => {
    const { budget, feasible } = allocateBudget(festInput(), proposal, testPlaybook);
    expect(feasible).toBe(true);
    expect(BudgetSchema.safeParse(budget).success).toBe(true);
    expect(budget.total).toBe(200000);
    expect(budget.contingency).toBe(16000);
    expect(budget.lines.reduce((s, l) => s + l.amount, 0) + budget.contingency).toBe(200000);
    for (const l of budget.lines) expect(l.amount % 100).toBe(0);
    expect(budget.perGuest).toBe(400);
  });

  it("respects playbook per-guest bounds and passes the budget rule checks", () => {
    const input = festInput();
    const { budget } = allocateBudget(input, proposal, testPlaybook);
    for (const l of budget.lines) {
      const c = testPlaybook.budgetCategories.find((x) => x.category === l.category)!;
      expect(l.amount).toBeGreaterThanOrEqual(c.perGuestMin * input.guests - 100);
      expect(l.amount).toBeLessThanOrEqual(c.perGuestMax * input.guests + 100);
    }
    const draft = { ...cleanDraft(), budget };
    const failed = runChecks(draft, input).objections.filter((o) => o.step === "budget").map((o) => o.checkId);
    expect(failed).toEqual([]);
  });

  it("shares a tight budget by priority instead of starving the big lines", () => {
    const { budget } = allocateBudget(festInput(), proposal, testPlaybook);
    const byCat = Object.fromEntries(budget.lines.map((l) => [l.category, l.amount]));
    // catering (priority 5) gets well above its ₹75,000 minimum
    expect(byCat["Catering"]).toBeGreaterThan(80000);
    // no line goes above typical while the budget is below the sum of typicals (₹1,98,000 > ₹1,84,000)
    for (const l of budget.lines) {
      const c = testPlaybook.budgetCategories.find((x) => x.category === l.category)!;
      expect(l.amount).toBeLessThanOrEqual(c.perGuestTypical * 500 + 100);
    }
  });

  it("spends above typical on high-priority lines when there is room", () => {
    const { budget } = allocateBudget({ ...festInput(), budget: 300000 }, proposal, testPlaybook);
    expect(budget.lines.reduce((s, l) => s + l.amount, 0) + budget.contingency).toBe(300000);
    expect(budget.contingency).toBe(24000);
    const sec = budget.lines.find((l) => l.category === "Security & first aid")!;
    expect(sec.amount).toBeGreaterThan(7500);
  });

  it("honours proposal min/max and keeps an exact sum when the budget is not a multiple of ₹100", () => {
    const p: BudgetProposal = {
      lines: proposal.lines.map((l) => (l.category === "Prizes" ? { ...l, minAmount: 20000, maxAmount: 20000 } : l)),
    };
    const input = { ...festInput(), budget: 200050 };
    const { budget } = allocateBudget(input, p, testPlaybook);
    expect(budget.lines.find((l) => l.category === "Prizes")!.amount).toBe(20000);
    expect(budget.lines.reduce((s, l) => s + l.amount, 0) + budget.contingency).toBe(200050);
  });

  it("keeps money it cannot place in contingency instead of breaking bounds", () => {
    const { budget, feasible } = allocateBudget({ ...festInput(), budget: 900000 }, proposal, testPlaybook);
    expect(feasible).toBe(true);
    const maxSum = testPlaybook.budgetCategories.reduce((s, c) => s + c.perGuestMax * 500, 0);
    expect(budget.lines.reduce((s, l) => s + l.amount, 0)).toBe(maxSum);
    expect(budget.contingency).toBe(900000 - maxSum);
  });

  it("returns shortfall and options when minimums exceed the budget", () => {
    const input = { ...festInput(), budget: 100000 };
    const res = allocateBudget(input, proposal, testPlaybook);
    // minimums 264/guest × 500 = ₹1,32,000; spendable 1,00,000 − 8,000 = ₹92,000
    expect(res.feasible).toBe(false);
    expect(res.shortfall).toBe(40000);
    expect(res.options).toHaveLength(3);
    expect(res.options![0]).toBe("Reduce guests to 348 to fit ₹1,00,000");
    expect(res.options![1]).toBe("Raise the budget to ₹1,44,000 for 500 guests");
    expect(res.options![2]).toMatch(/^Drop /);
    // the returned budget still adds up, so the UI can show it
    expect(res.budget.lines.reduce((s, l) => s + l.amount, 0) + res.budget.contingency).toBe(100000);
  });
});

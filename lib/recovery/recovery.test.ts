import { describe, expect, it } from "vitest";
import { makeFixtureRun } from "@/lib/contracts";
import { getPlaybook } from "@/lib/knowledge";
import { analyseImpact, applyRecovery, recoveryOptions } from "./index";

const plan = makeFixtureRun(new Date("2026-12-09T00:00:00+05:30")).plan;
const pb = getPlaybook(plan.input.eventType);
const stageItem = plan.schedule.find((s) => s.space === "Main stage" && s.kind === "activity" && s.start >= "13:00")!;

describe("analyseImpact", () => {
  it("cascades a lunch delay to the owner's event-day tasks", () => {
    const imp = analyseImpact(plan, { itemId: "s4", kind: "delay", minutes: 45, now: "12:30" }, pb);
    expect(imp.target.title).toBe("Lunch");
    expect(imp.roles).toContain("Hospitality lead");
  });

  it("pushes same-space followers when a stage item runs late", () => {
    const imp = analyseImpact(plan, { itemId: stageItem.id, kind: "delay", minutes: 60, now: "13:30" }, pb);
    expect(imp.items.some((i) => (i.shiftMin ?? 0) > 0)).toBe(true);
  });
});

describe("recoveryOptions", () => {
  it("offers shift, compress and backup for a 45-minute catering delay, validated by the rule checks", () => {
    const r = recoveryOptions(plan, { itemId: "s4", kind: "delay", minutes: 45, now: "12:30" }, pb);
    const ids = r.options.map((o) => o.id);
    expect(ids).toEqual(expect.arrayContaining(["shift", "compress", "backup"]));
    for (const o of r.options) {
      const lunch = o.schedule.find((s) => s.id === "s4")!;
      if (o.id === "shift") expect(lunch.start).toBe("13:45");
      if (o.id === "backup") {
        expect(lunch.start).toBe("13:00");
        expect(o.extraCost).toBeGreaterThan(0);
        const sum = o.budget.lines.reduce((s, l) => s + l.amount, 0) + o.budget.contingency;
        expect(sum).toBe(plan.budget.total);
      }
      expect(["approved", "caveats", "rejected"]).toContain(o.verdict);
    }
    expect(r.options.filter((o) => o.recommended).length).toBeLessThanOrEqual(1);
    // no option may move an item that already happened
    for (const o of r.options) {
      const inaug = o.schedule.find((s) => s.id === "s1")!;
      expect(inaug.start).toBe("09:00");
    }
  });

  it("rejects a backup that costs more than the contingency", () => {
    const poor = { ...plan, budget: { ...plan.budget, contingency: 100, lines: plan.budget.lines.map((l, i) => (i === 0 ? { ...l, amount: l.amount + plan.budget.contingency - 100 } : l)) } };
    const r = recoveryOptions(poor, { itemId: "s4", kind: "delay", minutes: 45, now: "12:30" }, pb);
    const b = r.options.find((o) => o.id === "backup")!;
    expect(b.verdict).toBe("rejected");
    expect(b.hardViolations[0]).toMatch(/contingency/);
  });

  it("handles a cancellation with close-the-gap and free-time options", () => {
    const r = recoveryOptions(plan, { itemId: stageItem.id, kind: "cancel", now: "12:00" }, pb);
    expect(r.options.map((o) => o.id)).toEqual(expect.arrayContaining(["close_gap", "free_time"]));
    const gap = r.options.find((o) => o.id === "close_gap")!;
    expect(gap.schedule.some((s) => s.id === stageItem.id)).toBe(false);
  });
});

describe("applyRecovery", () => {
  it("makes a new version with a diff and per-role notices", () => {
    const inc = { itemId: "s4", kind: "delay" as const, minutes: 45, now: "12:30" };
    const r = recoveryOptions(plan, inc, pb);
    const shift = r.options.find((o) => o.id === "shift")!;
    const out = applyRecovery(plan, shift, inc);
    expect(out.plan.version).toBe(plan.version + 1);
    expect(out.diff.changes.length).toBeGreaterThan(0);
    expect(out.notices.find((n) => n.role === "Hospitality lead")?.lines.join(" ")).toMatch(/Lunch: now 13:45/);
  });
});

import { describe, expect, it } from "vitest";
import { makeFixtureRun } from "@/lib/contracts";
import { getPlaybook } from "@/lib/knowledge";
import * as I from "./index";

const plan = makeFixtureRun(new Date("2026-12-09T00:00:00+05:30")).plan;
const pb = getPlaybook(plan.input.eventType);

describe("intel", () => {
  it("readiness rises as tasks are done", () => {
    const a = I.readiness(plan, new Set());
    const b = I.readiness(plan, new Set(plan.checklist.map((t) => t.id)));
    expect(b.score).toBeGreaterThan(a.score);
    expect(b.parts.find((p) => p.key === "tasks")!.pct).toBe(100);
  });
  it("autopilot finds overdue tasks and their dependents after the due dates", () => {
    const r = I.autopilot(plan, plan.input.date, new Set());
    expect(r.overdue.length).toBeGreaterThan(0);
    expect(r.next.length).toBeLessThanOrEqual(3);
  });
  it("check-in queue: more counters, shorter wait", () => {
    const one = I.checkIn({ guests: 500, arrivalWindowMin: 30, counters: 2, serviceSec: 30 });
    const four = I.checkIn({ guests: 500, arrivalWindowMin: 30, counters: 10, serviceSec: 30 });
    expect(one.peakQueue).toBeGreaterThan(0);
    expect(four.waitMin).toBeLessThan(one.waitMin);
    expect(one.countersNeeded).toBeGreaterThan(2);
  });
  it("vendors, negotiation, leaks, concierge, sentiment, DNA, a11y, report", () => {
    const v = I.scoreVendors([{ name: "A", price: 100, onTimePct: 60, cancellations: 2, jobs: 10, rating: 3 }, { name: "B", price: 110, onTimePct: 98, cancellations: 0, jobs: 10, rating: 4.6 }]);
    expect(v[0].name).toBe("B");
    const n = I.negotiate(plan, pb, "Catering", 200000)!;
    expect(n.abovePct).toBeGreaterThan(0);
    expect(I.budgetLeaks(plan).length).toBe(7);
    expect(I.concierge(plan, "When is lunch?").join(" ")).toMatch(/Lunch/);
    const s = I.sentiment("Lunch queue was too long\nFood ran out\nGreat DJ night");
    expect(s.alerts.join(" ")).toMatch(/Food/);
    expect(I.eventDNA("Registration took 20 minutes and food ran out").length).toBe(2);
    expect(I.accessibilityIntel(plan).needs.length).toBe(5);
    expect(I.eventReport(plan, { spend: 210000 }, ["x"])).toMatch(/\+5 %/);
    expect(I.objectives(plan, {}).total).toBeGreaterThanOrEqual(0);
    expect(I.crowdBySlot(plan).length).toBeGreaterThan(0);
    expect(I.relatedEntities(plan, plan.checklist[1].id).length).toBeGreaterThan(0);
    expect(I.sustainability(plan, pb).length).toBe(3);
  });
});

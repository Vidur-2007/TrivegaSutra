import { describe, expect, it } from "vitest";
import { makeFixtureRun } from "@/lib/contracts";
import { getPlaybook } from "@/lib/knowledge";
import { monteCarloBudget, mulberry32, planStats, quantile, runStats, sensitivity, triangular } from "./index";

const run = makeFixtureRun(new Date("2026-12-09T00:00:00+05:30"));
const plan = run.plan;
const pb = getPlaybook(plan.input.eventType);

describe("prng and distributions", () => {
  it("mulberry32 is reproducible and in [0, 1)", () => {
    const a = mulberry32(42), b = mulberry32(42);
    const xs = Array.from({ length: 100 }, () => a());
    expect(xs).toEqual(Array.from({ length: 100 }, () => b()));
    expect(xs.every((x) => x >= 0 && x < 1)).toBe(true);
  });
  it("triangular stays in range and hits the ends", () => {
    expect(triangular(0, 10, 20, 40)).toBe(10);
    expect(triangular(1, 10, 20, 40)).toBe(40);
    const r = mulberry32(1);
    for (let i = 0; i < 500; i++) {
      const x = triangular(r(), 10, 20, 40);
      expect(x).toBeGreaterThanOrEqual(10);
      expect(x).toBeLessThanOrEqual(40);
    }
  });
  it("quantile interpolates", () => expect(quantile([0, 10], 0.5)).toBe(5));
});

describe("monteCarloBudget", () => {
  it("is reproducible for a seed, ordered P10 ≤ P50 ≤ P90, bins add up", () => {
    const a = monteCarloBudget(plan, pb, 2000, 7);
    const b = monteCarloBudget(plan, pb, 2000, 7);
    expect(a).toEqual(b);
    expect(a.p10).toBeLessThanOrEqual(a.p50);
    expect(a.p50).toBeLessThanOrEqual(a.p90);
    expect(a.bins.reduce((s, x) => s + x.count, 0)).toBe(2000);
    expect(a.pOverBudget).toBeLessThanOrEqual(a.pOverSpend);
    expect(a.noShow.assumption).toBe(true);
  });
});

describe("sensitivity", () => {
  it("is sorted by swing, each low ≤ base ≤ high", () => {
    const s = sensitivity(plan, pb);
    expect(s.rows.length).toBeGreaterThan(0);
    for (let i = 1; i < s.rows.length; i++) expect(s.rows[i - 1].swing).toBeGreaterThanOrEqual(s.rows[i].swing);
    for (const r of s.rows) {
      expect(r.low).toBeLessThanOrEqual(s.base);
      expect(r.high).toBeGreaterThanOrEqual(s.base);
    }
  });
});

describe("planStats", () => {
  it("computes concentration, utilisation, workload and risks on the fixture plan", () => {
    const s = planStats(plan, pb, "2026-12-09");
    const shareSum = s.concentration.shares.reduce((x, y) => x + y.share, 0);
    expect(shareSum).toBeCloseTo(1, 6);
    expect(s.concentration.hhi).toBeGreaterThan(0);
    expect(s.concentration.hhi).toBeLessThanOrEqual(1);
    expect(s.schedule.utilisation).toBeGreaterThan(0);
    expect(s.schedule.utilisation).toBeLessThanOrEqual(1);
    expect(s.workload.matrix.flat().reduce((a, b) => a + b, 0)).toBe(plan.checklist.length);
    expect(s.risks.rows.every((r) => r.score === r.severity * r.likelihood)).toBe(true);
    expect(s.perGuest.percentile).toBeGreaterThanOrEqual(0);
    expect(s.perGuest.percentile).toBeLessThanOrEqual(100);
  });
});

describe("runStats", () => {
  it("counts objections, fix rate, health trajectory and agent time from the fixture run", () => {
    const r = runStats(plan, run.events);
    expect(r.health.length).toBe(plan.reviews.length);
    expect(r.bySource.rule + r.bySource.llm).toBe(r.total);
    expect(r.fixRate).toBeGreaterThanOrEqual(0);
    expect(r.fixRate).toBeLessThanOrEqual(1);
    expect(r.byRound.reduce((s, x) => s + x.count, 0)).toBe(r.total);
  });
});

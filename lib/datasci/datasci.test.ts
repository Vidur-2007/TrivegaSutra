import { describe, expect, it } from "vitest";
import { makeFixtureRun } from "@/lib/contracts";
import { getPlaybook } from "@/lib/knowledge";
import * as D from "./index";

const plan = makeFixtureRun(new Date("2026-12-09T00:00:00+05:30")).plan;
const pb = getPlaybook(plan.input.eventType);
const att = D.attendance(800, [0.08, 0.1, 0.12], "college_fest");

describe("datasci", () => {
  it("attendance range brackets the expectation", () => {
    expect(att.expected).toBe(720);
    expect(att.low).toBeLessThan(att.expected);
    expect(att.high).toBeGreaterThan(att.expected);
  });

  it("Erlang C: more counters, shorter wait; saturated queue reports null", () => {
    const a = D.queue(4, 0.5, 3, 2), b = D.queue(4, 0.5, 4, 2);
    expect(b.waitMin!).toBeLessThan(a.waitMin!);
    expect(D.queue(10, 1, 5, 2).waitMin).toBeNull();
    expect(a.serversNeeded).toBeGreaterThanOrEqual(2);
  });

  it("velocity finds days to capacity and a spike", () => {
    const v = D.velocity([10, 12, 11, 60, 12, 10, 11], 300);
    expect(v.total).toBe(126);
    expect(v.daysToCap).toBeGreaterThan(0);
    expect(v.changes.some((c) => c.day === 4 && c.kind === "spike")).toBe(true);
  });

  it("Markov movement conserves people", () => {
    const m = D.movement(500, 0, 3);
    m.forEach((row) => expect(Math.abs(row.reduce((a, b) => a + b, 0) - 500)).toBeLessThanOrEqual(2));
  });

  it("break-even and revenue are consistent", () => {
    const r: D.Revenue = { ticket: 200, sponsors: [{ amount: 50000, p: 1 }], stalls: 0, stallFee: 0, perHeadFnB: 0, discountPct: 0 };
    expect(D.breakEven(150000, r, 500, 20, 0).ticketsNeeded).toBe(500);
    expect(D.revenue({ low: 400, expected: 500, high: 600 }, r).expected).toBe(150000);
  });

  it("anomalies flag duplicates and outliers", () => {
    const out = D.anomalies(plan, pb, [{ category: "Sound", amount: 9000 }, { category: "Sound", amount: 9000 }, { category: "Decor", amount: 8000 }, { category: "Print", amount: 7000 }, { category: "Stage", amount: 400000 }]);
    expect(out.some((o) => /duplicate/.test(o.why))).toBe(true);
    expect(out.some((o) => /outlier/.test(o.why))).toBe(true);
  });

  it("plan-based models run on the sample plan", () => {
    expect(D.densityGrid(plan, plan.input.guests, {}).zones.length).toBeGreaterThan(0);
    expect(D.riskProbability(plan).pAny).toBeGreaterThan(0);
    const pr = D.pertRisk(plan, "2026-12-09");
    expect(pr.pLate).toBeGreaterThanOrEqual(0);
    expect(pr.pLate).toBeLessThanOrEqual(1);
    const br = D.budgetRisk(plan, pb, { cateringPct: [5, 12], overtimeP: 0.3, overtimeCost: 10000, transportP: 0.2, transportCost: 5000 }, 500);
    expect(br.p90).toBeGreaterThanOrEqual(br.p10);
    expect(D.dropOff(plan).length).toBeGreaterThan(0);
    const t = plan.checklist.find((x) => plan.checklist.some((y) => y.dependsOn.includes(x.id)));
    if (t) expect(D.propagate(plan, t.id, 3).rows.length).toBeGreaterThan(0);
  });

  it("k-means separates two obvious groups", () => {
    const k = D.kmeans([[5, 0, 0, 0, 0], [6, 0, 0, 0, 1], [0, 0, 0, 5, 0], [0, 0, 1, 6, 0]], 2);
    expect(k.labels[0]).toBe(k.labels[1]);
    expect(k.labels[0]).not.toBe(k.labels[2]);
  });

  it("text models find topics, dips and recurring incidents", () => {
    expect(D.topics("food was cold\nfood ran out\nsound loud").some((t) => t.topic === "food")).toBe(true);
    expect(D.sentimentTrend("10:05 great start\n13:10 long queue, cold food\n13:20 bad delay").dips).toContain("13:00");
    expect(D.incidents("10:00 Sound: mic failed\n10:30 Sound: feedback\n15:00 Food: late").find((i) => i.cat === "sound")!.recurring).toBe(true);
  });
});

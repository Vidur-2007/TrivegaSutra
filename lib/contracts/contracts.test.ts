import { describe, expect, it } from "vitest";
import {
  EventInputSchema,
  PlanSchema,
  StreamEventSchema,
  fixtureEvents,
  fixtureInput,
  fixturePlan,
  makeFixtureRun,
  makeSampleInputs,
  type Objection,
} from "./index";

/** Spec 02 §2.6, restated here so the fixture can never drift from the formula. */
const expectedHealth = (objections: Objection[]) =>
  Math.max(
    0,
    100 -
      objections
        .filter((o) => o.status === "open")
        .reduce((s, o) => s + (o.severity === "blocker" ? 25 : o.severity === "major" ? 10 : 3), 0),
  );

describe("contracts: fixtures", () => {
  it("every fixture event parses with StreamEventSchema", () => {
    for (const e of fixtureEvents) {
      const r = StreamEventSchema.safeParse(e);
      if (!r.success) throw new Error(`event seq ${e.seq} (${e.type}) failed: ${r.error.message}`);
    }
  });

  it("is a complete run: ordered seq, run.started first, run.completed last", () => {
    expect(fixtureEvents[0].type).toBe("run.started");
    expect(fixtureEvents.at(-1)?.type).toBe("run.completed");
    fixtureEvents.forEach((e, i) => {
      expect(e.seq).toBe(i);
      if (i > 0) expect(e.ts).toBeGreaterThanOrEqual(fixtureEvents[i - 1].ts);
    });
  });

  it("the input, the sample inputs and the plan parse with their schemas", () => {
    expect(EventInputSchema.parse(fixtureInput)).toEqual(fixtureInput);
    for (const s of Object.values(makeSampleInputs())) EventInputSchema.parse(s);
    PlanSchema.parse(fixturePlan);
  });

  it("dates the event 21 days from today", () => {
    const run = makeFixtureRun(new Date(2026, 11, 9));
    expect(run.input.date).toBe("2026-12-30");
  });

  it("has 3 objections in round 1, all fixed in round 2, approved", () => {
    const raised = fixtureEvents.filter((e) => e.type === "objection.raised");
    const round1 = raised.filter((e) => e.data.objection.round === 1);
    expect(round1).toHaveLength(3);
    const fixed = new Set(fixtureEvents.flatMap((e) => (e.type === "fix.applied" ? [e.data.objectionId] : [])));
    for (const o of round1) expect(fixed.has(o.data.objection.id)).toBe(true);
    expect(fixturePlan.status).toBe("approved");
  });

  it("health scores follow the spec 02 §2.6 formula", () => {
    const reviews = fixtureEvents.flatMap((e) => (e.type === "review.completed" ? [e.data.review] : []));
    expect(reviews.map((r) => r.healthScore)).toEqual(reviews.map((r) => expectedHealth(r.objections)));
  });

  it("every budget draft adds up: lines + contingency = total", () => {
    for (const e of fixtureEvents) {
      if (e.type !== "draft.section" || e.data.section !== "budget") continue;
      const b = e.data.value;
      expect(b.lines.reduce((s, l) => s + l.amount, 0) + b.contingency).toBe(b.total);
    }
    expect(fixturePlan.budget.total).toBeLessThanOrEqual(fixtureInput.budget);
  });

  it("the final schedule has no overlap within a space", () => {
    const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
    const bySpace = new Map<string, { s: number; e: number }[]>();
    for (const it of fixturePlan.schedule) {
      const list = bySpace.get(it.space) ?? [];
      list.push({ s: toMin(it.start), e: toMin(it.end) });
      bySpace.set(it.space, list);
    }
    for (const list of bySpace.values()) {
      list.sort((a, b) => a.s - b.s);
      for (let i = 1; i < list.length; i++) expect(list[i].s).toBeGreaterThanOrEqual(list[i - 1].e);
    }
  });
});

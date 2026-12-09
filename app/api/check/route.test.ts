import { beforeEach, describe, expect, it } from "vitest";
import { fixturePlan } from "@/lib/contracts";
import { resetRateLimits } from "../_lib/rate-limit";
import { POST } from "./route";

const post = (body: unknown) =>
  POST(new Request("http://localhost/api/check", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": "10.9.9.9" }, body: JSON.stringify(body) }));

describe("POST /api/check", () => {
  beforeEach(() => resetRateLimits());

  it("returns checks, objections and a health score for the fixture plan", async () => {
    const res = await post({ plan: fixturePlan, input: fixturePlan.input });
    expect(res.status).toBe(200);
    const j = await res.json();
    expect(j.checks.length).toBe(24);
    expect(Array.isArray(j.objections)).toBe(true);
    expect(j.healthScore).toBeGreaterThanOrEqual(0);
    expect(j.healthScore).toBeLessThanOrEqual(100);
  });

  it("finds a budget overspend after a manual edit", async () => {
    const plan = structuredClone(fixturePlan);
    plan.budget.lines[0].amount += 50_000;
    const j = await (await post({ plan, input: plan.input })).json();
    expect(j.objections.some((o: { checkId?: string; id: string }) => /budget\.(sum|over)/.test(o.checkId ?? o.id))).toBe(true);
  });

  it("rejects an invalid body with the error envelope", async () => {
    const res = await post({ plan: {} });
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBeTruthy();
  });
});

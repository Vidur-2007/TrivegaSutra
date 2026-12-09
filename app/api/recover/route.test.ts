import { beforeEach, describe, expect, it } from "vitest";
import { fixturePlan } from "@/lib/contracts";
import { resetRateLimits } from "../_lib/rate-limit";
import { POST } from "./route";

const post = (body: unknown) =>
  POST(new Request("http://localhost/api/recover", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": "10.9.9.8" }, body: JSON.stringify(body) }));

describe("POST /api/recover", () => {
  beforeEach(() => resetRateLimits());

  it("returns the impact and validated options for a catering delay", async () => {
    const res = await post({ plan: fixturePlan, incident: { itemId: "s4", kind: "delay", minutes: 45, now: "12:30" } });
    expect(res.status).toBe(200);
    const j = await res.json();
    expect(j.impact.target.id).toBe("s4");
    expect(j.options.length).toBeGreaterThanOrEqual(2);
    expect(j.options.every((o: { verdict: string }) => ["approved", "caveats", "rejected"].includes(o.verdict))).toBe(true);
  });

  it("rejects an unknown item and a delay without minutes", async () => {
    expect((await post({ plan: fixturePlan, incident: { itemId: "nope", kind: "cancel", now: "12:00" } })).status).toBe(422);
    expect((await post({ plan: fixturePlan, incident: { itemId: "s4", kind: "delay", now: "12:00" } })).status).toBe(400);
  });
});

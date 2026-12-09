// @vitest-environment node
/**
 * Replay mode end to end through the real agents module (no mocks): no keys, ENGINE_MODE=replay.
 * The recorded run streams with real delays, so this test takes ~20 s.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { StreamEventSchema, makeCollegeFestInput } from "@/lib/contracts";
import { resetRateLimits } from "./rate-limit";

beforeAll(() => {
  vi.stubEnv("ENGINE_MODE", "replay");
  vi.stubEnv("GEMINI_API_KEY", "");
  vi.stubEnv("GROQ_API_KEY", "");
  resetRateLimits();
});
afterAll(() => vi.unstubAllEnvs());

const post = (path: string, body: unknown) =>
  new Request(`http://localhost${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.5" },
    body: JSON.stringify(body),
  });

describe("replay mode without keys", () => {
  it("health reports replay and both providers missing", async () => {
    const { GET } = await import("../health/route");
    expect(await GET().json()).toMatchObject({ ok: true, mode: "replay", providers: { gemini: "missing", groq: "missing" } });
  });

  it("/api/plan streams the recorded run tagged mode: replay, ending in run.completed", async () => {
    const { POST } = await import("../plan/route");
    const res = await POST(post("/api/plan", makeCollegeFestInput()));
    expect(res.status).toBe(200);
    const events = (await res.text()).trim().split("\n").map((l) => JSON.parse(l));
    for (const e of events) expect(StreamEventSchema.safeParse(e).success).toBe(true);
    expect(events[0]).toMatchObject({ type: "run.started", data: { mode: "replay" } });
    const last = events.at(-1);
    expect(last.type).toBe("run.completed");
    expect(last.data.plan.schedule.length).toBeGreaterThan(0);

    // the finished plan can be translated without a model call
    const { POST: translate } = await import("../translate/route");
    const t = await (await translate(post("/api/translate", { plan: last.data.plan, language: "te" }))).json();
    expect(["replay", "cached"]).toContain(t.mode);
  }, 60_000);
});

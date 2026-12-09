// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StreamEventSchema, makeCollegeFestInput, makeFixtureRun, type EmittedEvent, type RunContext } from "@/lib/contracts";
import { resetRateLimits, takeToken } from "../_lib/rate-limit";

const fastReplay = async (ctx: RunContext) => {
  const { events, plan } = makeFixtureRun();
  for (const e of events) {
    if (e.type === "run.completed" || e.type === "run.failed") continue;
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { seq, ts, ...rest } = e;
    ctx.emit(rest as EmittedEvent);
  }
  return plan;
};

vi.mock("@/lib/agents", () => ({
  runPlan: vi.fn((_input: unknown, ctx: RunContext) => fastReplay(ctx)),
  replayRun: vi.fn((ctx: RunContext) => fastReplay(ctx)),
}));

const { POST } = await import("./route");
const agents = await import("@/lib/agents");

function post(body: unknown, ip = "10.0.0.1") {
  return new Request("http://localhost/api/plan", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": `${ip}, 10.9.9.9` },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

async function readLines(res: Response) {
  const text = await res.text();
  return text.split("\n").filter(Boolean).map((l) => JSON.parse(l));
}

beforeEach(() => resetRateLimits());
afterEach(() => vi.unstubAllEnvs());

describe("POST /api/plan", () => {
  it("rejects invalid JSON and invalid input with 400 and a structured error", async () => {
    const bad = await POST(post("{nope"));
    expect(bad.status).toBe(400);
    expect((await bad.json()).error.code).toBe("invalid_json");

    const res = await POST(post({ ...makeCollegeFestInput(), guests: 0, date: "tomorrow" }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error.code).toBe("invalid_input");
    const paths = body.error.details.map((d: { path: string }) => d.path);
    expect(paths).toEqual(expect.arrayContaining(["guests", "date"]));
  });

  it("enforces input caps (guests ≤ 20 000, preferences ≤ 500 chars)", async () => {
    const res = await POST(post({ ...makeCollegeFestInput(), guests: 20_001, preferences: "x".repeat(501) }));
    expect(res.status).toBe(400);
  });

  it("streams valid NDJSON with increasing seq, ending in run.completed", async () => {
    vi.stubEnv("ENGINE_MODE", "");
    vi.stubEnv("GEMINI_API_KEY", "test-key-not-real");
    const res = await POST(post(makeCollegeFestInput()));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("application/x-ndjson");
    expect(res.headers.get("cache-control")).toBe("no-cache, no-transform");
    const events = await readLines(res);
    expect(events.length).toBeGreaterThan(5);
    for (const e of events) expect(StreamEventSchema.safeParse(e).success).toBe(true);
    events.forEach((e, i) => expect(e.seq).toBe(i));
    expect(events.at(-1).type).toBe("run.completed");
    expect(events.at(-1).data.metrics).toBeDefined();
    expect(agents.runPlan).toHaveBeenCalled();
  });

  it("uses the recorded replay when no keys are configured", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("GROQ_API_KEY", "");
    vi.mocked(agents.replayRun).mockClear();
    const res = await POST(post(makeCollegeFestInput(), "10.0.0.2"));
    const events = await readLines(res);
    expect(agents.replayRun).toHaveBeenCalledOnce();
    expect(events.at(-1).type).toBe("run.completed");
  });

  it("emits a safe run.failed when the agents throw", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key-not-real");
    vi.mocked(agents.runPlan).mockRejectedValueOnce(new Error("provider said: key AIzaSECRET is invalid"));
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const events = await readLines(await POST(post(makeCollegeFestInput(), "10.0.0.3")));
    spy.mockRestore();
    const last = events.at(-1);
    expect(last.type).toBe("run.failed");
    expect(JSON.stringify(last)).not.toContain("AIza");
    expect(last.data.recoverable).toBe(true);
  });

  it("returns 429 with Retry-After after 6 requests a minute from one IP", async () => {
    for (let i = 0; i < 6; i++) {
      const r = await POST(post({ guests: 0 }, "10.0.0.9"));
      expect(r.status).toBe(400);
    }
    const res = await POST(post({ guests: 0 }, "10.0.0.9"));
    expect(res.status).toBe(429);
    expect(Number(res.headers.get("retry-after"))).toBeGreaterThan(0);
    // a different IP still gets through
    expect((await POST(post({ guests: 0 }, "10.0.0.10"))).status).toBe(400);
  });
});

describe("token bucket", () => {
  it("refills over time", () => {
    const t0 = 1_000_000;
    for (let i = 0; i < 6; i++) expect(takeToken("k", t0).ok).toBe(true);
    expect(takeToken("k", t0).ok).toBe(false);
    expect(takeToken("k", t0 + 10_000).ok).toBe(true);
  });
});

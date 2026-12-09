import { describe, expect, it } from "vitest";
import { makeFixtureRun } from "@/lib/contracts";
import { formatINR, groupDigits, formatDate, daysBetween } from "./format";
import { LineBuffer, parseEventLine, readNdjson } from "./ndjson";
import { initialRunState, reduceRun, sortedObjections } from "./runStore";

describe("NDJSON line parser", () => {
  it("joins lines split across chunks and keeps the partial tail", () => {
    const b = new LineBuffer();
    expect(b.push('{"a":1}\n{"b"')).toEqual(['{"a":1}']);
    expect(b.push(':2}\n\n{"c":3')).toEqual(['{"b":2}']);
    expect(b.flush()).toEqual(['{"c":3']);
    expect(b.flush()).toEqual([]);
  });

  it("handles CRLF and blank lines", () => {
    const b = new LineBuffer();
    expect(b.push("x\r\n\r\ny\r\n")).toEqual(["x", "y"]);
  });

  it("validates lines against the StreamEvent schema", () => {
    const { events } = makeFixtureRun();
    expect(parseEventLine(JSON.stringify(events[0])).ok).toBe(true);
    expect(parseEventLine("{not json").ok).toBe(false);
    expect(parseEventLine(JSON.stringify({ seq: 1, ts: 1, type: "nope", data: {} })).ok).toBe(false);
  });

  it("reads a byte stream split at arbitrary points, including mid-character", async () => {
    const { events } = makeFixtureRun();
    const text = events.map((e) => JSON.stringify(e)).join("\n"); // no trailing newline
    const bytes = new TextEncoder().encode(text);
    const body = new ReadableStream<Uint8Array>({
      start(c) {
        for (let i = 0; i < bytes.length; i += 97) c.enqueue(bytes.slice(i, i + 97));
        c.close();
      },
    });
    const got: string[] = [];
    await readNdjson(body, (e) => got.push(e.type));
    expect(got).toEqual(events.map((e) => e.type));
  });
});

describe("run store reducer", () => {
  const { events, plan } = makeFixtureRun();
  const final = events.reduce(reduceRun, initialRunState);

  it("ends completed with the plan, metrics and all agents done", () => {
    expect(final.status).toBe("completed");
    expect(final.plan?.id).toBe(plan.id);
    expect(final.metrics?.rounds).toBe(2);
    expect(Object.values(final.agents)).toEqual(["done", "done", "done"]);
    expect(final.narration?.key).toBe("live.approved");
  });

  it("turns round-1 objections green when fix.applied arrives", () => {
    const r1 = final.objections.filter((o) => o.round === 1);
    expect(r1).toHaveLength(3);
    for (const o of r1) {
      expect(o.status).toBe("fixed");
      expect(o.fixedRound).toBe(2);
      expect(o.fixes.length).toBeGreaterThan(0);
    }
  });

  it("tracks health per version and the round counter", () => {
    expect(final.health.map((h) => h.score)).toEqual([40, 97]);
    expect(final.round).toBe(2);
    expect(final.steps).toHaveLength(4);
  });

  it("narrates the send-back after round 1", () => {
    const i = events.findIndex((e) => e.type === "review.completed");
    const mid = events.slice(0, i + 1).reduce(reduceRun, initialRunState);
    expect(mid.sendingBack).toBe(true);
    expect(mid.narration).toMatchObject({ key: "live.objections", params: { n: 3 } });
  });

  it("ignores duplicate and out-of-order events", () => {
    const once = events.slice(0, 10).reduce(reduceRun, initialRunState);
    const again = reduceRun(once, events[5]);
    expect(again).toBe(once);
  });

  it("sorts open objections first, then by severity", () => {
    const mid = events.slice(0, events.findIndex((e) => e.type === "review.completed") + 1).reduce(reduceRun, initialRunState);
    expect(sortedObjections(mid.objections).map((o) => o.severity)).toEqual(["blocker", "blocker", "major"]);
  });

  it("records run.failed", () => {
    const s = reduceRun(initialRunState, { seq: 0, ts: 0, type: "run.failed", agent: "system", data: { code: "x", message: "boom", recoverable: true } });
    expect(s.status).toBe("failed");
    expect(s.error?.message).toBe("boom");
  });
});

describe("formatting", () => {
  it("formats rupees with lakh grouping", () => {
    expect(formatINR(200000)).toBe("₹2,00,000");
    expect(formatINR(10_00_00_000)).toBe("₹10,00,00,000");
    expect(groupDigits("200000abc")).toBe("2,00,000");
    expect(groupDigits("")).toBe("");
  });

  it("formats dates per language and counts days", () => {
    expect(formatDate("2026-12-30", "en")).toMatch(/30/);
    expect(formatDate("2026-12-30", "hi")).toMatch(/30|३०/);
    expect(daysBetween("2026-12-09", "2026-12-30")).toBe(21);
  });
});

describe("startReplanRun", () => {
  it("restores the previous plan when the replan stream ends in run.failed", async () => {
    const { vi } = await import("vitest");
    const { makeFixtureRun } = await import("@/lib/contracts");
    const { useRunStore, initialRunState } = await import("./runStore");
    const { startReplanRun } = await import("./run");
    const { plan } = makeFixtureRun();
    useRunStore.setState({ ...initialRunState, status: "completed", plan });
    const lines = [
      { seq: 0, ts: 1, agent: "system", type: "run.started", data: { runId: "r", mode: "replan" } },
      { seq: 1, ts: 2, agent: "system", type: "run.failed", data: { code: "llm_failed", message: "Models busy.", recoverable: true } },
    ].map((e) => JSON.stringify(e) + "\n").join("");
    vi.stubGlobal("fetch", vi.fn(async () => new Response(lines, { status: 200, headers: { "content-type": "application/x-ndjson" } })));
    const r = await startReplanRun(plan, { kind: "guests", value: 650 });
    expect(r).toEqual({ outcome: "error", code: "llm_failed", message: "Models busy." });
    expect(useRunStore.getState().plan).toBe(plan);
    expect(useRunStore.getState().status).toBe("completed");
    vi.unstubAllGlobals();
  });
});

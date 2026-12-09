import { HumanMessage, SystemMessage, type BaseMessage } from "@langchain/core/messages";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { setModelFactory, type ChatModelLike, type StructuredResult } from "./clients";
import type { ModelRef } from "./env";
import { RunMetricsCollector } from "./metrics";
import { clearStructuredCache, LlmError, structured } from "./structured";

const Schema = z.object({ title: z.string(), count: z.number() });

type Reply = StructuredResult | Error;

/** A mocked model per provider that plays back a list of replies and records the messages it saw. */
function mockProviders(replies: Record<"gemini" | "groq", Reply[]>) {
  const seen: Record<"gemini" | "groq", BaseMessage[][]> = { gemini: [], groq: [] };
  setModelFactory((ref: ModelRef): ChatModelLike => ({
    withStructuredOutput: () => ({
      invoke: async (messages) => {
        seen[ref.provider].push(messages);
        const next = replies[ref.provider].shift();
        if (!next) throw new Error("no more mocked replies");
        if (next instanceof Error) throw next;
        return next;
      },
    }),
  }));
  return seen;
}

const ok = (v: unknown): StructuredResult => ({ raw: { content: JSON.stringify(v) }, parsed: v });
const bad = (text: string): StructuredResult => ({ raw: { content: text }, parsed: null });
const msgs = [new SystemMessage("You are a test."), new HumanMessage("Give me a title and count.")];

const ENV = {
  GEMINI_API_KEY: "test-gemini",
  GROQ_API_KEY: "test-groq",
  MODEL_GEMINI_SMART: "gemini-smart-test",
  MODEL_GEMINI_FAST: "gemini-fast-test",
  MODEL_GROQ_WORKER: "groq-worker-test",
  MODEL_GROQ_FAST: "groq-fast-test",
};
const saved: Record<string, string | undefined> = {};

beforeEach(() => {
  for (const [k, v] of Object.entries(ENV)) {
    saved[k] = process.env[k];
    process.env[k] = v;
  }
  clearStructuredCache();
});

afterEach(() => {
  setModelFactory();
  for (const k of Object.keys(ENV)) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});

describe("structured()", () => {
  it("returns a valid first answer from the primary model", async () => {
    mockProviders({ groq: [ok({ title: "A", count: 1 })], gemini: [] });
    const metrics = new RunMetricsCollector();
    const out = await structured("workhorse", Schema, msgs, { name: "T", metrics });
    expect(out).toMatchObject({ data: { title: "A", count: 1 }, provider: "groq", fallback: false, model: "groq-worker-test" });
    expect(metrics.llmCalls).toBe(1);
    expect(metrics.fallbacks).toBe(0);
  });

  it("repairs once on the same model, sending the zod issues back", async () => {
    const seen = mockProviders({ groq: [bad('{"title": 5}'), ok({ title: "Fixed", count: 2 })], gemini: [] });
    const metrics = new RunMetricsCollector();
    const out = await structured("workhorse", Schema, msgs, { name: "T", metrics });
    expect(out.data).toEqual({ title: "Fixed", count: 2 });
    expect(out.fallback).toBe(false);
    expect(metrics.llmCalls).toBe(2);
    const repairTurn = seen.groq[1].at(-1)!;
    expect(String(repairTurn.content)).toMatch(/did not match/);
    expect(String(repairTurn.content)).toMatch(/title/);
  });

  it("falls back to the other provider after the repair retry also fails", async () => {
    mockProviders({ groq: [bad("not json"), bad('{"title":"x"}')], gemini: [ok({ title: "From Gemini", count: 3 })] });
    const metrics = new RunMetricsCollector();
    const fallbacks: string[] = [];
    const out = await structured("workhorse", Schema, msgs, {
      name: "T",
      metrics,
      onFallback: (f) => fallbacks.push(`${f.from}->${f.to}:${f.reason}`),
    });
    expect(out).toMatchObject({ data: { title: "From Gemini", count: 3 }, provider: "gemini", fallback: true });
    expect(metrics.llmCalls).toBe(3);
    expect(metrics.fallbacks).toBe(1);
    expect(fallbacks).toEqual(["groq->gemini:failed"]);
  });

  it("applies semantic checks as part of the repair loop", async () => {
    mockProviders({ groq: [ok({ title: "A", count: -1 }), ok({ title: "A", count: 4 })], gemini: [] });
    const out = await structured("workhorse", Schema, msgs, {
      name: "T",
      check: (d) => (d.count < 0 ? ["count: must not be negative"] : []),
    });
    expect(out.data.count).toBe(4);
  });

  it("retries a 429 with backoff before succeeding", async () => {
    // LangChain names every 429 like this; without a per-day quota id it is a per-minute limit
    const rateLimited = Object.assign(new Error("You exceeded your current quota"), { status: 429, name: "RateLimitQuotaExhaustedError" });
    mockProviders({ groq: [rateLimited, ok({ title: "A", count: 1 })], gemini: [] });
    const metrics = new RunMetricsCollector();
    const out = await structured("workhorse", Schema, msgs, { name: "T", metrics });
    expect(out.provider).toBe("groq");
    expect(metrics.fallbacks).toBe(0);
  });

  it("survives a used-up daily quota: no backoff, a third model answers, and the exhausted model is tried last afterwards", async () => {
    const quota = Object.assign(new Error("[429 Too Many Requests] You exceeded your current quota (GenerateRequestsPerDayPerProjectPerModel-FreeTier)"), { status: 429, name: "RateLimitQuotaExhaustedError" });
    const tooLarge = Object.assign(new Error("Request too large: rate_limit_exceeded"), { status: 413 });
    const seen = mockProviders({ gemini: [quota, ok({ title: "Fast", count: 2 })], groq: [tooLarge, ok({ title: "Groq", count: 5 })] });
    const metrics = new RunMetricsCollector();
    const fallbacks: string[] = [];
    const t0 = Date.now();
    const first = await structured("mastermind", Schema, msgs, { name: "T", metrics, onFallback: (f) => fallbacks.push(`${f.from}->${f.to}`) });
    expect(Date.now() - t0).toBeLessThan(400); // no 500 + 2000 ms backoff on a daily quota
    expect(first).toMatchObject({ data: { title: "Fast" }, provider: "gemini", model: "gemini-fast-test", fallback: true });
    expect(metrics.fallbacks).toBe(2);
    expect(fallbacks).toEqual(["gemini->groq", "groq->gemini"]);

    const second = await structured("mastermind", Schema, msgs, { name: "T2" });
    expect(second.provider).toBe("groq");
    expect(seen.gemini).toHaveLength(2); // the exhausted smart model was not called again
  });

  it("goes straight to the fallback when the primary key is missing, and counts it (E8)", async () => {
    process.env.GROQ_API_KEY = "";
    mockProviders({ groq: [], gemini: [ok({ title: "G", count: 1 })] });
    const metrics = new RunMetricsCollector();
    const out = await structured("workhorse", Schema, msgs, { name: "T", metrics });
    expect(out.provider).toBe("gemini");
    expect(metrics.fallbacks).toBe(1);
  });

  it("throws a safe LlmError when every provider fails, without provider text", async () => {
    const leaky = Object.assign(new Error("upstream said: secret-ish details"), { status: 400 });
    mockProviders({ groq: [leaky], gemini: [leaky] });
    const err = await structured("workhorse", Schema, msgs, { name: "T" }).catch((e) => e);
    expect(err).toBeInstanceOf(LlmError);
    expect(err.code).toBe("llm_failed");
    expect(err.safeMessage).not.toMatch(/secret/);
  });

  it("throws llm_unavailable when no provider is configured", async () => {
    process.env.GROQ_API_KEY = "";
    process.env.GEMINI_API_KEY = "";
    const err = await structured("workhorse", Schema, msgs, { name: "T" }).catch((e) => e);
    expect(err).toBeInstanceOf(LlmError);
    expect(err.code).toBe("llm_unavailable");
  });

  it("serves repeated cached calls from the cache", async () => {
    mockProviders({ gemini: [ok({ title: "A", count: 1 })], groq: [] });
    const metrics = new RunMetricsCollector();
    await structured("parser", Schema, msgs, { name: "P", metrics, cache: true });
    const again = await structured("parser", Schema, msgs, { name: "P", metrics, cache: true });
    expect(again.data.title).toBe("A");
    expect(metrics.cacheHits).toBe(1);
    expect(metrics.llmCalls).toBe(1);
  });
});

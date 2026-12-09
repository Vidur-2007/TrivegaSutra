/**
 * STUB — owned by session C. Replace with the LangGraph agents (spec 03).
 * Replays lib/contracts/fixtures.ts through ctx.emit with 150–500 ms delays and returns
 * the fixture plan. Keep these exported names and signatures.
 *
 * Event ownership: agents emit `run.started` … up to the end of the run; the route handler
 * emits `run.completed` (from the returned plan and plan.metrics) or `run.failed`.
 */
import "server-only";
import {
  makeFixtureRun,
  type EmittedEvent,
  type ParseRequestFn,
  type Plan,
  type ReplayRun,
  type RunContext,
  type RunPlan,
  type RunReplan,
  type TranslatePlan,
} from "@/lib/contracts";

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason ?? new Error("aborted"));
    const t = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(t);
      reject(signal.reason ?? new Error("aborted"));
    };
    signal.addEventListener("abort", onAbort, { once: true });
  });

async function replayFixture(ctx: RunContext, mode: "plan" | "replan" | "replay"): Promise<Plan> {
  const { events, plan } = makeFixtureRun();
  for (const e of events) {
    if (e.type === "run.completed" || e.type === "run.failed") continue; // route-owned
    await sleep(150 + Math.floor(Math.random() * 351), ctx.signal);
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { seq, ts, ...rest } = e;
    const out = rest as EmittedEvent;
    ctx.emit(out.type === "run.started" ? { ...out, data: { ...out.data, mode } } : out);
  }
  return plan;
}

export const runPlan: RunPlan = (_input, ctx) => replayFixture(ctx, "plan");

export const runReplan: RunReplan = (_req, ctx) => replayFixture(ctx, "replan");

export const replayRun: ReplayRun = (ctx) => replayFixture(ctx, "replay");

/** Naive regex parser: guests, budget, and a few event-type keywords. */
export const parseRequest: ParseRequestFn = async (text) => {
  const input: Awaited<ReturnType<ParseRequestFn>>["input"] = {};
  const guests = text.match(/(\d[\d,]*)\s*(guests|people|students|log|మంది|लोग)/i);
  if (guests) input.guests = Number(guests[1].replace(/,/g, ""));
  const budget = text.match(/(?:₹|rs\.?|inr)\s*(\d[\d,]*)/i);
  if (budget) input.budget = Number(budget[1].replace(/,/g, ""));
  const types = ["college_fest", "workshop", "birthday", "conference", "wedding", "corporate"] as const;
  const kw: Record<(typeof types)[number], RegExp> = {
    college_fest: /fest/i,
    workshop: /workshop/i,
    birthday: /birthday/i,
    conference: /conference/i,
    wedding: /wedding/i,
    corporate: /corporate|offsite/i,
  };
  const t = types.find((k) => kw[k].test(text));
  if (t) input.eventType = t;
  const required = ["eventType", "date", "startTime", "endTime", "budget", "guests", "venueType"] as const;
  return { input, missing: required.filter((k) => input[k] === undefined) };
};

/** Stub: no translations; the UI falls back to English. */
export const translatePlan: TranslatePlan = async () => ({});

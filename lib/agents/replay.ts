/**
 * Replays a recorded real run through ctx.emit (spec 03 §6). Recordings live in
 * lib/agents/recordings (made by scripts/record.ts from live runs); gaps between events keep their
 * real rhythm, capped at 1.5 s. The Step-0 fixture is the last resort if a recording does not
 * validate. Used only when no provider works or for the demo replay; never mixed into a live run.
 */
import { makeFixtureRun, PlanSchema, type EmittedEvent, type Plan, type RunContext } from "@/lib/contracts";
import hero from "./recordings/hero.json";
import workshop from "./recordings/workshop.json";

export type Recording = { name: string; recordedAt: string; events: { t: number; event: EmittedEvent }[]; plan: unknown };
export const RECORDINGS: Record<"hero" | "workshop", Recording> = {
  hero: hero as unknown as Recording,
  workshop: workshop as unknown as Recording,
};
export const MAX_GAP_MS = 1500;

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

const withMode = (e: EmittedEvent, mode: "plan" | "replan" | "replay"): EmittedEvent =>
  e.type === "run.started" ? { ...e, data: { ...e.data, mode } } : e;

/** Streams a recording; `speed` > 1 shortens the gaps (tests). */
export async function replayRecording(
  ctx: RunContext,
  mode: "plan" | "replan" | "replay",
  rec: Recording = RECORDINGS.hero,
  speed = 1,
): Promise<Plan> {
  const plan = PlanSchema.safeParse(rec.plan);
  if (!plan.success || rec.events.length === 0) return replayFixture(ctx, mode);
  let prev = 0;
  for (const { t, event } of rec.events) {
    if (event.type === "run.completed" || event.type === "run.failed") continue; // route-owned
    await sleep(Math.min(MAX_GAP_MS, Math.max(0, t - prev)) / speed, ctx.signal);
    prev = t;
    ctx.emit(withMode(event, mode));
  }
  return plan.data;
}

/** The Step-0 fixture run (kept as the last resort). */
export async function replayFixture(ctx: RunContext, mode: "plan" | "replan" | "replay"): Promise<Plan> {
  const { events, plan } = makeFixtureRun();
  for (const e of events) {
    if (e.type === "run.completed" || e.type === "run.failed") continue; // route-owned
    await sleep(150 + Math.floor(Math.random() * 351), ctx.signal);
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { seq, ts, ...rest } = e;
    ctx.emit(withMode(rest as EmittedEvent, mode));
  }
  return plan;
}

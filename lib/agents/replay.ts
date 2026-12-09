/**
 * Replays a recorded real run through ctx.emit (spec 03 §6). Recordings live in
 * lib/agents/recordings (made by scripts/record.ts from live runs); gaps between events keep their
 * real rhythm, capped at 1.5 s. The Step-0 fixture is the last resort if a recording does not
 * validate. Used only when no provider works or for the demo replay; never mixed into a live run.
 */
import { z } from "zod";
import { makeFixtureRun, PlanSchema, StreamEventSchema, type EmittedEvent, type Plan, type RunContext, type StreamEvent } from "@/lib/contracts";
import hero from "./recordings/hero.json";
import workshop from "./recordings/workshop.json";
import { omit } from "./util";

export type Recording = { name: string; recordedAt: string; events: { t: number; event: EmittedEvent }[]; plan: unknown };

const RecordingFileSchema = z.object({
  name: z.string(),
  recordedAt: z.string(),
  events: z.array(z.object({ t: z.number(), event: z.unknown() })),
  plan: z.unknown(),
});

/** Drops the route-owned `seq` and `ts` from a validated event. */
function toEmitted(e: StreamEvent): EmittedEvent {
  // omit() on a union is not distributive in TypeScript; the event was validated just before
  return omit(e, "seq", "ts") as EmittedEvent;
}

/** Validates a recording file; events that do not parse as StreamEvents are dropped. */
export function parseRecording(raw: unknown): Recording {
  const file = RecordingFileSchema.safeParse(raw);
  if (!file.success) return { name: "invalid", recordedAt: "", events: [], plan: null };
  const events = file.data.events.flatMap(({ t, event }) => {
    const parsed = StreamEventSchema.safeParse(Object.assign({}, event, { seq: 0, ts: 0 }));
    return parsed.success ? [{ t, event: toEmitted(parsed.data) }] : [];
  });
  return { name: file.data.name, recordedAt: file.data.recordedAt, events, plan: file.data.plan };
}

export const RECORDINGS: Record<"hero" | "workshop", Recording> = {
  hero: parseRecording(hero),
  workshop: parseRecording(workshop),
};
export const MAX_GAP_MS = 1500;
/** Fixture replay pauses 150–500 ms between events, so the demo feels live without real gaps. */
const FIXTURE_MIN_GAP_MS = 150;
const FIXTURE_GAP_SPREAD_MS = 351;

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
    await sleep(FIXTURE_MIN_GAP_MS + Math.floor(Math.random() * FIXTURE_GAP_SPREAD_MS), ctx.signal);
    ctx.emit(withMode(toEmitted(e), mode));
  }
  return plan;
}

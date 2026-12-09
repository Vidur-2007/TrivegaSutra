/**
 * Replays a recorded run through ctx.emit (spec 03 §6). Until recordings exist this is the
 * Step-0 fixture run. Used only when no provider works; never mixed into a live run.
 */
import { makeFixtureRun, type EmittedEvent, type Plan, type RunContext } from "@/lib/contracts";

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

export async function replayFixture(ctx: RunContext, mode: "plan" | "replan" | "replay"): Promise<Plan> {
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

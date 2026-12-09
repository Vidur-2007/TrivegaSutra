import { makeFixtureRun, type StreamEvent } from "@/lib/contracts";

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason ?? new DOMException("Aborted", "AbortError"));
    const t = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(t);
      reject(signal?.reason ?? new DOMException("Aborted", "AbortError"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });

/**
 * Replays the recorded fixture run (lib/contracts/fixtures.ts) with 120–600 ms jitter
 * (spec 01 §7). Used when NEXT_PUBLIC_USE_MOCKS=true, or as a labelled fallback when the
 * API is not reachable. `speed` > 1 replays faster.
 */
export async function mockStream(onEvent: (e: StreamEvent) => void, signal?: AbortSignal, speed = 1) {
  const { events } = makeFixtureRun();
  for (const e of events) {
    await sleep((120 + Math.random() * 480) / speed, signal);
    onEvent(e);
  }
}

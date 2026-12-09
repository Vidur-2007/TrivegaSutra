import {
  StreamEventSchema,
  type EmittedEvent,
  type Plan,
  type RunContext,
  type RunMetrics,
  type StreamEvent,
} from "@/lib/contracts";

export const HEARTBEAT_MS = 10_000;

export const NDJSON_HEADERS = {
  "Content-Type": "application/x-ndjson; charset=utf-8",
  "Cache-Control": "no-cache, no-transform",
  "X-Accel-Buffering": "no",
} as const;

type StreamOptions = {
  /** the request's signal; aborting it cancels the run */
  signal: AbortSignal;
  run: (ctx: RunContext) => Promise<Plan>;
  /** label for server logs */
  label: string;
  heartbeatMs?: number;
};

/**
 * NDJSON stream of StreamEvents. Assigns seq/ts, validates in development, sends a `system`
 * heartbeat after silence, and emits the terminal run.completed / run.failed (route-owned events).
 */
export function streamRun({ signal, run, label, heartbeatMs = HEARTBEAT_MS }: StreamOptions): Response {
  const encoder = new TextEncoder();
  const abort = new AbortController();
  const onRequestAbort = () => abort.abort(signal.reason);
  if (signal.aborted) abort.abort(signal.reason);
  else signal.addEventListener("abort", onRequestAbort, { once: true });

  const started = Date.now();
  const validate = process.env.NODE_ENV !== "production";
  let seq = 0;
  let lastEmit = started;
  let closed = false;

  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const write = (e: EmittedEvent) => {
        if (closed) return;
        const event = { ...e, seq: seq++, ts: Date.now() } as StreamEvent;
        if (validate) {
          const r = StreamEventSchema.safeParse(event);
          if (!r.success) {
            console.warn(`[${label}] event #${event.seq} (${event.type}) does not match the contract:`, r.error.issues.slice(0, 5));
          }
        }
        try {
          controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
          lastEmit = Date.now();
        } catch {
          closed = true;
        }
      };

      const heartbeat = setInterval(() => {
        if (Date.now() - lastEmit >= heartbeatMs) {
          write({ type: "agent.message", agent: "system", data: { text: "Still working…" } });
        }
      }, Math.min(1_000, heartbeatMs));

      try {
        const plan = await run({ emit: write, signal: abort.signal });
        if (!abort.signal.aborted) {
          write({ type: "run.completed", agent: "system", data: { plan, metrics: plan.metrics ?? fallbackMetrics(started) } });
        }
      } catch (err) {
        if (abort.signal.aborted) {
          console.info(`[${label}] aborted by the client`);
        } else {
          console.error(`[${label}] run failed:`, err);
          write({ type: "run.failed", agent: "system", data: safeFailure(err) });
        }
      } finally {
        clearInterval(heartbeat);
        signal.removeEventListener("abort", onRequestAbort);
        closed = true;
        try {
          controller.close();
        } catch {
          // already closed by a cancelled reader
        }
      }
    },
    cancel(reason) {
      closed = true;
      abort.abort(reason);
    },
  });

  return new Response(body, { headers: NDJSON_HEADERS });
}

function fallbackMetrics(started: number): RunMetrics {
  return { totalMs: Date.now() - started, llmCalls: 0, toolCalls: 0, rounds: 0, modelsUsed: [], fallbacks: 0, cacheHits: 0 };
}

/**
 * Never forward a raw provider error: it can echo request details. Only a small set of
 * codes that agents may set on purpose (`err.code` + `err.safeMessage`) pass through.
 */
export function safeFailure(err: unknown): { code: string; message: string; recoverable: boolean } {
  const e = err as { code?: unknown; safeMessage?: unknown; recoverable?: unknown } | null;
  if (e && typeof e.code === "string" && typeof e.safeMessage === "string" && /^[a-z_.]{2,40}$/.test(e.code)) {
    return { code: e.code, message: e.safeMessage.slice(0, 300), recoverable: e.recoverable !== false };
  }
  return {
    code: "run_failed",
    message: "The planners hit a problem and stopped. Please try again in a moment.",
    recoverable: true,
  };
}

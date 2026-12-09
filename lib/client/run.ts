"use client";

import type { EventInputDraft } from "@/lib/contracts";
import { ApiError, ApiUnavailableError, mocksEnabled, streamPlan } from "./api";
import { mockStream } from "./mock";
import { useRunStore } from "./runStore";

let controller: AbortController | null = null;

const isAbort = (err: unknown) => err instanceof DOMException && err.name === "AbortError";

/**
 * Starts a plan run and feeds every event into the run store.
 * If the API is not reachable (endpoint missing, server down), replays the recorded demo run
 * and marks the run source as "fallback" so the UI labels it honestly.
 */
export async function startPlanRun(input: EventInputDraft, opts: { onFallback?: () => void } = {}) {
  controller?.abort();
  const ctrl = new AbortController();
  controller = ctrl;
  const store = useRunStore.getState();
  store.start(mocksEnabled() ? "mock" : "live");
  const apply = (e: Parameters<typeof store.apply>[0]) => useRunStore.getState().apply(e);

  try {
    await streamPlan(input, apply, ctrl.signal);
  } catch (err) {
    if (ctrl.signal.aborted || isAbort(err)) return;
    if (err instanceof ApiUnavailableError) {
      useRunStore.getState().start("fallback");
      opts.onFallback?.();
      try {
        await mockStream(apply, ctrl.signal);
      } catch (e2) {
        if (!ctrl.signal.aborted && !isAbort(e2)) useRunStore.getState().fail({ code: "client_error", message: String(e2), recoverable: true });
      }
      return;
    }
    const message = err instanceof ApiError ? err.message : "Network error";
    useRunStore.getState().fail({ code: err instanceof ApiError ? err.code : "network", message, recoverable: true });
    return;
  } finally {
    if (controller === ctrl) controller = null;
  }

  // The stream closed without a terminal event.
  if (useRunStore.getState().status === "running") {
    useRunStore.getState().fail({ code: "stream_ended", message: "The connection closed before the plan finished.", recoverable: true });
  }
}

export function cancelRun() {
  if (controller) {
    controller.abort();
    controller = null;
  }
  if (useRunStore.getState().status === "running") useRunStore.getState().cancel();
}

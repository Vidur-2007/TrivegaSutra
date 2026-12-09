"use client";

import type { EventInputDraft, Plan, ReplanChange } from "@/lib/contracts";
import { ApiError, ApiUnavailableError, mocksEnabled, streamPlan, streamReplan } from "./api";
import { mockStream } from "./mock";
import { useRunStore } from "./runStore";

let controller: AbortController | null = null;

const isAbort = (err: unknown) => err instanceof DOMException && err.name === "AbortError";

/**
 * Starts a plan run and feeds every event into the run store.
 * If the API is not reachable (endpoint missing, server down), replays the recorded demo run
 * and marks the run source as "fallback" so the UI labels it honestly.
 */
export async function startPlanRun(input: EventInputDraft, opts: { onFallback?: () => void; demo?: boolean } = {}) {
  controller?.abort();
  const ctrl = new AbortController();
  controller = ctrl;
  const store = useRunStore.getState();
  if (opts.demo) {
    // The guided tour replays the recorded sample run in the browser (labelled as a sample), so it never spends API quota.
    store.start("mock");
    try {
      await mockStream((e) => useRunStore.getState().apply(e), ctrl.signal, 2.5);
    } catch (e) {
      if (!ctrl.signal.aborted && !isAbort(e)) useRunStore.getState().fail({ code: "client_error", message: String(e), recoverable: true });
    } finally {
      if (controller === ctrl) controller = null;
    }
    return;
  }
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

export type ReplanOutcome = { outcome: "ok" | "unavailable" | "error" | "aborted"; code?: string; message?: string };

/**
 * Re-runs the agents on an existing plan with one change (what-if or an infeasible-plan option).
 * There is no honest offline fallback for a replan (the recorded run is a different event).
 * Anything short of a finished plan (unreachable, failed, cancelled, cut off) restores the
 * previous plan, so the user never loses the plan they had; the caller shows the message.
 */
export async function startReplanRun(plan: Plan, change: ReplanChange): Promise<ReplanOutcome> {
  controller?.abort();
  const ctrl = new AbortController();
  controller = ctrl;
  const before = useRunStore.getState();
  const snapshot = { ...before };
  const restore = () => useRunStore.setState(snapshot);
  before.start(mocksEnabled() ? "mock" : "live");
  const apply = (e: Parameters<typeof before.apply>[0]) => useRunStore.getState().apply(e);
  try {
    await streamReplan({ plan, change }, apply, ctrl.signal);
  } catch (err) {
    restore();
    if (ctrl.signal.aborted || isAbort(err)) return { outcome: "aborted" };
    if (err instanceof ApiUnavailableError) return { outcome: "unavailable" };
    return err instanceof ApiError ? { outcome: "error", code: err.code, message: err.message } : { outcome: "error", code: "network", message: "Network error" };
  } finally {
    if (controller === ctrl) controller = null;
  }
  const end = useRunStore.getState();
  if (end.status === "completed" && end.plan) return { outcome: "ok" };
  const message = end.status === "running" ? "The connection closed before the plan finished." : end.error?.message;
  const code = end.status === "running" ? "stream_ended" : end.error?.code;
  restore();
  return { outcome: end.status === "cancelled" ? "aborted" : "error", code, message };
}

export function cancelRun() {
  if (controller) {
    controller.abort();
    controller = null;
  }
  if (useRunStore.getState().status === "running") useRunStore.getState().cancel();
}

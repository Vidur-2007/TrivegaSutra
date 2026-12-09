/**
 * Agent entry points (spec 03 §1), called by session B's route handlers.
 * Exported names and signatures are fixed by lib/contracts/engine.ts.
 *
 * Event ownership: agents emit `run.started` … up to the end of the run; the route handler
 * emits `run.completed` (from the returned plan and plan.metrics) or `run.failed`.
 */
import "server-only";
import type { ParseRequestFn, ReplayRun, RunPlan, RunReplan, TranslatePlan } from "@/lib/contracts";
import { anyProviderConfigured } from "@/lib/llm/env";
import { runPlanGraph, runReplanGraph } from "./graph";
import { parseEventText } from "./parse";
import { replayRecording } from "./replay";
import { translatableFields, translateFields } from "./translate";

export { AgentRunError } from "./errors";

/** The real LangGraph run; the recorded hero replay only when no provider is configured at all. */
export const runPlan: RunPlan = (input, ctx) => (anyProviderConfigured() ? runPlanGraph(input, ctx) : replayRecording(ctx, "replay"));

/** Affected-steps replan (spec 03 §3); the recorded replay only when no provider is configured. */
export const runReplan: RunReplan = (req, ctx) => (anyProviderConfigured() ? runReplanGraph(req, ctx) : replayRecording(ctx, "replan"));

/** Streams the recorded live hero run (lib/agents/recordings/hero.json), gaps capped at 1.5 s. */
export const replayRun: ReplayRun = (ctx) => replayRecording(ctx, "replay");

/** Free text (English, Hindi, Telugu) → form fields + missing; code-only reading without a provider. */
export const parseRequest: ParseRequestFn = (text, language) => parseEventText(text, language);

/** Translates the plan's text fields (ids and numbers preserved, English kept per field on mismatch). */
export const translatePlan: TranslatePlan = async (plan, language) => {
  if (language === "en" || !anyProviderConfigured()) return {};
  const map = await translateFields(translatableFields(plan), language, {});
  return { ...(plan.translations ?? {}), [language]: map };
};

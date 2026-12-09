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
import { replayFixture } from "./replay";
import { translatableFields, translateFields } from "./translate";

export { AgentRunError } from "./errors";

/** The real LangGraph run; the recorded replay only when no provider is configured at all. */
export const runPlan: RunPlan = (input, ctx) => (anyProviderConfigured() ? runPlanGraph(input, ctx) : replayFixture(ctx, "replay"));

/** Affected-steps replan (spec 03 §3); the recorded replay only when no provider is configured. */
export const runReplan: RunReplan = (req, ctx) => (anyProviderConfigured() ? runReplanGraph(req, ctx) : replayFixture(ctx, "replan"));

export const replayRun: ReplayRun = (ctx) => replayFixture(ctx, "replay");

/** Naive regex parser: guests, budget, and a few event-type keywords. Phase 2 replaces it. */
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

/** Translates the plan's text fields (ids and numbers preserved, English kept per field on mismatch). */
export const translatePlan: TranslatePlan = async (plan, language) => {
  if (language === "en" || !anyProviderConfigured()) return {};
  const map = await translateFields(translatableFields(plan), language, {});
  return { ...(plan.translations ?? {}), [language]: map };
};

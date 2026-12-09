import { z } from "zod";
import { EventInputSchema, PlanDraftSchema } from "@/lib/contracts";
import { healthScore, runChecks } from "@/lib/engine";
import { getPlaybook } from "@/lib/knowledge";
import { clientIp, jsonError, rateLimited, readBody } from "../_lib/http";
import { LIGHT_LIMIT, takeToken } from "../_lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 10;

const MAX_BODY_BYTES = 512 * 1024;

/** A whole Plan also parses: unknown keys are dropped. */
const CheckRequestSchema = z.object({ plan: PlanDraftSchema, input: EventInputSchema });

/** Re-check a plan after manual edits: the 24 rule checks and the health score, no model calls. */
export async function POST(request: Request) {
  const limited = rateLimited(takeToken(`light:${clientIp(request)}`, Date.now(), LIGHT_LIMIT), "requests");
  if (limited) return limited;

  const body = await readBody(request, CheckRequestSchema, MAX_BODY_BYTES);
  if (!body.ok) return body.response;

  try {
    const { plan, input } = body.data;
    const draft = { ...plan, playbook: plan.playbook ?? getPlaybook(input.eventType) };
    const { checks, objections } = runChecks(draft, input);
    return Response.json(
      { checks, objections, healthScore: healthScore(checks, objections) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    console.error("[api/check] runChecks failed:", err instanceof Error ? err.message : "unknown error");
    return jsonError(500, "check_failed", "Could not check this plan. Please try again.");
  }
}

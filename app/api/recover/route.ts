import { z } from "zod";
import { PlanSchema } from "@/lib/contracts";
import { getPlaybook } from "@/lib/knowledge";
import { recoveryOptions } from "@/lib/recovery";
import { clientIp, jsonError, rateLimited, readBody } from "../_lib/http";
import { LIGHT_LIMIT, takeToken } from "../_lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 10;

const MAX_BODY_BYTES = 512 * 1024;
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

const RecoverRequestSchema = z.object({
  plan: PlanSchema,
  incident: z.object({
    itemId: z.string().min(1).max(80),
    kind: z.enum(["delay", "cancel"]),
    minutes: z.number().int().min(1).max(600).optional(),
    now: z.string().regex(HHMM),
    note: z.string().max(300).optional(),
  }),
  statuses: z.record(z.string(), z.enum(["planned", "in_progress", "done", "delayed", "blocked", "cancelled"])).optional(),
});

/** Event-day incident → impact and validated recovery options, computed by the engine (no model calls). */
export async function POST(request: Request) {
  const limited = rateLimited(takeToken(`light:${clientIp(request)}`, Date.now(), LIGHT_LIMIT), "requests");
  if (limited) return limited;

  const body = await readBody(request, RecoverRequestSchema, MAX_BODY_BYTES);
  if (!body.ok) return body.response;
  const { plan, incident, statuses } = body.data;
  if (!plan.schedule.some((s) => s.id === incident.itemId)) return jsonError(422, "unknown_item", "That schedule item is not in this plan.");
  if (incident.kind === "delay" && !incident.minutes) return jsonError(400, "invalid_request", "A delay needs the number of minutes.");

  try {
    return Response.json(recoveryOptions(plan, incident, getPlaybook(plan.input.eventType), statuses ?? {}), { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("[api/recover] failed:", err instanceof Error ? err.message : "unknown error");
    return jsonError(500, "recover_failed", "Could not work out a recovery. Please try again.");
  }
}

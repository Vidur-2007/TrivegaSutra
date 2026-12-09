import { EventInputSchema } from "@/lib/contracts";
import { replayRun, runPlan } from "@/lib/agents";
import { clientIp, engineMode, jsonError, readBody } from "../_lib/http";
import { takeToken } from "../_lib/rate-limit";
import { streamRun } from "../_lib/stream";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const MAX_BODY_BYTES = 16 * 1024;

export async function POST(request: Request) {
  const rate = takeToken(clientIp(request));
  if (!rate.ok) {
    return jsonError(429, "rate_limited", "Too many plans in a minute. Please wait and try again.", undefined, {
      "Retry-After": String(rate.retryAfterSec),
    });
  }

  const body = await readBody(request, EventInputSchema, MAX_BODY_BYTES);
  if (!body.ok) return body.response;
  const input = body.data;

  const mode = engineMode();
  return streamRun({
    signal: request.signal,
    label: "api/plan",
    run: (ctx) => (mode === "replay" ? replayRun(ctx) : runPlan(input, ctx)),
  });
}

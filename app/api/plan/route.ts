import { EventInputSchema } from "@/lib/contracts";
import { replayRun, runPlan } from "@/lib/agents";
import { clientIp, engineMode, rateLimited, readBody } from "../_lib/http";
import { takeToken } from "../_lib/rate-limit";
import { streamRun } from "../_lib/stream";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const MAX_BODY_BYTES = 16 * 1024;

export async function POST(request: Request) {
  const limited = rateLimited(takeToken(`plan:${clientIp(request)}`), "plans");
  if (limited) return limited;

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

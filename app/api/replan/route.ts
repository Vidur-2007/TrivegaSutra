import { ReplanRequestSchema } from "@/lib/contracts";
import { replayRun, runReplan } from "@/lib/agents";
import { clientIp, engineMode, rateLimited, readBody } from "../_lib/http";
import { takeToken } from "../_lib/rate-limit";
import { streamRun } from "../_lib/stream";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** a full plan travels in the body */
const MAX_BODY_BYTES = 512 * 1024;

export async function POST(request: Request) {
  // same bucket as /api/plan: 6 plan or replan runs per minute per IP
  const limited = rateLimited(takeToken(`plan:${clientIp(request)}`), "plans");
  if (limited) return limited;

  const body = await readBody(request, ReplanRequestSchema, MAX_BODY_BYTES);
  if (!body.ok) return body.response;
  const req = body.data;

  const mode = engineMode();
  return streamRun({
    signal: request.signal,
    label: "api/replan",
    run: (ctx) => (mode === "replay" ? replayRun(ctx) : runReplan(req, ctx)),
  });
}

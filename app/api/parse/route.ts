import { ParseRequestSchema, ParseResultSchema } from "@/lib/contracts";
import { parseRequest } from "@/lib/agents";
import { agentError, clientIp, jsonError, rateLimited, readBody } from "../_lib/http";
import { LIGHT_LIMIT, takeToken } from "../_lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_BODY_BYTES = 8 * 1024;

/** Free text (EN/HI/TE) → partial EventInput + missing fields. Calls C's parseRequest in every mode. */
export async function POST(request: Request) {
  const limited = rateLimited(takeToken(`light:${clientIp(request)}`, Date.now(), LIGHT_LIMIT), "requests");
  if (limited) return limited;

  const body = await readBody(request, ParseRequestSchema, MAX_BODY_BYTES);
  if (!body.ok) return body.response;

  let result: unknown;
  try {
    result = await parseRequest(body.data.text, body.data.language);
  } catch (err) {
    return agentError(err, "api/parse");
  }
  const parsed = ParseResultSchema.safeParse(result);
  if (!parsed.success) {
    console.error("[api/parse] parseRequest returned an off-contract result:", parsed.error.issues.slice(0, 5));
    return jsonError(502, "parse_failed", "Could not read that description. Please fill the form instead.");
  }
  // validate, but answer with the parser's own fields: the schema would add defaults (days,
  // accessibility, language) the user never said, and the form highlights every returned field
  return Response.json(result, { headers: { "Cache-Control": "no-store" } });
}

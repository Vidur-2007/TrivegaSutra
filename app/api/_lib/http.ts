import type { z } from "zod";

export type ApiErrorBody = { error: { code: string; message: string; details?: unknown } };

export function jsonError(status: number, code: string, message: string, details?: unknown, headers?: HeadersInit) {
  const body: ApiErrorBody = { error: { code, message, ...(details === undefined ? {} : { details }) } };
  return Response.json(body, { status, headers });
}

/**
 * Read and validate a JSON body. Returns the parsed value or a ready 400/413 Response.
 * `maxBytes` caps the raw body so a huge payload never reaches zod.
 */
export async function readBody<S extends z.ZodType>(
  request: Request,
  schema: S,
  maxBytes: number,
): Promise<{ ok: true; data: z.output<S> } | { ok: false; response: Response }> {
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > maxBytes) {
    return { ok: false, response: jsonError(413, "body_too_large", `Request body is larger than ${maxBytes} bytes.`) };
  }
  let text: string;
  try {
    text = await request.text();
  } catch {
    return { ok: false, response: jsonError(400, "invalid_body", "Could not read the request body.") };
  }
  if (new TextEncoder().encode(text).length > maxBytes) {
    return { ok: false, response: jsonError(413, "body_too_large", `Request body is larger than ${maxBytes} bytes.`) };
  }
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, response: jsonError(400, "invalid_json", "Request body is not valid JSON.") };
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const details = parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message }));
    return { ok: false, response: jsonError(400, "invalid_input", "Some fields are missing or invalid.", details) };
  }
  return { ok: true, data: parsed.data };
}

/** First address in x-forwarded-for, else x-real-ip, else a shared local bucket. */
export function clientIp(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) {
    const first = fwd.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "local";
}

/** Replay when no model keys are configured or ENGINE_MODE=replay (spec 02 §1). */
export function engineMode(): "live" | "replay" {
  if (process.env.ENGINE_MODE === "replay") return "replay";
  return process.env.GEMINI_API_KEY || process.env.GROQ_API_KEY ? "live" : "replay";
}

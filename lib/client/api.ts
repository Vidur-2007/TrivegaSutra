import type { EventInputDraft, Language, ParseResult, Plan, ReplanRequest, StreamEvent } from "@/lib/contracts";
import { mockStream } from "./mock";
import { readNdjson } from "./ndjson";

export const mocksEnabled = () => process.env.NEXT_PUBLIC_USE_MOCKS === "true";

/** The endpoint does not exist yet or the server is unreachable (404/405/501/502/503 or network). */
export class ApiUnavailableError extends Error {
  constructor(public status?: number) {
    super(`API unavailable${status ? ` (${status})` : ""}`);
    this.name = "ApiUnavailableError";
  }
}

/** The API answered with an error body: `{ error: { code, message, details } }`. */
export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: unknown) {
    super(message);
    this.name = "ApiError";
  }
}

const UNAVAILABLE = new Set([404, 405, 501, 502, 503, 504]);

async function post(path: string, body: unknown, signal?: AbortSignal): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/x-ndjson, application/json" },
      body: JSON.stringify(body),
      signal,
    });
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new ApiUnavailableError();
  }
  if (res.ok) return res;
  if (UNAVAILABLE.has(res.status)) throw new ApiUnavailableError(res.status);
  let code = "http_error";
  let message = `Request failed (${res.status})`;
  let details: unknown;
  try {
    const j = (await res.json()) as { error?: { code?: string; message?: string; details?: unknown } };
    code = j.error?.code ?? code;
    message = j.error?.message ?? message;
    details = j.error?.details;
  } catch {
    /* non-JSON error body */
  }
  if (res.status === 429) message = message || "Too many requests";
  throw new ApiError(res.status, code, message, details);
}

async function stream(path: string, body: unknown, onEvent: (e: StreamEvent) => void, signal?: AbortSignal) {
  const res = await post(path, body, signal);
  if (!res.body) throw new ApiUnavailableError(res.status);
  await readNdjson(res.body, onEvent, signal);
}

/** Streams a plan run. Mock mode replays the fixture instead of calling the API. */
export async function streamPlan(input: EventInputDraft, onEvent: (e: StreamEvent) => void, signal?: AbortSignal) {
  if (mocksEnabled()) return mockStream(onEvent, signal);
  return stream("/api/plan", input, onEvent, signal);
}

export async function streamReplan(req: ReplanRequest, onEvent: (e: StreamEvent) => void, signal?: AbortSignal) {
  if (mocksEnabled()) return mockStream(onEvent, signal);
  return stream("/api/replan", req, onEvent, signal);
}

export async function parse(text: string, language: Language): Promise<ParseResult> {
  const res = await post("/api/parse", { text, language });
  return (await res.json()) as ParseResult;
}

export type TranslateResult = { translations: NonNullable<Plan["translations"]>; mode: "live" | "replay" | "cached" };

/** Translations of a finished plan's text into `language` (merged with what the plan already had). */
export async function translatePlan(plan: Plan, language: Language): Promise<TranslateResult> {
  const res = await post("/api/translate", { plan, language });
  const j = (await res.json()) as Partial<TranslateResult>;
  return { translations: j && typeof j.translations === "object" && j.translations ? j.translations : {}, mode: j?.mode ?? "live" };
}

export type Health = { ok: boolean; providers: { gemini: string; groq: string }; mode: "live" | "replay"; version?: string };

/** Non-blocking health probe; resolves null on any failure. */
export async function health(): Promise<Health | null> {
  try {
    const res = await fetch("/api/health", { cache: "no-store" });
    return res.ok ? ((await res.json()) as Health) : null;
  } catch {
    return null;
  }
}

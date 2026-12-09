/**
 * structured(): every model call in the agents goes through here (spec 03 §2).
 *  1. calls the role's primary model with `withStructuredOutput(schema, { includeRaw: true })`
 *  2. validates with zod (+ optional semantic checks); on failure retries once on the same
 *     model with the zod issues appended (repair retry)
 *  3. on a second failure, a provider error or a timeout, falls back to the other provider
 *  4. 429/5xx are retried with backoff 0.5 s, 2 s before giving up on a model
 *  5. records model id, latency, tokens, fallbacks and cache hits in the run metrics
 * Errors thrown to callers carry only a safe message (never provider text, never keys).
 */
import "server-only";
import { AIMessage, HumanMessage, type BaseMessage } from "@langchain/core/messages";
import type { ZodType } from "zod";
import { hashKey, LruCache } from "./cache";
import { getModel, type StructuredResult, type StructuredRunnable } from "./clients";
import { isConfigured, modelId, ROUTES, type ModelRef, type Provider, type Role } from "./env";
import type { RunMetricsCollector } from "./metrics";

export type StructuredOptions<T> = {
  /** schema / tool name; also labels the call in metrics */
  name: string;
  signal?: AbortSignal;
  metrics?: RunMetricsCollector;
  /** cache the result (parser and translator only) */
  cache?: boolean;
  /** semantic checks the JSON schema cannot express; any issue triggers the repair retry */
  check?: (data: T) => string[];
  /** told when the call moves to the fallback provider; `detail` is safe (error class, status, schema issues) */
  onFallback?: (info: { from: Provider; to: Provider; reason: "unconfigured" | "failed"; detail: string }) => void;
};

export type StructuredOutcome<T> = { data: T; model: string; provider: Provider; fallback: boolean };

/** Safe, user-presentable error (B's route forwards `code` + `safeMessage`). */
export class LlmError extends Error {
  readonly safeMessage: string;
  constructor(
    readonly code: string,
    safeMessage: string,
    readonly recoverable = true,
    /** short technical detail for server logs: error class and HTTP status only */
    readonly detail = "",
  ) {
    super(safeMessage);
    this.name = "LlmError";
    this.safeMessage = safeMessage;
  }
}

export const BACKOFF_MS = [500, 2000] as const;
const cache = new LruCache<StructuredOutcome<unknown>>(100, 20 * 60_000);

/** Tests only. */
export function clearStructuredCache(): void {
  cache.clear();
  cooldownUntil.clear();
}

/** Calls the role's models in order until one returns output that passes the schema and validator; typed result or a thrown StructuredError. */
export async function structured<T>(
  role: Role,
  schema: ZodType<T>,
  messages: BaseMessage[],
  opts: StructuredOptions<T>,
): Promise<StructuredOutcome<T>> {
  const route = ROUTES[role];
  const configured = route.filter(isConfigured);
  // a model cooling down after a quota error is tried last, not first
  const now = Date.now();
  const candidates = [...configured.filter((r) => !coolingDown(r, now)), ...configured.filter((r) => coolingDown(r, now))];
  if (candidates.length === 0) {
    throw new LlmError("llm_unavailable", "No AI provider is configured on the server right now.", true, "no provider");
  }

  const key = opts.cache
    ? hashKey(role, opts.name, ...candidates.map((c) => modelId(c.slot)), serializeMessages(messages))
    : "";
  if (opts.cache) {
    const hit = cache.get(key);
    if (hit) {
      if (opts.metrics) opts.metrics.cacheHits += 1;
      return hit as StructuredOutcome<T>;
    }
  }

  let lastDetail = "";
  let prev: ModelRef | null = null;
  for (const ref of candidates) {
    const isFallback = ref !== route[0];
    if (isFallback) {
      if (opts.metrics) opts.metrics.fallbacks += 1;
      const skipped = prev === null; // the primary was not tried: missing key or cooling down
      opts.onFallback?.({
        from: (prev ?? route[0]).provider,
        to: ref.provider,
        reason: skipped && !isConfigured(route[0]) ? "unconfigured" : "failed",
        detail: skipped && isConfigured(route[0]) ? "cooling down after a quota error" : lastDetail,
      });
    }
    try {
      const { data, model } = await attemptWithRepair(role, ref, schema, messages, opts);
      const outcome: StructuredOutcome<T> = { data, model, provider: ref.provider, fallback: isFallback };
      if (opts.cache) cache.set(key, outcome);
      return outcome;
    } catch (e) {
      if (opts.signal?.aborted) throw e;
      lastDetail = describeError(e);
      noteQuota(ref, e);
    }
    prev = ref;
  }
  throw new LlmError(
    "llm_failed",
    "The AI models did not return a usable answer. Please try again in a moment.",
    true,
    `${opts.name}: ${lastDetail}`,
  );
}

async function attemptWithRepair<T>(
  role: Role,
  ref: ModelRef,
  schema: ZodType<T>,
  messages: BaseMessage[],
  opts: StructuredOptions<T>,
): Promise<{ data: T; model: string }> {
  const { model, id } = getModel(ref);
  const runnable = model.withStructuredOutput(schema, { name: opts.name, includeRaw: true });
  let msgs = messages;
  let issues: string[] = [];
  for (let attempt = 1; attempt <= 2; attempt++) {
    const t0 = Date.now();
    let res: StructuredResult;
    try {
      res = await invokeWithRetry(runnable, msgs, ref.timeoutMs, opts.signal);
    } catch (e) {
      opts.metrics?.recordCall({ role, name: opts.name, model: id, ms: Date.now() - t0, ok: false, attempt });
      throw e;
    }
    const v = validate(schema, res, opts.check);
    opts.metrics?.recordCall({
      role,
      name: opts.name,
      model: id,
      ms: Date.now() - t0,
      ok: v.ok,
      attempt,
      ...usageOf(res.raw),
    });
    if (v.ok) return { data: v.data, model: id };
    issues = v.issues;
    msgs = [...messages, new AIMessage(v.rawText.slice(0, 6000) || "(empty)"), new HumanMessage(repairPrompt(v.issues))];
  }
  throw new LlmError("llm_schema", "The AI answer did not match the expected format.", true, issues.join("; ").slice(0, 300));
}

/** The follow-up message asking the model to fix the listed problems. */
export function repairPrompt(issues: string[]): string {
  return [
    "Your previous answer did not match the required JSON schema. Problems:",
    ...issues.map((i) => `- ${i}`),
    "Return the complete corrected JSON object only, following the schema exactly. Keep every id you used.",
  ].join("\n");
}

async function invokeWithRetry(
  runnable: StructuredRunnable,
  msgs: BaseMessage[],
  timeoutMs: number,
  signal?: AbortSignal,
): Promise<StructuredResult> {
  for (let i = 0; ; i++) {
    const timeout = AbortSignal.timeout(timeoutMs);
    const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;
    try {
      return await runnable.invoke(msgs, { signal: combined });
    } catch (e) {
      if (signal?.aborted) throw e;
      if (i < BACKOFF_MS.length && isRetryable(e)) {
        await sleep(BACKOFF_MS[i], signal);
        continue;
      }
      throw e;
    }
  }
}

type Validation<T> = { ok: true; data: T } | { ok: false; issues: string[]; rawText: string };

function validate<T>(schema: ZodType<T>, res: StructuredResult, check?: (d: T) => string[]): Validation<T> {
  let candidate: unknown = res?.parsed;
  let rawText: string;
  if (candidate === null || candidate === undefined) {
    const ex = extractJson(res?.raw);
    candidate = ex.value;
    rawText = ex.text;
  } else {
    rawText = safeStringify(candidate);
  }
  if (candidate === undefined) return { ok: false, issues: ["No JSON object was returned."], rawText };
  const r = schema.safeParse(candidate);
  if (!r.success) {
    const issues = r.error.issues.slice(0, 12).map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`);
    return { ok: false, issues, rawText };
  }
  const extra = check?.(r.data) ?? [];
  if (extra.length > 0) return { ok: false, issues: extra.slice(0, 12), rawText };
  return { ok: true, data: r.data };
}

/** Reads one property of an unknown value without a cast; undefined when it is not an object. */
function prop(x: unknown, key: string): unknown {
  return typeof x === "object" && x !== null ? Reflect.get(x, key) : undefined;
}

/** Pull a JSON object out of a raw AIMessage: tool-call args first, then the text content. */
export function extractJson(raw: unknown): { value: unknown; text: string } {
  const calls = prop(raw, "tool_calls");
  const args = Array.isArray(calls) ? prop(calls[0], "args") : undefined;
  if (args && typeof args === "object") return { value: args, text: safeStringify(args) };
  const text = contentText(prop(raw, "content"));
  const s = text.replace(/^\s*```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  const start = s.indexOf("{");
  const end = s.lastIndexOf("}");
  if (start >= 0 && end > start) {
    try {
      return { value: JSON.parse(s.slice(start, end + 1)), text };
    } catch {
      // not valid JSON: fall back to `value: undefined`, which the caller reports and repairs
    }
  }
  return { value: undefined, text };
}

function contentText(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((p: unknown) => {
        const t = typeof p === "string" ? p : prop(p, "text");
        return typeof t === "string" ? t : "";
      })
      .join("");
  }
  return "";
}

function usageOf(raw: unknown): { inputTokens?: number; outputTokens?: number } {
  const u = prop(raw, "usage_metadata");
  if (u === undefined) return {};
  const n = (v: unknown) => (typeof v === "number" ? v : undefined);
  return { inputTokens: n(prop(u, "input_tokens")), outputTokens: n(prop(u, "output_tokens")) };
}

function statusOf(e: unknown): number | undefined {
  const status = prop(e, "status");
  if (typeof status === "number") return status;
  const responseStatus = prop(prop(e, "response"), "status");
  if (typeof responseStatus === "number") return responseStatus;
  const message = prop(e, "message");
  const m = typeof message === "string" ? message.match(/\b(429|500|502|503|504)\b/) : null;
  return m ? Number(m[1]) : undefined;
}

/** True for errors worth retrying (429 or 5xx), except an exhausted daily quota. */
export function isRetryable(e: unknown): boolean {
  const s = statusOf(e);
  if (isQuotaExhausted(e)) return false; // a daily quota does not come back in two seconds
  return s === 429 || (s !== undefined && s >= 500 && s < 600);
}

/**
 * A daily quota is used up (Gemini free tier: "GenerateRequestsPerDayPerProjectPerModel"). Only
 * the quota id tells it apart: LangChain names every 429 RateLimitQuotaExhaustedError, and the
 * per-minute message also says "exceeded your current quota".
 */
export function isQuotaExhausted(e: unknown): boolean {
  const msg = String(prop(e, "message") ?? "");
  return statusOf(e) === 429 && /PerDay|per day/i.test(msg);
}

// ───────────────────────────── quota cooldown ─────────────────────────────

const QUOTA_COOLDOWN_MS = 10 * 60_000;
const RATE_COOLDOWN_MS = 30_000;
const cooldownUntil = new Map<string, number>();
const refKey = (r: ModelRef) => `${r.provider}:${modelId(r.slot)}`;
const coolingDown = (r: ModelRef, now: number) => (cooldownUntil.get(refKey(r)) ?? 0) > now;

/** After a 429 the model is tried last for a while: 10 min for a used-up quota, 30 s for a rate limit. */
function noteQuota(ref: ModelRef, e: unknown) {
  if (statusOf(e) !== 429 && !(e instanceof LlmError && /429/.test(e.detail))) return;
  cooldownUntil.set(refKey(ref), Date.now() + (isQuotaExhausted(e) ? QUOTA_COOLDOWN_MS : RATE_COOLDOWN_MS));
}

/** Error class and HTTP status only: provider messages can echo request details. */
function describeError(e: unknown): string {
  if (e instanceof LlmError) return `${e.code} ${e.detail}`.trim();
  const name = prop(e, "name");
  const status = statusOf(e);
  const msg = String(prop(e, "message") ?? "");
  // known provider error codes are identifiers, never request content
  const code = msg.match(/\b(json_validate_failed|tool_use_failed|rate_limit_exceeded|context_length_exceeded|model_decommissioned|TimeoutError|aborted due to timeout)\b/)?.[1];
  return `${typeof name === "string" ? name : "Error"}${status ? ` ${status}` : ""}${code ? ` ${code}` : ""}`;
}

function serializeMessages(messages: BaseMessage[]): string {
  return messages.map((m) => `${m.getType()}:${typeof m.content === "string" ? m.content : safeStringify(m.content)}`).join("\n");
}

function safeStringify(v: unknown): string {
  try {
    return JSON.stringify(v) ?? "";
  } catch {
    // circular or BigInt content: an empty string only weakens the cache key / error text
    return "";
  }
}

function sleep(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason ?? new Error("aborted"));
    const t = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(t);
      reject(signal?.reason ?? new Error("aborted"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

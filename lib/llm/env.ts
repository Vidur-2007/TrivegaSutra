/**
 * Model configuration from the environment (spec 03 §2). Server-only: reads API keys.
 * Model IDs come only from MODEL_* variables chosen in Step 0 — never hardcoded.
 */
import "server-only";

export type Provider = "gemini" | "groq";
export type ModelSlot = "MODEL_GEMINI_SMART" | "MODEL_GEMINI_FAST" | "MODEL_GROQ_WORKER" | "MODEL_GROQ_FAST";

/** Which agent job a call belongs to; decides primary and fallback model. */
export type Role = "mastermind" | "workhorse" | "reviewer" | "parser" | "translator" | "guard";

export type ModelRef = {
  provider: Provider;
  slot: ModelSlot;
  /** per-call timeout: fast 20 s, smart 45 s (spec 03 §2) */
  timeoutMs: number;
};

const SMART_MS = 45_000;
const FAST_MS = 20_000;

const GEMINI_SMART: ModelRef = { provider: "gemini", slot: "MODEL_GEMINI_SMART", timeoutMs: SMART_MS };
const GEMINI_FAST: ModelRef = { provider: "gemini", slot: "MODEL_GEMINI_FAST", timeoutMs: FAST_MS };
const GROQ_WORKER: ModelRef = { provider: "groq", slot: "MODEL_GROQ_WORKER", timeoutMs: SMART_MS };
const GROQ_FAST: ModelRef = { provider: "groq", slot: "MODEL_GROQ_FAST", timeoutMs: FAST_MS };

/**
 * Primary first, then fallbacks (spec 03 §2 table). The reviewer is a different family from the
 * worker. Mastermind and reviewer end with Gemini fast: free tiers cap the smart model per day and
 * Groq per minute, and a separate model's quota keeps the run alive.
 */
export const ROUTES: Record<Role, readonly ModelRef[]> = {
  mastermind: [GEMINI_SMART, GROQ_WORKER, GEMINI_FAST],
  workhorse: [GROQ_WORKER, GEMINI_FAST],
  reviewer: [GEMINI_SMART, GROQ_WORKER, GEMINI_FAST],
  parser: [GEMINI_FAST, GROQ_FAST],
  translator: [GEMINI_FAST, GROQ_FAST],
  guard: [GEMINI_FAST, GROQ_FAST],
};

export function apiKey(provider: Provider): string {
  return (provider === "gemini" ? process.env.GEMINI_API_KEY : process.env.GROQ_API_KEY)?.trim() ?? "";
}

export function modelId(slot: ModelSlot): string {
  return process.env[slot]?.trim() ?? "";
}

/** A model can be called when its provider key and its model id are both set. */
export function isConfigured(ref: ModelRef): boolean {
  return apiKey(ref.provider) !== "" && modelId(ref.slot) !== "";
}

export function providerStatus(): Record<Provider, "configured" | "missing"> {
  return {
    gemini: apiKey("gemini") ? "configured" : "missing",
    groq: apiKey("groq") ? "configured" : "missing",
  };
}

/** True when at least one model of any role can run. */
export function anyProviderConfigured(): boolean {
  return Object.values(ROUTES).some((route) => route.some(isConfigured));
}

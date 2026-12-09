/**
 * Best-effort in-memory token bucket per IP (spec 02 §1). Per server instance only:
 * it protects the free AI quotas from bursts, it is not a security boundary.
 */
type Bucket = { tokens: number; updated: number };

export const PLAN_LIMIT = { capacity: 6, refillPerMs: 6 / 60_000 } as const;

const buckets = new Map<string, Bucket>();
const MAX_KEYS = 5_000;

export type RateResult = { ok: true; remaining: number } | { ok: false; retryAfterSec: number };

export function takeToken(key: string, now = Date.now(), limit = PLAN_LIMIT): RateResult {
  let b = buckets.get(key);
  if (!b) {
    if (buckets.size >= MAX_KEYS) prune(now, limit);
    b = { tokens: limit.capacity, updated: now };
    buckets.set(key, b);
  }
  b.tokens = Math.min(limit.capacity, b.tokens + (now - b.updated) * limit.refillPerMs);
  b.updated = now;
  if (b.tokens >= 1) {
    b.tokens -= 1;
    return { ok: true, remaining: Math.floor(b.tokens) };
  }
  return { ok: false, retryAfterSec: Math.max(1, Math.ceil((1 - b.tokens) / limit.refillPerMs / 1000)) };
}

function prune(now: number, limit: typeof PLAN_LIMIT) {
  const full = limit.capacity / limit.refillPerMs;
  for (const [k, b] of buckets) if (now - b.updated > full) buckets.delete(k);
  if (buckets.size >= MAX_KEYS) buckets.clear();
}

export function resetRateLimits() {
  buckets.clear();
}

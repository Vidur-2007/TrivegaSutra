/** Tiny in-memory LRU with TTL for parser and translator calls (spec 03 §2: 100 entries, 20 min). */
import { createHash } from "node:crypto";

export class LruCache<V> {
  private map = new Map<string, { value: V; expires: number }>();
  constructor(
    private readonly max = 100,
    private readonly ttlMs = 20 * 60_000,
  ) {}

  get(key: string): V | undefined {
    const hit = this.map.get(key);
    if (!hit) return undefined;
    if (hit.expires < Date.now()) {
      this.map.delete(key);
      return undefined;
    }
    this.map.delete(key);
    this.map.set(key, hit); // most recently used goes last
    return hit.value;
  }

  set(key: string, value: V) {
    this.map.delete(key);
    this.map.set(key, { value, expires: Date.now() + this.ttlMs });
    while (this.map.size > this.max) {
      const oldest = this.map.keys().next().value;
      if (oldest === undefined) break;
      this.map.delete(oldest);
    }
  }

  get size() {
    return this.map.size;
  }

  clear() {
    this.map.clear();
  }
}

/** Stable SHA-256 cache key over several parts. */
export const hashKey = (...parts: string[]): string => createHash("sha256").update(parts.join("\u0000")).digest("hex");

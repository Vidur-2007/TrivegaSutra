/** Helpers shared by the Event Intelligence Suite modules. */
import type { Plan } from "@/lib/contracts";
import { runChecks } from "@/lib/engine";

/** n of d as a whole percentage; an empty denominator counts as complete (100). */
export function pct(n: number, d: number): number {
  return d > 0 ? Math.round((n / d) * 100) : 100;
}

/** Whole days from ISO date `a` to ISO date `b`. */
export function dayDiff(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

/** Lower-case words of 3+ letters, Latin or Indic script (U+0900–U+0DFF). */
export function words(s: string): string[] {
  return s.toLowerCase().match(/[a-zऀ-෿]{3,}/g) ?? [];
}

/** The engine's rule checks for a plan as it stands. */
export function checksFor(plan: Plan) {
  return runChecks({ ...plan }, plan.input).checks;
}

/** Weighted mean of `score` over items keyed by `key`; a missing weight counts as 1. */
export function weightedScore<T extends { key: string }>(items: T[], score: (t: T) => number, weights: Record<string, number>): number {
  const w = (k: string) => weights[k] ?? 1;
  const total = items.reduce((s, it) => s + w(it.key), 0) || 1;
  return Math.round(items.reduce((s, it) => s + score(it) * w(it.key), 0) / total);
}

import type { Budget, EventInput, Objection, Severity } from "@/lib/contracts";

export const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
/** "HH:MM" → minutes since midnight. */
export const toMin = (t: string): number => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

/** Today as YYYY-MM-DD in India Standard Time. */
export function todayIST(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** Formats rupees the Indian way, e.g. ₹1,20,000. */
export const inr = (n: number): string =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);

/** Length of the event day in hours (end − start). */
export function eventHours(input: EventInput): number {
  return Math.max(0, (toMin(input.endTime) - toMin(input.startTime)) / 60);
}

/** Rounds `n` and clamps it to [lo, hi]; non-finite input becomes `lo`. */
export const clampInt = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, Math.round(Number.isFinite(n) ? n : lo)));

const SEVERITY_RANK: Record<Severity, number> = { blocker: 0, major: 1, minor: 2 };
/** Sort comparator: blockers first, then major, minor. */
export const bySeverity = (a: Objection, b: Objection): number => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity];
/** True when an objection sends the draft back for another round (open blocker or major). */
export const isSentBack = (o: Objection): boolean => o.status === "open" && (o.severity === "blocker" || o.severity === "major");

/** Sum computed in code, never by a model. */
export function budgetFrom(lines: Budget["lines"], contingency: number, guests: number): Budget {
  const total = lines.reduce((s, l) => s + l.amount, 0) + contingency;
  return { total, contingency, lines, perGuest: Math.round((total / Math.max(1, guests)) * 100) / 100 };
}

/** Duplicate ids get a suffix so every id is unique (ids stay stable otherwise). */
export function uniqueIds<T extends { id: string }>(items: T[], prefix: string): T[] {
  const seen = new Set<string>();
  return items.map((it, i) => {
    let id = (it.id ?? "").trim().replace(/\s+/g, "-") || `${prefix}${i + 1}`;
    while (seen.has(id)) id = `${id}-${i + 1}`;
    seen.add(id);
    return { ...it, id };
  });
}

/** A short snake_case id from free text; "issue" when nothing is left. */
export const slug = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 30) || "issue";

/** A shallow copy of `obj` without `keys` (typed replacement for rest-destructuring unused fields). */
export function omit<T extends object, K extends keyof T>(obj: T, ...keys: K[]): Omit<T, K> {
  const out = { ...obj };
  for (const k of keys) delete out[k];
  return out;
}

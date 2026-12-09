import type { EventInput, Playbook, PlaybookBudgetCategory } from "@/lib/contracts";

/** "HH:mm" → minutes since midnight. */
export const toMin = (t: string): number => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

/** minutes since midnight → "HH:mm", clamped to 00:00–23:59. */
export const fromMin = (m: number): string => {
  const c = Math.max(0, Math.min(23 * 60 + 59, Math.round(m)));
  return `${String(Math.floor(c / 60)).padStart(2, "0")}:${String(c % 60).padStart(2, "0")}`;
};

const inrFmt = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
/** ₹ with lakh grouping, e.g. ₹2,14,000 */
export const inr = (n: number): string => `${n < 0 ? "−" : ""}₹${inrFmt.format(Math.abs(Math.round(n)))}`;

/** Event window length per day in hours (0 when end ≤ start). */
export const hoursPerDay = (input: Pick<EventInput, "startTime" | "endTime">): number =>
  Math.max(0, (toMin(input.endTime) - toMin(input.startTime)) / 60);

/** Today in India as YYYY-MM-DD (the server may run in UTC). */
export function todayIST(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** Lowercase letters and digits only. */
export const norm = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

const STOP = new Set(["and", "the", "for", "with", "area", "room", "hall", "zone", "space", "main", "venue", "ground", "other", "misc", "general", "costs", "cost", "items", "setup"]);

/** Significant tokens (≥ 4 chars, not generic) of a label. */
export function tokens(s: string): string[] {
  return norm(s)
    .split(" ")
    .filter((w) => w.length >= 4 && !STOP.has(w))
    .map((w) => (w.endsWith("s") && w.length > 4 ? w.slice(0, -1) : w));
}

/** Loose label match: same normalised phrase, one contains the other, or a shared significant token. */
export function labelsMatch(a: string, b: string): boolean {
  const na = norm(a);
  const nb = norm(b);
  if (!na || !nb) return false;
  if (na === nb || na.includes(nb) || nb.includes(na)) return true;
  const tb = new Set(tokens(b));
  return tokens(a).some((t) => tb.has(t));
}

/** The playbook budget category a free-text category refers to, if any. Exact matches win. */
export function findCategory(playbook: Playbook, category: string): PlaybookBudgetCategory | undefined {
  const n = norm(category);
  return (
    playbook.budgetCategories.find((c) => norm(c.category) === n) ??
    playbook.budgetCategories.find((c) => labelsMatch(c.category, category))
  );
}

const FOOD = /cater|food|meal|refreshment|lunch|dinner|snack|buffet/i;

/** Is this budget category the catering one (by playbook or by name)? */
export function isCatering(category: string, playbook?: Playbook): boolean {
  if (playbook?.cateringCategory && labelsMatch(category, playbook.cateringCategory)) return true;
  return FOOD.test(category);
}

/** Meals per day from the playbook table: the largest matching row (default 1). */
export function mealsPerDay(playbook: Playbook, hours: number): number {
  const row = [...playbook.mealsByDuration].sort((a, b) => b.minHours - a.minHours).find((m) => hours >= m.minHours);
  return row ? row.meals : 1;
}

/** Up to `n` items joined, with "and N more". */
export function listSome(items: string[], n = 3): string {
  if (items.length <= n) return items.join("; ");
  return `${items.slice(0, n).join("; ")}; and ${items.length - n} more`;
}

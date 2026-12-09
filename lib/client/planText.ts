import type { Language, Plan } from "@/lib/contracts";

/**
 * Translated plan text. The translator (session C) returns text keyed by field path,
 * e.g. `schedule.s1.title`, `budget.b1.rationale`, `checklist.t3.title`.
 * Falls back to the English source when a key is missing.
 */
export function planText(plan: Plan | null | undefined, lang: Language, path: string, fallback: string): string {
  if (!plan || lang === "en" || plan.language === lang) return fallback;
  return plan.translations?.[lang]?.[path] ?? fallback;
}

/** True when the plan has no translation for a non-English language (show the "English" tag). */
export function missingTranslation(plan: Plan | null | undefined, lang: Language): boolean {
  if (lang === "en") return false;
  if (!plan) return true;
  if (plan.language === lang) return false;
  const tr = plan.translations?.[lang];
  return !tr || Object.keys(tr).length === 0;
}

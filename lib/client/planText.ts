import type { Language, Plan } from "@/lib/contracts";

/**
 * Translated plan text. Plan text fields are always English (the agents write English and the
 * translator adds `plan.translations[lang]`, keyed by field path such as `schedule.s1.title`),
 * even when `plan.language` is hi or te. Falls back to English per missing key.
 */
export function planText(plan: Plan | null | undefined, lang: Language, path: string, fallback: string): string {
  if (!plan || lang === "en") return fallback;
  return plan.translations?.[lang]?.[path] ?? fallback;
}

/** True when the plan has no translation for a non-English language (show the "English" tag). */
export function missingTranslation(plan: Plan | null | undefined, lang: Language): boolean {
  if (lang === "en") return false;
  const tr = plan?.translations?.[lang];
  return !tr || Object.keys(tr).length === 0;
}

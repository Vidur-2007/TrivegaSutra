"use client";

import { useEffect } from "react";
import { create } from "zustand";
import type { Language, Plan } from "@/lib/contracts";
import { translatePlan } from "@/lib/client/api";
import { missingTranslation } from "@/lib/client/planText";
import { useRunStore } from "@/lib/client/runStore";

type TrStatus = "loading" | "failed" | "unavailable";
const useTrStore = create<{ status: Record<string, TrStatus> }>(() => ({ status: {} }));
const setStatus = (key: string, s: TrStatus | undefined) =>
  useTrStore.setState((st) => {
    const next = { ...st.status };
    if (s) next[key] = s;
    else delete next[key];
    return { status: next };
  });

/**
 * When the language changes after a run, fetch the plan's text in that language once
 * (per plan version and language) and merge it into the stored plan.
 * Returns the request state for a small badge; the UI shows English meanwhile.
 */
export function useAutoTranslate(plan: Plan | null, lang: Language): TrStatus | undefined {
  const key = plan ? `${plan.id}@${plan.version}@${plan.createdAt}:${lang}` : "";
  const status = useTrStore((s) => (key ? s.status[key] : undefined));
  const needs = Boolean(plan && missingTranslation(plan, lang));

  useEffect(() => {
    if (!plan || !needs || lang === "en" || useTrStore.getState().status[key]) return;
    setStatus(key, "loading");
    translatePlan(plan, lang)
      .then(({ translations }) => {
        const got = translations[lang];
        if (got && Object.keys(got).length > 0) {
          // Only merge into the plan this request was for.
          const cur = useRunStore.getState().plan;
          if (cur && cur.id === plan.id && cur.version === plan.version) useRunStore.getState().mergeTranslations({ [lang]: got });
          setStatus(key, undefined);
        } else setStatus(key, "unavailable");
      })
      .catch(() => setStatus(key, "failed"));
  }, [plan, needs, lang, key]);

  return needs ? status : undefined;
}

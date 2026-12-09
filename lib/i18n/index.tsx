"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Language } from "@/lib/contracts";
import { en, type DictKey, type Dictionary } from "./en";
import { hi } from "./hi";
import { te } from "./te";

export type { DictKey, Dictionary };
export const dictionaries: Record<Language, Dictionary> = { en, hi, te };
export const LANGUAGES: Language[] = ["en", "hi", "te"];
export const LANG_STORAGE_KEY = "tv-lang";

type Params = Record<string, string | number>;

/** Pure translate: `{name}` placeholders are replaced from params. Falls back to English. */
export function translate(lang: Language, key: DictKey, params?: Params): string {
  const raw = dictionaries[lang][key] ?? en[key] ?? key;
  if (!params) return raw;
  return raw.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m));
}

type LangState = { lang: Language; setLang: (l: Language) => void };

export const useLangStore = create<LangState>()(
  persist((set) => ({ lang: "en", setLang: (lang) => set({ lang }) }), {
    name: LANG_STORAGE_KEY,
    skipHydration: true,
  }),
);

export type TFn = (key: DictKey, params?: Params) => string;
const I18nContext = createContext<{ lang: Language; t: TFn } | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const lang = useLangStore((s) => s.lang);

  useEffect(() => {
    void useLangStore.persist.rehydrate();
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dataset.lang = lang;
  }, [lang]);

  const t = useCallback<TFn>((key, params) => translate(lang, key, params), [lang]);
  const value = useMemo(() => ({ lang, t }), [lang, t]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useT(): TFn {
  const ctx = useContext(I18nContext);
  // Outside the provider (tests), translate in English.
  return ctx?.t ?? ((key, params) => translate("en", key, params));
}

export function useLang(): [Language, (l: Language) => void] {
  const lang = useLangStore((s) => s.lang);
  const setLang = useLangStore((s) => s.setLang);
  return [lang, setLang];
}

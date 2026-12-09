"use client";

import type { Language } from "@/lib/contracts";
import { useLang, useT } from "@/lib/i18n";

const SHORT: Record<Language, string> = { en: "EN", hi: "हि", te: "తె" };

export function LanguageSwitcher() {
  const t = useT();
  const [lang, setLang] = useLang();
  return (
    <div role="group" aria-label={t("lang.label")} className="flex items-center rounded-full border border-white/15 p-0.5">
      {(["en", "hi", "te"] as const).map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          aria-pressed={lang === l}
          aria-label={t(`lang.${l}`)}
          title={t(`lang.${l}`)}
          onClick={() => setLang(l)}
          className={`tap rounded-full px-3 text-sm font-semibold transition-colors ${
            lang === l ? "bg-ivory text-ink" : "text-ivory/85 hover:bg-white/10"
          }`}
        >
          {SHORT[l]}
        </button>
      ))}
    </div>
  );
}

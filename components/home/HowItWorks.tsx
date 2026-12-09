"use client";

import { useT } from "@/lib/i18n";

/** Phase-1 placeholder; the animated pipeline page comes in phase 2. */
export function HowItWorks() {
  const t = useT();
  return (
    <section className="mx-auto w-full max-w-3xl px-4 py-16">
      <h1 className="font-serif text-5xl text-ivory">{t("how.title")}</h1>
      <p className="mt-6 text-lg text-ivory/90">{t("how.lede")}</p>
    </section>
  );
}

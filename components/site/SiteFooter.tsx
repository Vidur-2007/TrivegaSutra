"use client";

import { useT } from "@/lib/i18n";
import { Logo } from "./Logo";

export function SiteFooter() {
  const t = useT();
  return (
    <footer className="border-t border-white/10 bg-navy text-ivory no-print">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between">
        <Logo />
        <p className="max-w-xl text-sm text-mist">{t("footer.note")}</p>
        <a href="https://github.com/Vidur-2007/TrivegaSutra" className="tap inline-flex items-center text-sm font-semibold underline underline-offset-4" rel="noreferrer">
          {t("footer.source")}
        </a>
      </div>
    </footer>
  );
}

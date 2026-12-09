"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AccessibilityPanel } from "@/components/a11y/AccessibilityPanel";
import { useLang, useT } from "@/lib/i18n";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { Logo } from "./Logo";

// The Operations Desk label lives here so the shared dictionaries stay untouched.
const OPS_LABEL = { en: "Ops Desk", hi: "ऑप्स डेस्क", te: "ఆప్స్ డెస్క్" } as const;

export function SiteHeader() {
  const t = useT();
  const [lang] = useLang();
  const path = usePathname();
  const links = [
    { href: "/plan", label: t("nav.plan") },
    { href: "/simulator", label: t("nav.simulator") },
    { href: "/insights", label: t("nav.insights") },
    { href: "/live", label: t("nav.live") },
    { href: "/suite", label: t("nav.suite") },
    { href: "/ops", label: OPS_LABEL[lang] },
    { href: "/lab", label: t("nav.lab") },
    { href: "/how-it-works", label: t("nav.how") },
  ] as const;

  const nav = (className: string) => (
    <nav aria-label={t("nav.label")} className={className}>
      <ul className="flex items-center gap-1 overflow-x-auto whitespace-nowrap">
        {links.map((l) => {
          const active = path === l.href;
          return (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={`tap inline-flex items-center rounded-full px-3 text-sm font-medium transition-colors ${
                  active ? "bg-white/12 text-ivory" : "text-ivory/80 hover:bg-white/8 hover:text-ivory"
                }`}
              >
                {l.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );

  return (
    <header className="dark sticky top-0 z-40 border-b border-white/10 bg-navy/90 text-ivory backdrop-blur-md no-print">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-4 sm:gap-3">
        <Link href="/" aria-label={t("app.home")} className="tap mr-auto inline-flex items-center rounded-lg md:mr-4">
          <Logo />
        </Link>
        {nav("hidden md:mr-auto md:block")}
        <span className="micro hidden rounded-full border border-white/15 px-3 py-1.5 text-mist lg:inline">{t("badge.demo")}</span>
        <LanguageSwitcher />
        <AccessibilityPanel />
      </div>
      {nav("border-t border-white/10 px-2 py-1 md:hidden")}
    </header>
  );
}

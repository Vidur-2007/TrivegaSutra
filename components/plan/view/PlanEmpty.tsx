"use client";

import Link from "next/link";
import { Accessibility, CalendarClock, GitCompare, ListChecks, Package, ShieldAlert, Wallet, type LucideIcon } from "lucide-react";
import { CHECK_DEFS } from "@/lib/engine";
import { useT } from "@/lib/i18n";

const PREVIEW = [
  ["schedule", CalendarClock],
  ["budget", Wallet],
  ["checklist", ListChecks],
  ["risks", ShieldAlert],
  ["quantities", Package],
  ["accessibility", Accessibility],
  ["changes", GitCompare],
] as const satisfies readonly (readonly [string, LucideIcon])[];
const EXPLORE = [
  ["/simulator", "nav.simulator", "whatif"],
  ["/insights", "nav.insights", "insights"],
  ["/live", "nav.live", "live"],
  ["/suite", "nav.suite", "suite"],
  ["/lab", "nav.lab", "lab"],
] as const;
const CHECKS = Object.keys(CHECK_DEFS).length;

/** Fills the plan panel before a run: what each tab will hold, how a run works, and the other tools. */
export function PlanEmpty() {
  const t = useT();
  return (
    <div className="flex flex-col gap-6">
      <p className="rounded-2xl border border-dashed border-paper-border p-4 text-muted-ink">{t("plan.empty")}</p>

      <section aria-labelledby="preview-title" className="flex flex-col gap-3">
        <h3 id="preview-title" className="text-sm font-semibold uppercase tracking-wider text-muted-ink">{t("plan.preview.title")}</h3>
        <ul className="grid gap-2 sm:grid-cols-2">
          {PREVIEW.map(([k, Icon]) => (
            <li key={k} className="flex items-start gap-3 rounded-2xl border border-paper-border bg-white/40 p-3">
              <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-ink" />
              <span>
                <span className="block font-medium text-ink">{t(`tab.${k}`)}</span>
                <span className="block text-sm text-muted-ink">{t(`plan.preview.${k}`)}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="steps-title" className="flex flex-col gap-3">
        <h3 id="steps-title" className="text-sm font-semibold uppercase tracking-wider text-muted-ink">{t("plan.steps.title")}</h3>
        <ol className="grid gap-2 sm:grid-cols-3">
          {([1, 2, 3] as const).map((n) => (
            <li key={n} className="flex gap-3 rounded-2xl bg-paper-border/40 p-3 text-sm text-ink">
              <span aria-hidden className="flex size-6 shrink-0 items-center justify-center rounded-full bg-ink font-mono text-xs text-ivory">{n}</span>
              <span>{t(`plan.steps.${n}`, { n: CHECKS })}</span>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="explore-title" className="flex flex-col gap-3">
        <h3 id="explore-title" className="text-sm font-semibold uppercase tracking-wider text-muted-ink">{t("plan.explore.title")}</h3>
        <ul className="grid gap-2 sm:grid-cols-2">
          {EXPLORE.map(([href, label, k]) => (
            <li key={href}>
              <Link href={href} className="flex min-h-11 flex-col rounded-2xl border border-paper-border p-3 transition-colors hover:bg-paper-border/40 focus-visible:outline-2 focus-visible:outline-ink">
                <span className="font-medium text-ink">{t(label)} →</span>
                <span className="text-sm text-muted-ink">{t(`plan.explore.${k}`, { n: CHECKS })}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

"use client";

import dynamic from "next/dynamic";
import { useMemo } from "react";
import type { Budget, Plan } from "@/lib/contracts";
import { useLang, useT } from "@/lib/i18n";
import { formatINR } from "@/lib/client/format";
import { planText } from "@/lib/client/planText";
import { chartPalette } from "@/lib/client/tokens";

const BudgetDonut = dynamic(() => import("./BudgetDonut"), {
  ssr: false,
  loading: () => <div className="mx-auto aspect-square w-full max-w-[280px] animate-pulse rounded-full bg-paper-border/50" />,
});

export function BudgetTab({ budget, plan, limit, guests }: { budget: Budget; plan: Plan | null; limit?: number; guests?: number }) {
  const t = useT();
  const [lang] = useLang();
  const lines = useMemo(() => [...budget.lines].sort((a, b) => b.amount - a.amount), [budget.lines]);
  const pct = (n: number) => (budget.total > 0 ? `${((n / budget.total) * 100).toFixed(1)}%` : "—");
  const per = (n: number) => (guests ? formatINR(n / guests) : "—");
  const over = limit !== undefined && budget.total > limit;

  const data = [
    ...lines.map((l, i) => ({ name: planText(plan, lang, `budget.${l.id}.category`, l.category), value: l.amount, fill: chartPalette[i % chartPalette.length] })),
    { name: t("budget.contingency"), value: budget.contingency, fill: "#7C8597" },
  ];

  return (
    <div className="flex flex-col gap-5">
      <div className="grid items-center gap-6 md:grid-cols-[280px_1fr]">
        <BudgetDonut data={data} centerLabel={t("budget.total")} centerValue={formatINR(budget.total)} />
        <div className="flex flex-col gap-3">
          {limit !== undefined && (
            <div>
              <p className="text-sm text-ink">{t("budget.vsBudget", { total: formatINR(budget.total), budget: formatINR(limit) })}</p>
              <div className="mt-2 h-3 overflow-hidden rounded-full bg-paper-border" role="presentation">
                <div className={`h-full rounded-full ${over ? "bg-devil" : "bg-approved"}`} style={{ width: `${Math.min(100, (budget.total / Math.max(1, limit)) * 100)}%` }} />
              </div>
              {over && <p className="mt-1 text-sm font-semibold text-devil-ink">⚠ {t("budget.over", { amount: formatINR(budget.total - limit) })}</p>}
            </div>
          )}
          <ul className="grid grid-cols-1 gap-1.5 text-sm sm:grid-cols-2" aria-hidden>
            {data.map((d) => (
              <li key={d.name} className="flex items-center gap-2 text-ink">
                <span className="size-3 shrink-0 rounded-sm" style={{ background: d.fill }} />
                <span className="truncate">{d.name}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-paper-border bg-paper">
        <table className="w-full min-w-[520px] text-left text-sm text-ink">
          <caption className="sr-only">{t("budget.chart")}</caption>
          <thead>
            <tr className="micro border-b border-paper-border text-muted-ink">
              <th scope="col" className="px-3 py-2 font-normal">{t("budget.category")}</th>
              <th scope="col" className="px-3 py-2 text-right font-normal">{t("budget.amount")}</th>
              <th scope="col" className="px-3 py-2 text-right font-normal">{t("budget.share")}</th>
              <th scope="col" className="px-3 py-2 text-right font-normal">{t("budget.perGuest")}</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l) => (
              <tr key={l.id} className="border-b border-paper-border align-top last:border-0">
                <th scope="row" className="px-3 py-2 font-medium">
                  {planText(plan, lang, `budget.${l.id}.category`, l.category)}
                  <details className="mt-0.5 font-normal">
                    <summary className="cursor-pointer text-xs font-semibold text-mastermind-ink">{t("plan.why")}</summary>
                    <p className="max-w-md text-xs text-muted-ink">{planText(plan, lang, `budget.${l.id}.rationale`, l.rationale)}</p>
                  </details>
                </th>
                <td className="px-3 py-2 text-right font-mono">{formatINR(l.amount)}</td>
                <td className="px-3 py-2 text-right font-mono">{pct(l.amount)}</td>
                <td className="px-3 py-2 text-right font-mono">{per(l.amount)}</td>
              </tr>
            ))}
            <tr className="border-t border-paper-border bg-workhorse/10">
              <th scope="row" className="px-3 py-2 font-semibold">{t("budget.contingency")}</th>
              <td className="px-3 py-2 text-right font-mono">{formatINR(budget.contingency)}</td>
              <td className="px-3 py-2 text-right font-mono">{pct(budget.contingency)}</td>
              <td className="px-3 py-2 text-right font-mono">{per(budget.contingency)}</td>
            </tr>
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-ink/20 font-semibold">
              <th scope="row" className="px-3 py-2">{t("budget.total")}</th>
              <td className="px-3 py-2 text-right font-mono">{formatINR(budget.total)}</td>
              <td className="px-3 py-2 text-right font-mono">100%</td>
              <td className="px-3 py-2 text-right font-mono">{formatINR(budget.perGuest)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}

"use client";

import { Bot, CloudSun, ListChecks, type LucideIcon } from "lucide-react";
import type { Plan, Risk } from "@/lib/contracts";
import { useLang, useT } from "@/lib/i18n";
import { planText } from "@/lib/client/planText";

const SOURCE: Record<Risk["source"], { icon: LucideIcon; key: "risks.source.rule" | "risks.source.llm" | "risks.source.weather"; cls: string }> = {
  rule: { icon: ListChecks, key: "risks.source.rule", cls: "border-mastermind-ink/40 text-mastermind-ink" },
  llm: { icon: Bot, key: "risks.source.llm", cls: "border-devil-ink/40 text-devil-ink" },
  weather: { icon: CloudSun, key: "risks.source.weather", cls: "border-approved-ink/40 text-approved-ink" },
};

/** Cell tint grows with severity × likelihood; the number and the list carry the meaning. */
const tint = (s: number, l: number) => {
  const v = s * l;
  return v >= 15 ? "bg-devil/30" : v >= 8 ? "bg-workhorse/30" : v >= 4 ? "bg-workhorse/12" : "bg-approved/10";
};

export function RisksTab({ risks, plan }: { risks: Risk[]; plan: Plan | null }) {
  const t = useT();
  const [lang] = useLang();
  if (risks.length === 0) return <p className="text-muted-ink">{t("risks.none")}</p>;
  const sorted = [...risks].sort((a, b) => b.severity * b.likelihood - a.severity * a.likelihood);
  const count = (s: number, l: number) => risks.filter((r) => r.severity === s && r.likelihood === l);

  return (
    <div className="flex flex-col gap-5">
      <figure className="paper-card rounded-2xl p-3">
        <figcaption className="mb-2 text-sm text-ink">
          <span className="font-semibold">{t("risks.matrix")}.</span> <span className="text-muted-ink">{t("risks.matrixDesc")}</span>
        </figcaption>
        <div className="overflow-x-auto">
          <table className="mx-auto border-separate border-spacing-1 text-center text-sm text-ink">
            <thead>
              <tr>
                <th scope="col" className="micro px-1 text-left text-muted-ink">
                  {t("risks.severity")} ↓ / {t("risks.likelihood")} →
                </th>
                {[1, 2, 3, 4, 5].map((l) => (
                  <th key={l} scope="col" className="w-12 font-mono text-xs text-muted-ink">
                    {l}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[5, 4, 3, 2, 1].map((s) => (
                <tr key={s}>
                  <th scope="row" className="font-mono text-xs text-muted-ink">
                    {s}
                  </th>
                  {[1, 2, 3, 4, 5].map((l) => {
                    const here = count(s, l);
                    return (
                      <td key={l} className={`slot h-11 w-12 rounded-lg border border-paper-border font-mono ${tint(s, l)}`} title={here.map((r) => planText(plan, lang, `risks.${r.id}.title`, r.title)).join("\n")}>
                        {here.length > 0 ? here.length : ""}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </figure>

      <ul className="flex flex-col gap-2">
        {sorted.map((r) => {
          const S = SOURCE[r.source];
          return (
            <li key={r.id} className="paper-card rounded-2xl p-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-ink">{planText(plan, lang, `risks.${r.id}.title`, r.title)}</span>
                <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold ${S.cls}`}>
                  <S.icon aria-hidden className="size-3" />
                  {t(S.key)}
                </span>
              </div>
              <p className="mt-1 font-mono text-xs text-muted-ink">
                {planText(plan, lang, `risks.${r.id}.category`, r.category)} · {t("risks.score", { s: r.severity, l: r.likelihood })}
              </p>
              <p className="mt-1 text-sm text-ink">
                <span className="font-semibold">{t("risks.mitigation")}: </span>
                {planText(plan, lang, `risks.${r.id}.mitigation`, r.mitigation)}
              </p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

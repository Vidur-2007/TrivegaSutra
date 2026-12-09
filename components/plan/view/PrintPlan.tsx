"use client";

import type { Plan } from "@/lib/contracts";
import { useLang, useT } from "@/lib/i18n";
import { formatDate, formatINR } from "@/lib/client/format";
import { planText } from "@/lib/client/planText";

/** Print-only rendering of the whole plan (the on-screen tabs show one section at a time). */
export function PrintPlan({ plan }: { plan: Plan }) {
  const t = useT();
  const [lang] = useLang();
  const tx = (path: string, fallback: string) => planText(plan, lang, path, fallback);
  const i = plan.input;
  const title = i.title || i.customType || i.eventType.replace(/_/g, " ");
  const tasks = [...plan.checklist].sort((a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999"));
  const risks = [...plan.risks].sort((a, b) => b.severity * b.likelihood - a.severity * a.likelihood);

  return (
    <article className="print-only print-plan">
      <h1>{title}</h1>
      <p>
        {t("summary.when", { date: formatDate(i.date, lang), start: i.startTime, end: i.endTime })} · {i.city} ·{" "}
        {t("summary.people", { n: i.guests, budget: formatINR(i.budget), total: formatINR(plan.budget.total) })}
      </p>
      <p>
        <strong>{t(`status.${plan.status}`)}</strong> · {t("plan.version", { v: plan.version, score: plan.healthScore })}
      </p>

      <h2>{t("tab.schedule")}</h2>
      <table>
        <thead>
          <tr>
            <th>{t("schedule.time")}</th>
            <th>{t("schedule.item")}</th>
            <th>{t("schedule.space")}</th>
            <th>{t("schedule.owner")}</th>
          </tr>
        </thead>
        <tbody>
          {plan.schedule.map((s) => (
            <tr key={s.id}>
              <td>
                {plan.input.days > 1 ? `${t("schedule.day", { n: s.day })} ` : ""}
                {s.start}–{s.end}
              </td>
              <td>{tx(`schedule.${s.id}.title`, s.title)}</td>
              <td>{tx(`schedule.${s.id}.space`, s.space)}</td>
              <td>{tx(`schedule.${s.id}.ownerRole`, s.ownerRole)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>{t("tab.budget")}</h2>
      <table>
        <thead>
          <tr>
            <th>{t("budget.category")}</th>
            <th>{t("budget.amount")}</th>
          </tr>
        </thead>
        <tbody>
          {plan.budget.lines.map((l) => (
            <tr key={l.id}>
              <td>{tx(`budget.lines.${l.id}.category`, l.category)}</td>
              <td>{formatINR(l.amount)}</td>
            </tr>
          ))}
          <tr>
            <td>{t("budget.contingency")}</td>
            <td>{formatINR(plan.budget.contingency)}</td>
          </tr>
          <tr>
            <th>{t("budget.total")}</th>
            <th>{formatINR(plan.budget.total)}</th>
          </tr>
        </tbody>
      </table>

      <h2>{t("tab.checklist")}</h2>
      <table>
        <tbody>
          {tasks.map((x) => (
            <tr key={x.id}>
              <td>☐</td>
              <td>{tx(`checklist.${x.id}.title`, x.title)}</td>
              <td>{tx(`checklist.${x.id}.ownerRole`, x.ownerRole)}</td>
              <td>{x.dueDate ? formatDate(x.dueDate, lang, { day: "numeric", month: "short" }) : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>{t("tab.risks")}</h2>
      <ul>
        {risks.map((r) => (
          <li key={r.id}>
            <strong>{tx(`risks.${r.id}.title`, r.title)}</strong> ({r.severity}×{r.likelihood}): {tx(`risks.${r.id}.mitigation`, r.mitigation)}
          </li>
        ))}
      </ul>
      <p className="print-foot">{t("print.generated")}</p>
    </article>
  );
}

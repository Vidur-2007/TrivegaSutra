"use client";

import { ArrowRight, Link2 } from "lucide-react";
import type { Diff, Language, Objection, Plan } from "@/lib/contracts";
import { useLang, useT } from "@/lib/i18n";
import { formatINR } from "@/lib/client/format";
import { planText } from "@/lib/client/planText";

/** Renders a before/after value from a Change readably (times, rupees, small objects). */
export function showValue(v: unknown, path: string): string {
  if (v === null || v === undefined) return "—";
  if (typeof v === "number") return /budget|amount|contingency|total/i.test(path) ? formatINR(v) : String(v);
  if (typeof v === "string" || typeof v === "boolean") return String(v);
  if (Array.isArray(v)) return v.map((x) => showValue(x, path)).join(", ");
  if (typeof v === "object") {
    const o = v as Record<string, unknown>;
    if (typeof o.start === "string" && typeof o.end === "string") return `${o.start}–${o.end}${o.title ? ` ${String(o.title)}` : ""}`;
    if (typeof o.title === "string") return o.title;
    return Object.entries(o)
      .slice(0, 4)
      .map(([k, x]) => `${k}: ${showValue(x, k)}`)
      .join(" · ");
  }
  return String(v);
}

/** A readable name for a change path: the item's title or category in the current language. */
export function pathLabel(plan: Plan | null, lang: Language, path: string): string {
  if (!plan) return path;
  const [section, a, b] = path.split(".");
  if (section === "schedule") {
    const it = plan.schedule.find((x) => x.id === a);
    if (it) return planText(plan, lang, `schedule.${it.id}.title`, it.title);
  }
  if (section === "budget" && a === "lines") {
    const l = plan.budget.lines.find((x) => x.id === b);
    if (l) return planText(plan, lang, `budget.lines.${l.id}.category`, l.category);
  }
  if (section === "checklist") {
    const x = plan.checklist.find((y) => y.id === a);
    if (x) return planText(plan, lang, `checklist.${x.id}.title`, x.title);
  }
  return path;
}

export function ChangesTab({ diff, plan, objections }: { diff: Diff | undefined; plan: Plan | null; objections: Objection[] }) {
  const t = useT();
  const [lang] = useLang();
  if (!diff || diff.changes.length === 0) return <p className="text-muted-ink">{t("changes.none")}</p>;
  const byId = new Map(objections.map((o) => [o.id, o]));

  return (
    <section aria-labelledby="changes-title" className="flex flex-col gap-3 text-ink">
      <h4 id="changes-title" className="flex flex-wrap items-baseline gap-2 font-semibold">
        {t("changes.title")} <span className="font-mono text-sm text-muted-ink">{t("changes.from", { a: diff.fromVersion, b: diff.toVersion })}</span>
      </h4>
      <ol className="flex flex-col gap-2">
        {diff.changes.map((c, i) => {
          const o = c.objectionId ? byId.get(c.objectionId) : undefined;
          return (
            <li key={`${c.path}-${i}`} className="paper-card rounded-2xl p-3">
              <p className="text-sm font-semibold text-ink" title={c.path}>
                {pathLabel(plan, lang, c.path)}
              </p>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-sm">
                <span className="sr-only">{t("changes.before")}: </span>
                <span className="rounded-md bg-devil/10 px-2 py-0.5 line-through decoration-devil-ink/60">{showValue(c.before, c.path)}</span>
                <ArrowRight aria-hidden className="size-4 text-muted-ink" />
                <span className="sr-only">{t("changes.after")}: </span>
                <span className="rounded-md bg-approved/12 px-2 py-0.5 font-medium">{showValue(c.after, c.path)}</span>
              </p>
              <p className="mt-1 text-sm">
                <span className="sr-only">{t("changes.reason")}: </span>
                {planText(plan, lang, `diff.${i}.reason`, c.reason)}
              </p>
              {o && (
                <p className="mt-2 flex items-start gap-1.5 border-t border-paper-border pt-2 text-xs text-muted-ink">
                  <Link2 aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                  <span>
                    <span className="font-semibold">{t("changes.resolves")}:</span> {planText(plan, lang, `objections.${o.id}.title`, o.title ?? o.checkId)} ({o.checkId})
                  </span>
                </p>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

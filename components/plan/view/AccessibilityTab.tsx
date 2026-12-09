"use client";

import { CircleCheck, CircleX } from "lucide-react";
import type { Accessibility, Budget, Plan, Quantities, Task } from "@/lib/contracts";
import { useLang, useT } from "@/lib/i18n";
import { formatINR } from "@/lib/client/format";
import { planText } from "@/lib/client/planText";

/** Same keywords the engine's a11y checks use (spec 02 §2.5; B's STATUS). */
const A11Y_WORDS = /ramp|wheelchair|step-free|interpreter|sign language|caption|large print|braille|audio|quiet|sensory|accessib/i;

export function AccessibilityTab({ needs, quantities, tasks, budget, plan }: { needs?: Partial<Accessibility>; quantities?: Quantities; tasks: Task[]; budget?: Budget; plan: Plan | null }) {
  const t = useT();
  const [lang] = useLang();
  const accessTasks = tasks.filter((x) => A11Y_WORDS.test(`${x.title} ${x.category} ${x.rationale}`));
  const accessLines = (budget?.lines ?? []).filter((l) => A11Y_WORDS.test(`${l.category} ${l.rationale}`));
  const a11yChecks = (plan?.reviews.at(-1)?.checks ?? []).filter((c) => c.id.startsWith("a11y."));
  const wheel = needs?.wheelchairUsers ?? 0;
  const stated = needs && (wheel > 0 || needs.hearingSupport || needs.visualSupport || needs.quietRoom || needs.notes);

  return (
    <div className="flex flex-col gap-4 text-ink">
      <section className="paper-card rounded-2xl p-4">
        <h4 className="font-semibold">{t("a11yTab.needs")}</h4>
        {stated ? (
          <ul className="mt-2 flex flex-wrap gap-2 text-sm">
            {wheel > 0 && <li className="rounded-full bg-mastermind/12 px-3 py-1">{t("a11yTab.wheelchair", { n: wheel })}</li>}
            {needs.hearingSupport && <li className="rounded-full bg-mastermind/12 px-3 py-1">{t("a11yTab.hearing")}</li>}
            {needs.visualSupport && <li className="rounded-full bg-mastermind/12 px-3 py-1">{t("a11yTab.visual")}</li>}
            {needs.quietRoom && <li className="rounded-full bg-mastermind/12 px-3 py-1">{t("a11yTab.quiet")}</li>}
            {needs.notes && <li className="rounded-full bg-mastermind/12 px-3 py-1">{needs.notes}</li>}
          </ul>
        ) : (
          <p className="mt-1 text-sm text-muted-ink">{t("a11yTab.none")}</p>
        )}
        {quantities && (
          <p className="mt-3 text-sm">
            <span className="font-semibold">{t("a11yTab.seats")}:</span> <span className="font-mono">{quantities.accessibleSeats}</span> <span className="micro text-muted-ink">· {t("plan.estimate")}</span>
          </p>
        )}
      </section>

      <section className="paper-card rounded-2xl p-4">
        <h4 className="font-semibold">{t("a11yTab.tasks")}</h4>
        {accessTasks.length ? (
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
            {accessTasks.map((x) => (
              <li key={x.id}>{planText(plan, lang, `checklist.${x.id}.title`, x.title)}</li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-sm text-muted-ink">{t("a11yTab.noTasks")}</p>
        )}
      </section>

      {accessLines.length > 0 && (
        <section className="paper-card rounded-2xl p-4">
          <h4 className="font-semibold">{t("a11yTab.budget")}</h4>
          <ul className="mt-2 space-y-1 text-sm">
            {accessLines.map((l) => (
              <li key={l.id} className="flex justify-between gap-3">
                <span>{planText(plan, lang, `budget.lines.${l.id}.category`, l.category)}</span>
                <span className="font-mono">{formatINR(l.amount)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {a11yChecks.length > 0 && (
        <section className="paper-card rounded-2xl p-4">
          <h4 className="font-semibold">{t("a11yTab.checks")}</h4>
          <ul className="mt-2 space-y-1 text-sm">
            {a11yChecks.map((c) => (
              <li key={c.id} className="flex items-start gap-1.5">
                {c.passed ? <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-approved-ink" /> : <CircleX aria-hidden className="mt-0.5 size-4 shrink-0 text-devil-ink" />}
                <span>
                  <span className="sr-only">{c.passed ? t("room.check.passed") : t("room.check.failed")}: </span>
                  {planText(plan, lang, `checks.${c.id}.label`, c.label)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

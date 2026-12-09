"use client";

import { useMemo, useState } from "react";
import { Loader2, OctagonAlert, RefreshCw, ShieldCheck, TriangleAlert } from "lucide-react";
import type { EventInputDraft, Objection, Plan } from "@/lib/contracts";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useLang, useT } from "@/lib/i18n";
import { missingTranslation, planText } from "@/lib/client/planText";
import { useRunStore } from "@/lib/client/runStore";
import { ScheduleTab } from "./ScheduleTab";
import { BudgetTab } from "./BudgetTab";
import { ChecklistTab } from "./ChecklistTab";
import { RisksTab } from "./RisksTab";
import { QuantitiesTab } from "./QuantitiesTab";
import { AccessibilityTab } from "./AccessibilityTab";
import { ChangesTab } from "./ChangesTab";
import { useReplan } from "./useReplan";
import { ExportBar } from "./ExportBar";
import { useAutoTranslate } from "./useAutoTranslate";

const TABS = ["schedule", "budget", "checklist", "risks", "quantities", "accessibility", "changes"] as const;
export type PlanTab = (typeof TABS)[number];

function StatusBanner({ plan, onReplanned }: { plan: Plan; onReplanned: () => void }) {
  const t = useT();
  const [lang] = useLang();
  const { busy, run } = useReplan(onReplanned);
  const s = plan.status;
  const cfg =
    s === "approved"
      ? { icon: ShieldCheck, cls: "border-approved bg-approved/10 text-approved-ink" }
      : s === "approved_with_caveats"
        ? { icon: TriangleAlert, cls: "border-workhorse bg-workhorse/12 text-amber-ink" }
        : { icon: OctagonAlert, cls: "border-devil bg-devil/10 text-devil-ink" };
  const Icon = cfg.icon;
  return (
    <div role="status" className={`flex gap-3 rounded-2xl border border-l-4 p-4 ${cfg.cls}`}>
      <Icon aria-hidden className="mt-0.5 size-6 shrink-0" />
      <div className="min-w-0 text-ink">
        <p className="font-semibold">
          {t(`status.${s}`)} · <span className="font-mono">{t("plan.version", { v: plan.version, score: plan.healthScore })}</span>
        </p>
        <p className="text-sm">{t(`status.${s}.desc`)}</p>
        {plan.options && plan.options.length > 0 && (
          <div className="mt-2">
            <p className="text-sm font-semibold">{t("plan.options")}</p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {plan.options.map((o, i) => {
                const label = planText(plan, lang, `options.${i}.label`, o.label);
                return (
                  <li key={`${i}-${o.label}`}>
                    {o.change ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => o.change && void run(plan, o.change)}
                        className="tap pill inline-flex items-center gap-2 border border-ink/30 bg-ivory px-4 text-left text-sm font-medium text-ink hover:bg-ink hover:text-ivory disabled:opacity-60"
                      >
                        <RefreshCw aria-hidden className={`size-4 shrink-0 ${busy ? "animate-spin" : ""}`} />
                        {t("plan.replanWith", { label })}
                      </button>
                    ) : (
                      <span className="inline-block rounded-full border border-ink/20 px-3 py-2 text-sm">{label}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

/** Every objection raised across review rounds, latest version of each id. */
function allObjections(plan: Plan | null, live: Objection[]): Objection[] {
  const map = new Map<string, Objection>();
  for (const r of plan?.reviews ?? []) for (const o of r.objections) map.set(o.id, o);
  for (const o of live) if (!map.has(o.id)) map.set(o.id, o);
  return [...map.values()];
}

export function PlanView({ input, children }: { input: EventInputDraft | null; children?: React.ReactNode }) {
  const t = useT();
  const [lang] = useLang();
  const plan = useRunStore((s) => s.plan);
  const draft = useRunStore((s) => s.draft);
  const status = useRunStore((s) => s.status);
  const tracked = useRunStore((s) => s.objections);
  const [tab, setTab] = useState<PlanTab>("schedule");
  const trStatus = useAutoTranslate(plan, lang);

  const schedule = plan?.schedule ?? draft.schedule;
  const budget = plan?.budget ?? draft.budget;
  const checklist = plan?.checklist ?? draft.checklist;
  const risks = plan?.risks ?? draft.risks;
  const quantities = plan?.quantities ?? draft.quantities;
  const eventDate = plan?.input.date ?? input?.date;
  const limit = plan?.input.budget ?? input?.budget;
  const guests = plan?.input.guests ?? input?.guests;
  const needs = plan?.input.accessibility ?? input?.accessibility;
  const hasAny = Boolean(schedule || budget || checklist);
  const objections = useMemo(() => allObjections(plan, tracked), [plan, tracked]);

  const empty = <p className="text-muted-ink">{t("plan.empty")}</p>;
  const panel = (k: PlanTab) => ({ value: k, "data-read-aloud": true, "data-active": tab === k });

  return (
    <section aria-labelledby="plan-title" className="flex flex-col gap-4 rounded-[var(--radius-sheet)] bg-ivory p-4 text-ink sm:p-6">
      <div className="flex flex-wrap items-baseline gap-3">
        <h2 id="plan-title" className="font-serif text-3xl text-ink">
          {t("plan.title")}
        </h2>
        {!plan && status === "running" && draft.version > 0 && <span className="micro text-muted-ink">{t("plan.draft", { v: draft.version })}</span>}
        {plan && trStatus === "loading" && (
          <span role="status" className="micro inline-flex items-center gap-1 rounded-full border border-paper-border px-2 py-1 text-muted-ink">
            <Loader2 aria-hidden className="size-3 animate-spin" />
            {t("plan.translating")}
          </span>
        )}
        {plan && trStatus !== "loading" && missingTranslation(plan, lang) && (
          <span className="micro rounded-full border border-paper-border px-2 py-1 text-muted-ink" title={t("plan.englishNote")}>
            {t("plan.english")}
            <span className="sr-only"> · {t("plan.englishNote")}</span>
          </span>
        )}
      </div>
      {plan?.brief.summary && <p className="max-w-prose text-sm text-muted-ink">{planText(plan, lang, "brief.summary", plan.brief.summary)}</p>}

      {plan && <StatusBanner plan={plan} onReplanned={() => setTab("changes")} />}
      {plan && <ExportBar plan={plan} />}

      {!hasAny ? (
        <p className="rounded-2xl border border-dashed border-paper-border p-6 text-muted-ink">{t("plan.empty")}</p>
      ) : (
        <Tabs value={tab} onValueChange={(v) => setTab(v as PlanTab)} className="gap-4">
          <div className="-mx-1 overflow-x-auto px-1 pb-1 [scrollbar-width:thin]">
            <TabsList className="h-auto w-max min-w-full justify-start gap-1 rounded-full bg-paper-border/60 p-1">
              {TABS.map((k) => (
                <TabsTrigger key={k} value={k} className="h-11 min-h-11 flex-none rounded-full px-4 text-sm data-[state=active]:bg-ink data-[state=active]:text-ivory">
                  {t(`tab.${k}`)}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
          <TabsContent {...panel("schedule")}>{schedule ? <ScheduleTab items={schedule} plan={plan} /> : empty}</TabsContent>
          <TabsContent {...panel("budget")}>{budget ? <BudgetTab budget={budget} plan={plan} limit={limit} guests={guests} /> : empty}</TabsContent>
          <TabsContent {...panel("checklist")}>{checklist ? <ChecklistTab tasks={checklist} plan={plan} eventDate={eventDate} /> : empty}</TabsContent>
          <TabsContent {...panel("risks")}>{risks ? <RisksTab risks={risks} plan={plan} /> : empty}</TabsContent>
          <TabsContent {...panel("quantities")}>{quantities ? <QuantitiesTab q={quantities} plan={plan} /> : empty}</TabsContent>
          <TabsContent {...panel("accessibility")}>
            <AccessibilityTab needs={needs} quantities={quantities ?? undefined} tasks={checklist ?? []} budget={budget ?? undefined} plan={plan} />
          </TabsContent>
          <TabsContent {...panel("changes")}>
            <ChangesTab diff={plan?.diff} plan={plan} objections={objections} />
          </TabsContent>
        </Tabs>
      )}
      {children}
    </section>
  );
}

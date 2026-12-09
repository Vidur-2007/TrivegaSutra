"use client";

import { useState } from "react";
import { OctagonAlert, ShieldCheck, TriangleAlert } from "lucide-react";
import type { EventInputDraft, Plan } from "@/lib/contracts";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useLang, useT } from "@/lib/i18n";
import { missingTranslation } from "@/lib/client/planText";
import { useRunStore } from "@/lib/client/runStore";
import { ScheduleTab } from "./ScheduleTab";
import { BudgetTab } from "./BudgetTab";
import { ChecklistTab } from "./ChecklistTab";

function StatusBanner({ plan }: { plan: Plan }) {
  const t = useT();
  const s = plan.status;
  const cfg =
    s === "approved"
      ? { icon: ShieldCheck, cls: "border-approved bg-approved/10 text-approved-ink" }
      : s === "approved_with_caveats"
        ? { icon: TriangleAlert, cls: "border-workhorse bg-workhorse/12 text-amber-ink" }
        : { icon: OctagonAlert, cls: "border-devil bg-devil/10 text-devil-ink" };
  const Icon = cfg.icon;
  return (
    <div role="status" className={`flex gap-3 rounded-2xl border-l-4 border p-4 ${cfg.cls}`}>
      <Icon aria-hidden className="mt-0.5 size-6 shrink-0" />
      <div className="min-w-0 text-ink">
        <p className="font-semibold">
          {t(`status.${s}`)} · <span className="font-mono">{t("plan.version", { v: plan.version, score: plan.healthScore })}</span>
        </p>
        <p className="text-sm">{t(`status.${s}.desc`)}</p>
        {plan.options && plan.options.length > 0 && (
          <div className="mt-2">
            <p className="text-sm font-semibold">{t("plan.options")}</p>
            <ul className="mt-1 list-disc pl-5 text-sm">
              {plan.options.map((o) => (
                <li key={o.label}>{o.label}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

export function PlanView({ input }: { input: EventInputDraft | null }) {
  const t = useT();
  const [lang] = useLang();
  const plan = useRunStore((s) => s.plan);
  const draft = useRunStore((s) => s.draft);
  const status = useRunStore((s) => s.status);
  const [tab, setTab] = useState("schedule");

  const schedule = plan?.schedule ?? draft.schedule;
  const budget = plan?.budget ?? draft.budget;
  const checklist = plan?.checklist ?? draft.checklist;
  const eventDate = plan?.input.date ?? input?.date;
  const limit = plan?.input.budget ?? input?.budget;
  const guests = plan?.input.guests ?? input?.guests;
  const hasAny = Boolean(schedule || budget || checklist);

  return (
    <section aria-labelledby="plan-title" className="flex flex-col gap-4 rounded-[var(--radius-sheet)] bg-ivory p-4 text-ink sm:p-6">
      <div className="flex flex-wrap items-baseline gap-3">
        <h2 id="plan-title" className="font-serif text-3xl text-ink">
          {t("plan.title")}
        </h2>
        {!plan && status === "running" && draft.version > 0 && <span className="micro text-muted-ink">{t("plan.draft", { v: draft.version })}</span>}
        {plan && missingTranslation(plan, lang) && (
          <span className="micro rounded-full border border-paper-border px-2 py-1 text-muted-ink" title={t("plan.englishNote")}>
            {t("plan.english")}
          </span>
        )}
      </div>

      {plan && <StatusBanner plan={plan} />}

      {!hasAny ? (
        <p className="rounded-2xl border border-dashed border-paper-border p-6 text-muted-ink">{t("plan.empty")}</p>
      ) : (
        <Tabs value={tab} onValueChange={setTab} className="gap-4">
          <TabsList className="h-12 w-full justify-start gap-1 rounded-full bg-paper-border/60 p-1">
            {(["schedule", "budget", "checklist"] as const).map((k) => (
              <TabsTrigger key={k} value={k} className="h-full flex-none rounded-full px-4 text-sm data-[state=active]:bg-ink data-[state=active]:text-ivory">
                {t(`tab.${k}`)}
              </TabsTrigger>
            ))}
          </TabsList>
          <TabsContent value="schedule" data-read-aloud data-active={tab === "schedule"}>
            {schedule ? <ScheduleTab items={schedule} plan={plan} /> : <p className="text-muted-ink">{t("plan.empty")}</p>}
          </TabsContent>
          <TabsContent value="budget" data-read-aloud data-active={tab === "budget"}>
            {budget ? <BudgetTab budget={budget} plan={plan} limit={limit} guests={guests} /> : <p className="text-muted-ink">{t("plan.empty")}</p>}
          </TabsContent>
          <TabsContent value="checklist" data-read-aloud data-active={tab === "checklist"}>
            {checklist ? <ChecklistTab tasks={checklist} plan={plan} eventDate={eventDate} /> : <p className="text-muted-ink">{t("plan.empty")}</p>}
          </TabsContent>
        </Tabs>
      )}
    </section>
  );
}

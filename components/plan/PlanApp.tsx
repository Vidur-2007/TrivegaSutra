"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Bot, ClipboardList, PenLine } from "lucide-react";
import { makeSampleInputs, type EventInputDraft } from "@/lib/contracts";
import { fixtureRun } from "@/lib/contracts/fixtures";
import { useHistory } from "@/lib/client/history";
import { onTourAction } from "@/lib/client/tour";
import { useT } from "@/lib/i18n";
import { startPlanRun } from "@/lib/client/run";
import { useRunStore } from "@/lib/client/runStore";
import { health } from "@/lib/client/api";
import { EventForm } from "./EventForm";
import { AgentRoom } from "./room/AgentRoom";
import { PlanView } from "./view/PlanView";
import { WhatIf } from "./view/WhatIf";
import { PrintPlan } from "./view/PrintPlan";
import { RunAnnouncer } from "./room/RunAnnouncer";
import { RecentPlans } from "./RecentPlans";

type MobileTab = "input" | "agents" | "plan";

export function PlanApp() {
  const t = useT();
  const status = useRunStore((s) => s.status);
  const plan = useRunStore((s) => s.plan);
  const [input, setInput] = useState<EventInputDraft | null>(null);
  const [tab, setTab] = useState<MobileTab>("input");

  // Non-blocking health probe (spec 01 §7); the result only informs the console for now.
  useEffect(() => {
    void health();
  }, []);

  const submit = (i: EventInputDraft) => {
    setInput(i);
    setTab("agents");
    window.scrollTo({ top: 0 });
    // Keyboard and screen-reader users land on the Agent Room, which now shows the run.
    requestAnimationFrame(() => document.getElementById("room-title")?.focus({ preventScroll: true }));
    void startPlanRun(i, { onFallback: () => toast.info(t("room.apiFallback")) });
  };

  // Every finished plan (and each what-if version) is kept in this browser's recent plans.
  // The recorded demo plan is not: it is the sample, not the organiser's event.
  const addToHistory = useHistory((s) => s.add);
  useEffect(() => {
    if (status !== "completed" || !plan || plan.id === fixtureRun.plan.id) return;
    if (!useHistory.persist.hasHydrated()) void useHistory.persist.rehydrate();
    addToHistory(plan);
  }, [status, plan, addToHistory]);

  // The guided tour drives this page: play the sample run, then show the room and the plan.
  useEffect(
    () =>
      onTourAction((a) => {
        if (a === "sample") setTab("input");
        if (a === "room") setTab("agents");
        if (a === "plan") setTab("plan");
        if (a === "run") {
          const i = makeSampleInputs().college_fest;
          setInput(i);
          setTab("agents");
          void startPlanRun(i, { demo: true });
        }
      }),
    [],
  );

  const mobile = (k: MobileTab) => (tab === k ? "block" : "hidden");
  const tabs: { k: MobileTab; label: string; icon: typeof Bot }[] = [
    { k: "input", label: t("mobile.input"), icon: PenLine },
    { k: "agents", label: t("mobile.agents"), icon: Bot },
    { k: "plan", label: t("mobile.plan"), icon: ClipboardList },
  ];

  return (
    <div className="mx-auto w-full max-w-7xl px-3 pb-28 pt-6 sm:px-4 lg:pb-12">
      <h1 className="sr-only">{t("nav.plan")}</h1>
      <div className="no-print simple-1col grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-start">
        <div className="flex flex-col gap-6">
          <div className={`${mobile("input")} lg:block`}>
            <EventForm running={status === "running"} onSubmit={submit} />
          </div>
          <div className={`${mobile("input")} lg:block`}>
            <RecentPlans onOpen={() => setTab("plan")} />
          </div>
          <div className={`${mobile("agents")} lg:block`}>
            <AgentRoom onRetry={input ? () => submit(input) : undefined} />
          </div>
        </div>
        <div className={`${mobile("plan")} simple-static lg:sticky lg:top-20 lg:block`}>
          <PlanView input={input}>
            <WhatIf />
          </PlanView>
        </div>
      </div>

      <nav aria-label={t("mobile.nav")} className="no-print dark fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-navy/95 backdrop-blur lg:hidden">
        <ul className="mx-auto grid max-w-md grid-cols-3">
          {tabs.map(({ k, label, icon: Icon }) => (
            <li key={k}>
              <button
                type="button"
                aria-pressed={tab === k}
                onClick={() => setTab(k)}
                className={`flex h-16 w-full flex-col items-center justify-center gap-1 text-xs font-semibold ${tab === k ? "text-workhorse" : "text-ivory/80"}`}
              >
                <Icon aria-hidden className="size-5" />
                {label}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      {plan && <PrintPlan plan={plan} />}
      <RunAnnouncer />
    </div>
  );
}

"use client";

/**
 * Event Intelligence Suite: 24 tools around one plan, in five sections that each hold their own inputs.
 * This shell only chooses the plan (sample or the organiser's own) and the playbook.
 */
import Link from "next/link";
import { useState } from "react";
import type { Plan, Playbook } from "@/lib/contracts";
import { fixtureRun } from "@/lib/contracts/fixtures";
import * as I from "@/lib/intel";
import { useRunStore } from "@/lib/client/runStore";
import { DataSourceBar, type DataSource } from "@/components/site/DataSourceBar";
import { AfterTools } from "./AfterTools";
import { AttendeeTools } from "./AttendeeTools";
import { KnowledgeTools } from "./KnowledgeTools";
import { PrepTools } from "./PrepTools";
import { VendorTools } from "./VendorTools";

const SOURCE_LABELS = {
  sampleNote: "Showing sample data. Try it with a real event of your own.",
  mineNote: "Showing your own plan.",
  useMine: "Use my plan",
  useSample: "Back to sample data",
  tryReal: "Plan a real event",
};

export function Suite({ playbooks }: { playbooks: Partial<Record<string, Playbook>> }) {
  const livePlan = useRunStore((s) => s.plan);
  const [choice, setChoice] = useState<DataSource>("sample");
  const [past, setPast] = useState("");

  // sample data by default; the organiser's own plan only when they ask for it
  const sample = !(choice === "mine" && livePlan);
  const plan: Plan = !sample && livePlan ? livePlan : fixtureRun.plan;
  const pb = playbooks[plan.input.eventType] ?? playbooks.generic;
  if (!pb) return null; // the generic playbook is always bundled

  // ticks and actuals belong to the plan they were entered on, so those sections restart on a switch
  const source = sample ? "sample" : "mine";
  const lessons = I.eventDNA(past).map((d) => `${d.issue}: ${d.fix}`);

  return (
    <div className="mx-auto w-full min-w-0 max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="font-serif text-3xl text-ivory sm:text-4xl">
        Event Intelligence Suite {sample && <span className="ml-2 rounded-full bg-[#F2A33A] px-3 py-1 align-middle font-sans text-sm text-[#1A1A1A]">Sample</span>}
      </h1>
      <p className="mt-2 max-w-3xl text-ivory/90">
        24 event-intelligence tools around one plan. Everything is computed in code from the plan, the playbook (planning estimates) or what you type in. No AI calls and no invented data; assumptions are labelled. For 32 forecasting, queueing, Monte Carlo and risk models, open the <Link className="underline" href="/lab">Data Lab</Link>.
      </p>
      <DataSourceBar source={source} hasMine={livePlan !== null} onChange={setChoice} labels={SOURCE_LABELS} />

      <PrepTools key={`prep-${source}`} plan={plan} pb={pb} />
      <VendorTools plan={plan} pb={pb} />
      <AttendeeTools plan={plan} />
      <KnowledgeTools plan={plan} past={past} onPast={setPast} />
      <AfterTools key={`after-${source}`} plan={plan} pb={pb} lessons={lessons} />
    </div>
  );
}

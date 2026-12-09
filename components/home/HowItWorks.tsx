"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { ExternalLink, Pause, Play } from "lucide-react";
import { useT } from "@/lib/i18n";
import type { DictKey } from "@/lib/i18n/en";
import { useReducedMotion } from "@/components/site/Providers";
import { AGENT_ICON } from "@/components/plan/room/AgentAvatars";
import type { AgentGraphProps, GraphNodeState } from "@/components/plan/room/AgentGraph";

const AgentGraph = dynamic(() => import("@/components/plan/room/AgentGraph"), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse rounded-2xl bg-white/5" />,
});

type S = AgentGraphProps["states"];
const I: GraphNodeState = "idle";
const A: GraphNodeState = "active";
const D: GraphNodeState = "done";
/** A scripted run: brief → drafts → review → send back → fix → approve. */
const PHASES: { s: S; back: boolean; round: number }[] = [
  { s: { mastermind: A, workhorse: I, devil: I, schedule: I, budget: I, checklist: I, risks: I, approved: I }, back: false, round: 1 },
  { s: { mastermind: D, workhorse: A, devil: I, schedule: A, budget: A, checklist: I, risks: I, approved: I }, back: false, round: 1 },
  { s: { mastermind: D, workhorse: A, devil: I, schedule: D, budget: D, checklist: A, risks: A, approved: I }, back: false, round: 1 },
  { s: { mastermind: D, workhorse: D, devil: A, schedule: D, budget: D, checklist: D, risks: D, approved: I }, back: false, round: 1 },
  { s: { mastermind: D, workhorse: I, devil: A, schedule: "failed", budget: "failed", checklist: D, risks: D, approved: I }, back: true, round: 2 },
  { s: { mastermind: D, workhorse: A, devil: I, schedule: A, budget: A, checklist: D, risks: D, approved: I }, back: false, round: 2 },
  { s: { mastermind: D, workhorse: D, devil: A, schedule: D, budget: D, checklist: D, risks: D, approved: I }, back: false, round: 2 },
  { s: { mastermind: D, workhorse: D, devil: D, schedule: D, budget: D, checklist: D, risks: D, approved: D }, back: false, round: 2 },
];

const CHECKS: { group: DictKey; ids: string[] }[] = [
  { group: "how.group.budget", ids: ["budget.sum", "budget.over", "budget.contingency", "budget.negative", "budget.range", "budget.food_realistic"] },
  { group: "how.group.schedule", ids: ["schedule.overlap", "schedule.window", "schedule.setup", "schedule.teardown", "schedule.buffer", "schedule.meal", "schedule.duration"] },
  { group: "how.group.checklist", ids: ["checklist.cycle", "checklist.past_due", "checklist.coverage", "checklist.owner"] },
  { group: "how.group.input", ids: ["input.date_past", "input.capacity"] },
  { group: "how.group.a11y", ids: ["a11y.wheelchair", "a11y.hearing", "a11y.visual", "a11y.quiet"] },
  { group: "how.group.quantities", ids: ["quantities.match"] },
];
/** Severity per check, as in the engine's CHECK_DEFS (a test keeps these in step). */
export const SEVERITY: Record<string, "blocker" | "major" | "minor"> = {
  "budget.sum": "blocker", "budget.over": "blocker", "budget.contingency": "major", "budget.negative": "blocker", "budget.range": "major", "budget.food_realistic": "major",
  "schedule.overlap": "blocker", "schedule.window": "major", "schedule.setup": "major", "schedule.teardown": "minor", "schedule.buffer": "minor", "schedule.meal": "major", "schedule.duration": "major",
  "checklist.cycle": "blocker", "checklist.past_due": "major", "checklist.coverage": "major", "checklist.owner": "minor",
  "input.date_past": "blocker", "input.capacity": "major",
  "a11y.wheelchair": "major", "a11y.hearing": "major", "a11y.visual": "major", "a11y.quiet": "minor",
  "quantities.match": "major",
};
export const CHECK_IDS = CHECKS.flatMap((g) => g.ids);

const SEV_CLS = { blocker: "bg-devil/20 text-devil-light", major: "bg-workhorse/20 text-workhorse", minor: "bg-white/10 text-mist" };
const REPO = "https://github.com/Vidur-2007/TrivegaSutra";

function Pipeline() {
  const t = useT();
  const reduced = useReducedMotion();
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const still = reduced || paused;
  useEffect(() => {
    if (still) return;
    const id = setInterval(() => setI((n) => (n + 1) % (PHASES.length + 2)), 1300);
    return () => clearInterval(id);
  }, [still]);
  // Reduced motion shows the finished run; the two extra ticks hold the approved state.
  const phase = reduced ? PHASES[PHASES.length - 1] : PHASES[Math.min(i, PHASES.length - 1)];
  const labels = useMemo(
    () => ({
      mastermind: t("agent.mastermind"),
      workhorse: t("agent.workhorse"),
      devil: t("agent.devils_advocate"),
      schedule: t("tab.schedule"),
      budget: t("tab.budget"),
      checklist: t("tab.checklist"),
      risks: t("tab.risks"),
      approved: t("room.approved"),
      round: t("room.round", { n: phase.round }),
    }),
    [t, phase.round],
  );
  return (
    <figure className="glass flex flex-col gap-3 rounded-[var(--radius-sheet)] p-4">
      <div className="flex items-center justify-between gap-3">
        <figcaption className="micro text-mist">{t("how.pipeline")}</figcaption>
        {!reduced && (
          <button type="button" onClick={() => setPaused((x) => !x)} aria-pressed={paused} className="tap inline-flex items-center gap-1.5 rounded-full border border-white/15 px-3 text-sm text-ivory hover:bg-white/10">
            {paused ? <Play aria-hidden className="size-4" /> : <Pause aria-hidden className="size-4" />}
            {paused ? t("how.replay") : t("how.pause")}
          </button>
        )}
      </div>
      <div aria-hidden className="fx h-72 sm:h-80">
        <AgentGraph labels={labels} states={phase.s} sendingBack={phase.back} showBackEdge={reduced || phase.round > 1 || phase.back} />
      </div>
      <p className="text-sm text-ivory/85">{t("how.pipeline.alt")}</p>
    </figure>
  );
}

export function HowItWorks() {
  const t = useT();
  const agents = [
    { key: "mastermind" as const, body: t("how.mastermind.body"), tint: "text-mastermind" },
    { key: "workhorse" as const, body: t("how.workhorse.body"), tint: "text-workhorse" },
    { key: "devils_advocate" as const, body: t("how.devil.body"), tint: "text-devil-light" },
  ];
  const h2 = "font-serif text-3xl text-ivory sm:text-4xl";

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-16 px-4 py-14 sm:py-20">
      <header className="max-w-3xl">
        <h1 className="font-serif text-5xl text-ivory sm:text-6xl">{t("how.title")}</h1>
        <p className="mt-6 text-lg text-ivory/90">{t("how.lede")}</p>
      </header>

      <Pipeline />

      <section aria-labelledby="how-agents">
        <h2 id="how-agents" className={h2}>
          {t("how.agents")}
        </h2>
        <ul className="mt-6 grid gap-4 md:grid-cols-3">
          {agents.map(({ key, body, tint }) => {
            const Icon = AGENT_ICON[key];
            return (
              <li key={key} className="glass rounded-[var(--radius-card)] p-5">
                <p className={`flex items-center gap-2 font-semibold ${tint}`}>
                  <Icon aria-hidden className="size-5" /> {t(`agent.${key}`)}
                </p>
                <p className="mt-1 text-sm text-mist">{t(`agent.${key}.role`)}</p>
                <p className="mt-3 text-ivory/90">{body}</p>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="how-checks">
        <h2 id="how-checks" className={h2}>
          {t("how.checks")} <span className="font-mono text-xl text-mist">({CHECK_IDS.length})</span>
        </h2>
        <p className="mt-3 max-w-3xl text-ivory/85">{t("how.checks.desc")}</p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CHECKS.map((g) => (
            <section key={g.group} aria-label={t(g.group)} className="glass rounded-[var(--radius-card)] p-4">
              <h3 className="micro text-mist">{t(g.group)}</h3>
              <ul className="mt-3 flex flex-col gap-2">
                {g.ids.map((id) => (
                  <li key={id} className="flex items-start justify-between gap-3 text-sm text-ivory">
                    <span>{t(`checks.${id}` as DictKey)}</span>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${SEV_CLS[SEVERITY[id]]}`}>{t(`how.severity.${SEVERITY[id]}`)}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </section>

      <section aria-labelledby="how-models">
        <h2 id="how-models" className={h2}>
          {t("how.models")}
        </h2>
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[480px] text-left text-sm text-ivory">
            <thead className="text-mist">
              <tr>
                <th scope="col" className="py-2 pr-4 font-semibold">{t("how.models.role")}</th>
                <th scope="col" className="py-2 pr-4 font-semibold">{t("how.models.primary")}</th>
                <th scope="col" className="py-2 font-semibold">{t("how.models.fallback")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {(
                [
                  [t("agent.mastermind"), "gemini", "groq"],
                  [t("agent.workhorse"), "groq", "gemini"],
                  [t("agent.devils_advocate"), "gemini", "groq"],
                  [t("how.models.parser"), "gemini", "groq"],
                ] as const
              ).map(([role, a, b]) => (
                <tr key={role}>
                  <th scope="row" className="py-2 pr-4 font-medium">{role}</th>
                  <td className="py-2 pr-4">{t(`how.models.${a}`)}</td>
                  <td className="py-2">{t(`how.models.${b}`)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-4 max-w-3xl text-ivory/85">{t("how.models.why")}</p>
      </section>

      <div className="grid gap-8 md:grid-cols-2">
        <section aria-labelledby="how-data">
          <h2 id="how-data" className={h2}>
            {t("how.data")}
          </h2>
          <ul className="mt-4 flex list-disc flex-col gap-2 pl-5 text-ivory/90">
            <li>{t("how.data.weather")}</li>
            <li>{t("how.data.playbooks")}</li>
            <li>{t("how.data.engine")}</li>
          </ul>
        </section>
        <section aria-labelledby="how-notes">
          <h2 id="how-notes" className={h2}>
            {t("how.notes")}
          </h2>
          <ul className="mt-4 flex list-disc flex-col gap-2 pl-5 text-ivory/90">
            <li>{t("how.note.estimates")}</li>
            <li>{t("how.note.free")}</li>
            <li>{t("how.note.replay")}</li>
            <li>{t("how.note.translate")}</li>
          </ul>
        </section>
      </div>

      <section aria-labelledby="how-links">
        <h2 id="how-links" className={h2}>
          {t("how.links")}
        </h2>
        <div className="mt-4 flex flex-wrap gap-3">
          <a href={REPO} target="_blank" rel="noreferrer" className="pill border border-white/20 text-ivory hover:bg-white/8">
            {t("how.link.repo")} <ExternalLink aria-hidden className="size-4" /><span className="sr-only"> {t("a11y.newTab")}</span>
          </a>
          <a href={`${REPO}/blob/main/docs/PROMPT_LOG.md`} target="_blank" rel="noreferrer" className="pill border border-white/20 text-ivory hover:bg-white/8">
            {t("how.link.prompts")} <ExternalLink aria-hidden className="size-4" /><span className="sr-only"> {t("a11y.newTab")}</span>
          </a>
        </div>
      </section>
    </div>
  );
}

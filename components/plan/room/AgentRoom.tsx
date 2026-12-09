"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { AnimatePresence } from "motion/react";
import { History, Square } from "lucide-react";
import { useT } from "@/lib/i18n";
import { failureText } from "@/lib/i18n/failure";
import { useRunStore, sortedObjections, type RunState } from "@/lib/client/runStore";
import { cancelRun } from "@/lib/client/run";
import { formatElapsed } from "@/lib/client/format";
import { AgentAvatars } from "./AgentAvatars";
import { Feed } from "./Feed";
import { HealthScore } from "./HealthScore";
import { ObjectionCard } from "./ObjectionCard";
import type { AgentGraphProps, GraphNodeState } from "./AgentGraph";

const AgentGraph = dynamic(() => import("./AgentGraph"), {
  ssr: false,
  loading: () => <div className="h-[240px] w-full animate-pulse rounded-2xl bg-white/5" />,
});

function Elapsed({ startedAt, finishedAt }: { startedAt: number | null; finishedAt: number | null }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!startedAt || finishedAt) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [startedAt, finishedAt]);
  if (!startedAt) return <>00:00</>;
  return <>{formatElapsed((finishedAt ?? now) - startedAt)}</>;
}

function graphStates(s: RunState): AgentGraphProps["states"] {
  const step = (k: "schedule" | "budget" | "checklist" | "risks"): GraphNodeState => {
    const draft = k === "risks" ? s.draft.risks : k === "schedule" ? s.draft.schedule : k === "budget" ? s.draft.budget : s.draft.checklist;
    const beingFixed = s.sendingBack && s.objections.some((o) => o.step === k && o.status === "open" && o.severity !== "minor");
    if (beingFixed && s.agents.workhorse === "active") return "active";
    if (draft) return "done";
    return s.agents.workhorse === "active" ? "active" : "idle";
  };
  const approved: GraphNodeState =
    s.status === "completed" ? (s.plan?.status === "infeasible" ? "failed" : "done") : "idle";
  return {
    mastermind: s.agents.mastermind,
    workhorse: s.agents.workhorse,
    devil: s.status === "failed" ? "failed" : s.agents.devils_advocate,
    schedule: step("schedule"),
    budget: step("budget"),
    checklist: step("checklist"),
    risks: step("risks"),
    approved,
  };
}

export function AgentRoom({ onRetry }: { onRetry?: () => void } = {}) {
  const t = useT();
  const s = useRunStore();
  const objections = useMemo(() => sortedObjections(s.objections), [s.objections]);
  const lastReview = s.reviews.at(-1) ?? null;
  const running = s.status === "running";

  const stateText = (st: GraphNodeState) => t(st === "active" ? "agent.state.active" : st === "done" ? "agent.state.done" : "agent.state.idle");
  const states = graphStates(s);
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
      round: t("room.round", { n: Math.max(1, s.round + (s.sendingBack ? 1 : 0)) }),
    }),
    [t, s.round, s.sendingBack],
  );

  return (
    <section aria-labelledby="room-title" className="dark flex flex-col gap-4" data-read-aloud>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h2 id="room-title" tabIndex={-1} className="font-serif text-3xl text-ivory outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus)]">
          {t("room.title")}
        </h2>
        {(s.source === "mock" || s.source === "fallback") && (
          <span className="micro rounded-full border border-workhorse/60 px-2.5 py-1 text-workhorse">{t("room.mock")}</span>
        )}
        {s.mode === "replay" && (
          <span className="micro inline-flex items-center gap-1 rounded-full border border-workhorse/60 px-2.5 py-1 text-workhorse">
            <History aria-hidden className="size-3" /> {t("room.replay")}
          </span>
        )}
        <div className="ml-auto flex items-center gap-3 font-mono text-sm text-mist">
          {s.status !== "idle" && <span className="text-ivory">{t("room.round", { n: Math.max(1, s.round + (s.sendingBack ? 1 : 0)) })}</span>}
          <span>
            <span className="sr-only">{t("room.elapsed")}: </span>
            <Elapsed startedAt={s.startedAt} finishedAt={s.finishedAt} />
          </span>
          {running && (
            <button type="button" onClick={cancelRun} className="tap inline-flex items-center gap-1.5 rounded-full border border-white/20 px-3 text-ivory hover:bg-white/10">
              <Square aria-hidden className="size-3.5" /> {t("room.cancel")}
            </button>
          )}
        </div>
      </div>

      {s.source === "fallback" && <p className="rounded-xl border border-workhorse/40 bg-workhorse/10 px-3 py-2 text-sm text-ivory">{t("room.apiFallback")}</p>}

      <AgentAvatars agents={s.agents} />

      {s.status === "idle" ? (
        <p className="glass rounded-2xl p-5 text-ivory/90">{t("room.idle")}</p>
      ) : (
        <>
          <div className="glass overflow-hidden rounded-2xl">
            <div className="simple-hide">
              <AgentGraph labels={labels} states={states} sendingBack={s.sendingBack} showBackEdge={s.reviews.length > 0 && (s.sendingBack || s.reviews.length > 1)} />
            </div>
            <p className="sr-only simple-visible">
              {t("room.graph")}: {t("room.graph.summary", { m: stateText(states.mastermind), w: stateText(states.workhorse), d: stateText(states.devil) })}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
            <HealthScore history={s.health} review={lastReview} />
            <Feed events={s.events} />
          </div>

          {objections.length > 0 && (
            <section aria-labelledby="obj-title">
              <h3 id="obj-title" className="micro mb-2 text-mist">
                {t("room.objections")} · {objections.length}
              </h3>
              <ul className="flex flex-col gap-3 [perspective:800px]">
                <AnimatePresence initial={false}>
                  {objections.map((o) => (
                    <ObjectionCard key={o.id} o={o} />
                  ))}
                </AnimatePresence>
              </ul>
            </section>
          )}

          {s.status === "cancelled" && <p className="text-sm text-mist">{t("room.cancelled")}</p>}
          {s.status === "failed" && s.error && (
            <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-devil bg-devil/10 px-4 py-3 text-sm text-ivory">
              <p className="min-w-0 flex-1">{t("room.failed", { message: failureText(t, s.error.code, s.error.message) })}</p>
              {s.error.recoverable && onRetry && (
                <button type="button" onClick={onRetry} className="tap pill border border-ivory/40 px-4 text-sm font-semibold text-ivory hover:bg-white/10">
                  {t("room.retry")}
                </button>
              )}
            </div>
          )}
          {s.metrics && (
            <p className="font-mono text-xs text-mist">
              {t("room.metrics", { llm: s.metrics.llmCalls, tools: s.metrics.toolCalls, rounds: s.metrics.rounds, fallbacks: s.metrics.fallbacks })}
              {s.metrics.modelsUsed.length > 0 && <> · {t("room.models", { list: s.metrics.modelsUsed.join(", ") })}</>}
            </p>
          )}
        </>
      )}

    </section>
  );
}

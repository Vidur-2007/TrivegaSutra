"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import type { Playbook } from "@/lib/contracts";
import { fixtureRun } from "@/lib/contracts/fixtures";
import { monteCarloBudget, planStats, runStats, sensitivity } from "@/lib/analytics";
import { formatINR, formatNumber } from "@/lib/client/format";
import { useRunStore } from "@/lib/client/runStore";
import { useLang } from "@/lib/i18n";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { insT, type InsKey } from "./strings";

const RUNS = 2000;
const SEED = 20261209;
const pct = (x: number) => `${Math.round(x * 100)} %`;
const th = "py-1 pr-2 text-left font-medium text-muted-ink";
const td = "py-1 pr-2 font-mono";

function Table({ caption, head, rows }: { caption: string; head: string[]; rows: (string | number)[][] }) {
  return (
    <details className="mt-3">
      <summary className="cursor-pointer text-sm underline">{caption}</summary>
      <div className="overflow-x-auto">
        <table className="mt-2 w-full text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead><tr>{head.map((h) => <th key={h} scope="col" className={th}>{h}</th>)}</tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-t border-border">
                {r.map((c, j) => (j === 0 ? <th key={j} scope="row" className="py-1 pr-2 text-left font-normal">{c}</th> : <td key={j} className={td}>{c}</td>))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="min-w-0">
      <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
      <CardContent className="min-w-0">{children}</CardContent>
    </Card>
  );
}

export function Insights({ playbooks }: { playbooks: Partial<Record<string, Playbook>> }) {
  const [lang] = useLang();
  const t = (k: InsKey, p?: Record<string, string | number>) => insT(lang, k, p);
  const livePlan = useRunStore((s) => s.plan);
  const liveEvents = useRunStore((s) => s.events);
  const liveMetrics = useRunStore((s) => s.metrics);
  const [useSample, setUseSample] = useState(false);

  const source = livePlan
    ? { plan: livePlan, events: liveEvents, metrics: liveMetrics ?? livePlan.metrics ?? null, sample: false }
    : useSample
      ? { plan: fixtureRun.plan, events: fixtureRun.events, metrics: fixtureRun.plan.metrics ?? null, sample: true }
      : null;

  const data = useMemo(() => {
    if (!source) return null;
    const pb = (playbooks[source.plan.input.eventType] ?? playbooks.generic) as Playbook;
    return {
      mc: monteCarloBudget(source.plan, pb, RUNS, SEED),
      sens: sensitivity(source.plan, pb),
      ps: planStats(source.plan, pb),
      rs: runStats(source.plan, source.events, source.metrics),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source?.plan, source?.events, source?.metrics, playbooks]);

  if (!source || !data) {
    return (
      <div className="mx-auto w-full min-w-0 max-w-6xl px-4 py-8 sm:px-6">
        <h1 className="font-serif text-3xl text-ivory sm:text-4xl">{t("title")}</h1>
        <Card className="mt-6">
          <CardContent className="space-y-3 pt-6">
            <h2 className="text-lg font-semibold text-ink">{t("emptyTitle")}</h2>
            <p className="text-muted-ink">{t("emptyBody")}</p>
            <div className="flex flex-wrap gap-3">
              <Button asChild className="h-11"><Link href="/plan">{t("goPlan")}</Link></Button>
              <Button variant="outline" className="h-11" onClick={() => setUseSample(true)}>{t("viewSample")}</Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const { plan } = source;
  const { mc, sens, ps, rs } = data;
  const health = plan.healthScore;
  const fitSentence = t("fitWords", { runs: formatNumber(mc.runs), pct: pct(mc.pOverBudget), budget: formatINR(mc.budget) });

  const kpis: { k: InsKey; f: InsKey; v: string; p?: Record<string, string | number> }[] = [
    { k: "kPerGuest", f: "fPerGuest", v: formatINR(ps.perGuest.value) },
    { k: "kOver", f: "fOver", v: pct(mc.pOverBudget), p: { runs: formatNumber(mc.runs) } },
    { k: "kP90", f: "fP90", v: formatINR(mc.p90) },
    { k: "kHealth", f: "fHealth", v: String(health) },
    { k: "kFix", f: "fFix", v: pct(rs.fixRate) },
  ];

  // histogram geometry
  const lo = mc.bins[0]?.from ?? 0;
  const hi = mc.bins[mc.bins.length - 1]?.to ?? 1;
  const span = Math.max(1, Math.max(hi, mc.budget) - Math.min(lo, mc.spendBudget));
  const x0 = Math.min(lo, mc.spendBudget);
  const at = (v: number) => `${((v - x0) / span) * 100}%`;
  const maxCount = Math.max(1, ...mc.bins.map((b) => b.count));

  // tornado geometry
  const tMin = Math.min(sens.base, ...sens.rows.map((r) => r.low));
  const tMax = Math.max(sens.base, ...sens.rows.map((r) => r.high));
  const tAt = (v: number) => ((v - tMin) / Math.max(1, tMax - tMin)) * 100;

  const maxCell = Math.max(1, ...ps.workload.matrix.flat());
  const hPts = rs.health.map((h, i) => `${rs.health.length > 1 ? (i / (rs.health.length - 1)) * 300 : 150},${100 - h.score}`).join(" ");

  return (
    <div className="mx-auto w-full min-w-0 max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="font-serif text-3xl text-ivory sm:text-4xl">
        {t("title")} {source.sample && <span className="ml-2 rounded-full bg-[#F2A33A] px-3 py-1 align-middle font-sans text-sm text-[#1A1A1A]">{t("sample")}</span>}
      </h1>
      <p className="mt-2 max-w-2xl text-ivory/90">{t("intro")}</p>
      {source.sample && <p className="mt-1 text-sm text-mist">{t("sampleNote")}</p>}
      <p className="sr-only" aria-live="polite">{fitSentence}</p>

      <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {kpis.map((x) => (
          <li key={x.k} className="rounded-xl border border-border bg-card p-4">
            <p className="text-sm text-muted-ink">{t(x.k)}</p>
            <p className="mt-1 font-mono text-2xl text-ink">{x.v}</p>
            <Popover>
              <PopoverTrigger className="mt-1 text-xs underline">{t("why")}</PopoverTrigger>
              <PopoverContent className="text-sm">{t(x.f, x.p)}</PopoverContent>
            </Popover>
          </li>
        ))}
      </ul>

      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-2">
        <Section title={t("fitTitle")}>
          <p className="text-ink">{fitSentence}</p>
          <p className="text-sm text-muted-ink">{t("fitSpend", { pct: pct(mc.pOverSpend), spend: formatINR(mc.spendBudget) })}</p>
          <div className="relative mt-4 h-40 w-full" aria-hidden>
            {mc.bins.map((b) => (
              <div
                key={b.from}
                className="absolute bottom-0 bg-[#6E7BFF]"
                style={{ left: at(b.from), width: `calc(${((b.to - b.from) / span) * 100}% - 1px)`, height: `${(b.count / maxCount) * 100}%` }}
              />
            ))}
            <div className="absolute inset-y-0 border-l-2 border-[#E5484D]" style={{ left: at(mc.budget) }} />
            <div className="absolute inset-y-0 border-l-2 border-dashed border-[#F2A33A]" style={{ left: at(mc.spendBudget) }} />
            {([["P10", mc.p10], ["P50", mc.p50], ["P90", mc.p90]] as const).map(([n, v]) => (
              <span key={n} className="absolute -top-1 -translate-x-1/2 font-mono text-[10px] text-ink" style={{ left: at(v) }}>▼{n}</span>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted-ink">
            ▮ {t("count")} · <span className="text-[#B4282D]">│ {t("budgetLine")} {formatINR(mc.budget)}</span> · <span>┆ {t("spendLine")} {formatINR(mc.spendBudget)}</span> · P10 {formatINR(mc.p10)} · P50 {formatINR(mc.p50)} · P90 {formatINR(mc.p90)}
          </p>
          <Table caption={t("fitTitle")} head={[t("range"), t("count")]} rows={mc.bins.map((b) => [`${formatINR(b.from)}–${formatINR(b.to)}`, b.count])} />
        </Section>

        <Section title={t("tornadoTitle")}>
          {sens.rows[0] && <p className="text-ink">{t("tornadoWords", { category: sens.rows[0].category })}</p>}
          <ul className="mt-3 space-y-1.5" aria-hidden>
            {sens.rows.slice(0, 8).map((r) => (
              <li key={r.category} className="grid grid-cols-[7rem_minmax(0,1fr)] items-center gap-2 text-xs">
                <span className="truncate text-ink">{r.category}</span>
                <span className="relative h-4 rounded bg-muted">
                  <span className="absolute inset-y-0 bg-[#2FB67C]" style={{ left: `${tAt(r.low)}%`, width: `${tAt(sens.base) - tAt(r.low)}%` }} />
                  <span className="absolute inset-y-0 bg-[#E5484D]" style={{ left: `${tAt(sens.base)}%`, width: `${tAt(r.high) - tAt(sens.base)}%` }} />
                </span>
              </li>
            ))}
          </ul>
          <Table caption={t("tornadoTitle")} head={[t("category"), t("low"), t("high"), t("swing")]} rows={sens.rows.map((r) => [r.category, formatINR(r.low), formatINR(r.high), formatINR(r.swing)])} />
        </Section>

        <Section title={t("concTitle")}>
          <p className="text-ink">{t("concWords", { pct: pct(ps.concentration.top3Share), hhi: ps.concentration.hhi.toFixed(2) })}</p>
          <div className="mt-3 flex h-6 w-full overflow-hidden rounded" aria-hidden>
            {ps.concentration.shares.map((s, i) => (
              <span key={s.category} title={s.category} style={{ width: `${s.share * 100}%`, background: ["#6E7BFF", "#F2A33A", "#2FB67C", "#E5484D", "#3FA7D6", "#B07CF2", "#D9B44A", "#7C8597"][i % 8] }} />
            ))}
          </div>
          <Table caption={t("concTitle")} head={[t("category"), t("share")]} rows={ps.concentration.shares.map((s) => [s.category, pct(s.share)])} />
          <h3 className="mt-5 text-sm font-semibold text-ink">{t("posTitle")}</h3>
          <p className="text-sm text-muted-ink">{t("posWords", { value: formatINR(ps.perGuest.value), pct: pct(ps.perGuest.percentile / 100), min: formatINR(ps.perGuest.min), max: formatINR(ps.perGuest.max) })}</p>
          <div className="relative mt-2 h-3 w-full rounded bg-gradient-to-r from-[#E5484D] via-[#F2A33A] to-[#2FB67C]" aria-hidden>
            <span className="absolute -top-1 h-5 w-1 -translate-x-1/2 bg-ink" style={{ left: `${ps.perGuest.percentile}%` }} />
          </div>
          <p className="mt-1 flex justify-between font-mono text-xs text-muted-ink"><span>{formatINR(ps.perGuest.min)}</span><span>{formatINR(ps.perGuest.max)}</span></p>
          <h3 className="mt-5 text-sm font-semibold text-ink">{t("utilTitle")}</h3>
          <p className="text-sm text-muted-ink">{t("utilWords", { pct: pct(ps.schedule.utilisation), block: ps.schedule.longest?.title ?? "—", min: ps.schedule.longest?.minutes ?? 0 })}</p>
          {ps.schedule.gaps.length > 0 && <Table caption={t("gaps")} head={["Day", "From", "To", "Min"]} rows={ps.schedule.gaps.map((g) => [g.day, g.from, g.to, g.minutes])} />}
        </Section>

        <Section title={t("workTitle")}>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <caption className="sr-only">{t("workTitle")}</caption>
              <thead>
                <tr><th scope="col" className={th}>{t("week")}</th>{ps.workload.roles.map((r) => <th key={r} scope="col" className={`${th} max-w-[6rem] truncate`}>{r}</th>)}</tr>
              </thead>
              <tbody>
                {ps.workload.weeks.map((w, i) => (
                  <tr key={w}>
                    <th scope="row" className="py-1 pr-2 text-left font-mono font-normal">{w}</th>
                    {ps.workload.matrix[i].map((n, j) => (
                      <td key={j} className="p-0.5">
                        <span className="block rounded py-1 text-center font-mono" style={{ background: n ? `rgba(110,123,255,${0.15 + 0.85 * (n / maxCell)})` : "transparent", color: n / maxCell > 0.5 ? "#fff" : undefined }}>{n || "·"}</span>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <h3 className="mt-5 text-sm font-semibold text-ink">{t("critTitle")}</h3>
          <p className="text-sm text-muted-ink">{t("critWords", { days: ps.critical.lengthDays })}</p>
          <ol className="mt-2 list-decimal space-y-0.5 pl-5 text-sm text-ink">
            {ps.critical.path.map((p) => <li key={p.id}>{p.title} {p.dueDate && <span className="font-mono text-muted-ink">({p.dueDate})</span>}</li>)}
          </ol>
          <Table caption={t("slack")} head={[t("task"), t("slack")]} rows={ps.critical.slack.slice(0, 15).map((s) => [s.title, s.slackDays])} />
        </Section>

        <Section title={t("riskTitle")}>
          <p className="text-ink">{t("riskWords", { pct: pct(ps.risks.mitigatedShare) })}</p>
          <div className="mt-3 grid grid-cols-[auto_repeat(5,minmax(0,1fr))] gap-0.5 text-center text-xs" aria-hidden>
            {[5, 4, 3, 2, 1].map((sev) => (
              <div key={sev} className="contents">
                <span className="pr-1 font-mono text-muted-ink">{sev}</span>
                {[1, 2, 3, 4, 5].map((lik) => {
                  const n = ps.risks.rows.filter((r) => r.severity === sev && r.likelihood === lik).length;
                  const score = sev * lik;
                  return (
                    <span key={lik} className="rounded py-2 font-mono" style={{ background: score >= 15 ? "#F6C9CA" : score >= 8 ? "#FBE3BF" : "#D5F0E3" }}>{n || ""}</span>
                  );
                })}
              </div>
            ))}
          </div>
          <p className="mt-1 text-xs text-muted-ink">↑ {t("severity")} · → {t("likelihood")}</p>
          <Table caption={t("riskTitle")} head={[t("riskTitle"), t("severity"), t("likelihood"), t("score"), t("mitigated")]} rows={ps.risks.rows.map((r) => [r.title, r.severity, r.likelihood, r.score, r.mitigated ? `✓ ${t("yes")}` : `✗ ${t("no")}`])} />
        </Section>

        <Section title={t("agentTitle")}>
          {rs.health.length === 0 && rs.total === 0 ? (
            <p className="text-muted-ink">{t("noRun")}</p>
          ) : (
            <>
              <h3 className="text-sm font-semibold text-ink">{t("healthTraj")}</h3>
              <svg viewBox="-10 -10 320 120" className="mt-2 h-28 w-full" aria-hidden>
                <polyline points={hPts} fill="none" stroke="#6E7BFF" strokeWidth="3" />
                {rs.health.map((h, i) => (
                  <g key={h.round}>
                    <circle cx={rs.health.length > 1 ? (i / (rs.health.length - 1)) * 300 : 150} cy={100 - h.score} r="5" fill="#6E7BFF" />
                    <text x={rs.health.length > 1 ? (i / (rs.health.length - 1)) * 300 : 150} y={100 - h.score - 9} fontSize="11" textAnchor="middle" fill="currentColor">{h.score}</text>
                  </g>
                ))}
              </svg>
              <Table caption={t("healthTraj")} head={[t("round"), t("kHealth")]} rows={rs.health.map((h) => [h.round, h.score])} />
              <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="font-semibold text-ink">{t("bySource")}</p>
                  <p>{t("rule")}: <span className="font-mono">{rs.bySource.rule}</span></p>
                  <p>{t("ai")}: <span className="font-mono">{rs.bySource.llm}</span></p>
                </div>
                <div>
                  <p className="font-semibold text-ink">{t("objections")} / {t("round")}</p>
                  {rs.byRound.map((r) => <p key={r.round}>{t("round")} {r.round}: <span className="font-mono">{r.count}</span></p>)}
                </div>
              </div>
              <Table caption={t("byCategory")} head={[t("category"), t("objections")]} rows={rs.byCategory.map((c) => [c.category, c.count])} />
              <Table caption={t("timeAgent")} head={[t("agent"), t("seconds")]} rows={rs.timePerAgent.map((a) => [a.agent, (a.ms / 1000).toFixed(1)])} />
              <p className="mt-3 text-sm text-muted-ink">{t("models")}: <span className="font-mono">{rs.models.join(", ") || "—"}</span> · {t("fallbacks")}: <span className="font-mono">{rs.fallbacks}</span></p>
            </>
          )}
        </Section>
      </div>

      <Card className="mt-6">
        <CardContent className="pt-2">
          <Accordion type="multiple">
            <AccordionItem value="methods">
              <AccordionTrigger>{t("methods")}</AccordionTrigger>
              <AccordionContent className="space-y-2 text-sm text-ink">
                <p>{t("mMonte", { runs: formatNumber(RUNS), seed: SEED })}</p>
                <p>{t("mNoShow")}</p>
                <p>{t("mSens")}</p>
                <p>{t("mStats")}</p>
                <p>{t("mRun")}</p>
                <p className="font-semibold">{t("mEstimate")}</p>
                <p className="font-mono text-xs">{t("seed")}: {SEED}</p>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </CardContent>
      </Card>
    </div>
  );
}

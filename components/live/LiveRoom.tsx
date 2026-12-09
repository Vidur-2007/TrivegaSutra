"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import type { Plan, Playbook } from "@/lib/contracts";
import { fixtureRun } from "@/lib/contracts/fixtures";
import { applyRecovery, recoveryOptions, type Incident, type ItemStatus, type RecoveryOption, type RecoveryResult } from "@/lib/recovery";
import { formatINR } from "@/lib/client/format";
import { useRunStore } from "@/lib/client/runStore";
import { useLang } from "@/lib/i18n";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { DataSourceBar, type DataSource } from "@/components/site/DataSourceBar";
import { liveT, type LiveKey } from "./strings";

const STATUSES: ItemStatus[] = ["planned", "in_progress", "done", "delayed", "blocked", "cancelled"];
const STATUS_ICON: Record<ItemStatus, string> = { planned: "○", in_progress: "◐", done: "●", delayed: "⏱", blocked: "⛔", cancelled: "✕" };
const VERDICT_ICON = { approved: "✓", caveats: "⚠", rejected: "✗" } as const;
const VERDICT_CLS = { approved: "border-[#2FB67C] text-[#1F7A52]", caveats: "border-[#F2A33A] text-[#8A5A12]", rejected: "border-[#E5484D] text-[#B4282D]" } as const;
const sel = "h-11 w-full rounded-md border border-input bg-background px-3 text-ink";
const label = "mb-1 block text-sm font-medium text-ink";

type Applied = ReturnType<typeof applyRecovery>;

function Node({ children, tone = "default" }: { children: React.ReactNode; tone?: "default" | "hot" }) {
  return <li className={`rounded-lg border px-2 py-1.5 text-xs ${tone === "hot" ? "border-[#E5484D] bg-[#FDECEC] text-[#7A1C1F]" : "border-border bg-background text-ink"}`}>{children}</li>;
}

export function LiveRoom({ playbooks }: { playbooks: Partial<Record<string, Playbook>> }) {
  const [lang] = useLang();
  const t = (k: LiveKey, p?: Record<string, string | number>) => liveT(lang, k, p);
  const ids = useId();
  const livePlan = useRunStore((s) => s.plan);
  const [choice, setChoice] = useState<DataSource>("sample");
  const [working, setWorking] = useState<Plan | null>(null);

  // sample data by default; the organiser's own plan only when they ask for it
  const sample = !(choice === "mine" && livePlan);
  const basePlan = sample ? fixtureRun.plan : livePlan;
  const plan = working ?? basePlan;

  const playbook = plan ? ((playbooks[plan.input.eventType] ?? playbooks.generic) as Playbook) : null;
  const schedule = useMemo(() => (plan ? [...plan.schedule].sort((a, b) => a.day - b.day || a.start.localeCompare(b.start)) : []), [plan]);

  const [now, setNow] = useState("12:30");
  const [statuses, setStatuses] = useState<Record<string, ItemStatus>>({});
  const [itemId, setItemId] = useState("");
  const [kind, setKind] = useState<Incident["kind"]>("delay");
  const [minutes, setMinutes] = useState(45);
  const [note, setNote] = useState("");
  const [result, setResult] = useState<RecoveryResult | null>(null);
  const [incident, setIncident] = useState<Incident | null>(null);
  const [applied, setApplied] = useState<Applied | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  if (!plan || !playbook) return null; // the sample plan and a playbook are always bundled

  const switchSource = (next: DataSource) => {
    // a recovery belongs to the plan it was made on: start fresh on the other plan
    setChoice(next);
    setWorking(null);
    setStatuses({});
    setResult(null);
    setIncident(null);
    setApplied(null);
    setItemId("");
  };

  const target = schedule.find((s) => s.id === itemId) ?? schedule.find((s) => s.kind === "meal") ?? schedule[0];
  const analyse = () => {
    const inc: Incident = { itemId: target.id, kind, minutes: kind === "delay" ? minutes : undefined, now, note: note || undefined };
    setStatuses((s) => ({ ...s, [target.id]: kind === "delay" ? "delayed" : "cancelled" }));
    setIncident(inc);
    setApplied(null);
    setResult(recoveryOptions(plan, inc, playbook, { ...statuses, [target.id]: kind === "delay" ? "delayed" : "cancelled" }));
  };
  const approve = (o: RecoveryOption) => {
    if (!incident) return;
    const out = applyRecovery(plan, o, incident);
    setApplied(out);
    setWorking(out.plan);
    setResult(null);
  };
  const copy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
    } catch {
      setCopied(null);
    }
  };

  const best = result?.options.find((o) => o.recommended);
  const summary = result
    ? best
      ? t("summaryOptions", { n: result.options.length, title: result.impact.target.title, best: best.title })
      : t("summaryNone", { title: result.impact.target.title })
    : applied
      ? t("applied", { v: applied.plan.version })
      : "";

  return (
    <div className="mx-auto w-full min-w-0 max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="font-serif text-3xl text-ivory sm:text-4xl">
        {t("title")} {sample && <span className="ml-2 rounded-full bg-[#F2A33A] px-3 py-1 align-middle font-sans text-sm text-[#1A1A1A]">{t("sample")}</span>}
      </h1>
      <p className="mt-2 max-w-3xl text-ivory/90">{t("intro")}</p>
      <p className="mt-1 text-sm text-mist">
        {plan.input.title ?? plan.input.eventType} · {plan.input.date} · {plan.input.guests} · {t("version", { v: plan.version })}
      </p>
      <DataSourceBar
        source={sample ? "sample" : "mine"}
        hasMine={livePlan !== null}
        onChange={switchSource}
        labels={{ sampleNote: t("sampleNote"), mineNote: t("mineNote"), useMine: t("useMine"), useSample: t("useSample"), tryReal: t("tryReal") }}
      />
      <p className="sr-only" aria-live="polite">{summary}</p>

      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        {/* live board */}
        <Card className="min-w-0">
          <CardHeader><CardTitle>{t("liveTitle")}</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-end gap-3">
              <div>
                <label htmlFor={`${ids}-now`} className={label}>{t("now")}</label>
                <Input id={`${ids}-now`} type="time" value={now} onChange={(e) => e.target.value && setNow(e.target.value)} className="h-11 w-32 font-mono" />
              </div>
            </div>
            <ul className="space-y-1.5">
              {schedule.map((s) => {
                const st = statuses[s.id] ?? (s.end <= now ? "done" : s.start <= now ? "in_progress" : "planned");
                return (
                  <li key={s.id} className={`grid grid-cols-[3.2rem_minmax(0,1fr)_8.5rem] items-center gap-2 rounded-md border border-border p-2 ${applied?.diff.changes.some((c) => c.path.startsWith(`schedule.${s.id}`)) ? "bg-[#FFF6E5]" : ""}`}>
                    <span className="font-mono text-xs text-muted-ink">{s.start}<br />{s.end}</span>
                    <span className="min-w-0 text-sm text-ink">
                      <span className="block truncate font-medium">{s.title}</span>
                      <span className="block truncate text-xs text-muted-ink">{s.space} · {s.ownerRole}</span>
                    </span>
                    <select
                      aria-label={`${t("status")}: ${s.title}`}
                      value={st}
                      onChange={(e) => setStatuses((m) => ({ ...m, [s.id]: e.target.value as ItemStatus }))}
                      className="h-9 rounded-md border border-input bg-background px-1 text-xs text-ink"
                    >
                      {STATUSES.map((x) => <option key={x} value={x}>{STATUS_ICON[x]} {t(`s_${x}` as LiveKey)}</option>)}
                    </select>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>

        <div className="min-w-0 space-y-6">
          {/* incident form */}
          <Card>
            <CardHeader><CardTitle>{t("incidentTitle")}</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor={`${ids}-item`} className={label}>{t("item")}</label>
                <select id={`${ids}-item`} value={target.id} onChange={(e) => setItemId(e.target.value)} className={sel}>
                  {schedule.map((s) => <option key={s.id} value={s.id}>{s.start}–{s.end} · {s.title} ({s.space})</option>)}
                </select>
              </div>
              <fieldset>
                <legend className={label}>{t("kind")}</legend>
                <div className="grid grid-cols-2 gap-2">
                  {(["delay", "cancel"] as const).map((k) => (
                    <label key={k} className={`flex h-11 cursor-pointer items-center justify-center rounded-md border text-sm ${kind === k ? "border-ink bg-ink text-background" : "border-input text-ink"}`}>
                      <input type="radio" name={`${ids}-kind`} value={k} checked={kind === k} onChange={() => setKind(k)} className="sr-only" />
                      {kind === k ? "✓ " : ""}{t(k === "delay" ? "k_delay" : "k_cancel")}
                    </label>
                  ))}
                </div>
              </fieldset>
              {kind === "delay" && (
                <div>
                  <label htmlFor={`${ids}-min`} className={label}>{t("minutes")}</label>
                  <div className="flex gap-2">
                    <Input id={`${ids}-min`} type="number" inputMode="numeric" min={5} max={240} value={minutes} onChange={(e) => setMinutes(Math.min(240, Math.max(5, Math.round(Number(e.target.value) || 5))))} className="h-11 w-24 font-mono" />
                    {[15, 30, 45, 60].map((m) => (
                      <Button key={m} type="button" variant="outline" className="h-11 px-2 text-xs" aria-pressed={minutes === m} onClick={() => setMinutes(m)}>{m}</Button>
                    ))}
                  </div>
                </div>
              )}
              <div className="sm:col-span-2">
                <label htmlFor={`${ids}-note`} className={label}>{t("note")}</label>
                <Input id={`${ids}-note`} value={note} maxLength={300} placeholder={t("notePh")} onChange={(e) => setNote(e.target.value)} className="h-11" />
              </div>
              <Button className="h-12 sm:col-span-2" onClick={analyse}>{t("analyse")}</Button>
            </CardContent>
          </Card>

          {result && (
            <>
              {/* impact */}
              <Card>
                <CardHeader><CardTitle>{t("mastermind")}</CardTitle></CardHeader>
                <CardContent>
                  <h3 className="text-sm font-semibold text-ink">{t("graph")}</h3>
                  <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {([
                      ["incident", [<Node key="i" tone="hot">{result.impact.target.title}: {incident?.kind === "delay" ? `+${incident.minutes} min` : t("k_cancel")}{incident?.note ? ` — ${incident.note}` : ""}</Node>]],
                      ["programme", result.impact.items.map((i) => <Node key={i.id}>{i.title}<span className="block text-[11px] text-muted-ink">{i.reason}</span></Node>)],
                      ["tasks", result.impact.tasks.map((x) => <Node key={x.id}>{x.title}<span className="block text-[11px] text-muted-ink">{x.reason}</span></Node>)],
                      ["people", result.impact.roles.map((r) => <Node key={r}>{r}</Node>)],
                    ] as const).map(([k, nodes], i) => (
                      <section key={k} aria-label={t(k)} className="min-w-0">
                        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-ink">{i > 0 && <span aria-hidden>→ </span>}{t(k)}</p>
                        <ul className="space-y-1.5">{nodes.length ? nodes : <li className="text-xs text-muted-ink">{t("none")}</li>}</ul>
                      </section>
                    ))}
                  </div>
                  <p className="mt-3 text-sm text-ink">{result.impact.overrunMin > 0 ? `⚠ ${t("overrun", { min: result.impact.overrunMin })}` : `✓ ${t("noOverrun")}`}</p>
                  {result.impact.conflicts.length > 0 && <p className="text-sm text-[#B4282D]">⚠ {t("conflicts", { roles: result.impact.conflicts.join(", ") })}</p>}
                </CardContent>
              </Card>

              {/* options + validation */}
              <Card>
                <CardHeader><CardTitle>{t("workhorse")} → {t("devil")}</CardTitle></CardHeader>
                <CardContent>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <caption className="sr-only">{t("workhorse")}</caption>
                      <thead>
                        <tr className="text-left text-muted-ink">
                          {(["option", "cost", "endLater", "moved", "clash", "health", "verdict"] as const).map((h) => <th key={h} scope="col" className="py-1 pr-3 font-medium">{t(h)}</th>)}
                        </tr>
                      </thead>
                      <tbody>
                        {result.options.map((o) => (
                          <tr key={o.id} className="border-t border-border align-top">
                            <th scope="row" className="py-2 pr-3 text-left font-medium text-ink">{o.title}{o.recommended && <span className="ml-1 rounded bg-[#2FB67C] px-1.5 text-[11px] text-white">★ {t("recommended")}</span>}</th>
                            <td className="py-2 pr-3 font-mono">{o.extraCost ? formatINR(o.extraCost) : "₹0"}</td>
                            <td className="py-2 pr-3 font-mono">{t("minUnit", { n: o.endDelayMin })}</td>
                            <td className="py-2 pr-3 font-mono">{o.itemsMoved}</td>
                            <td className="py-2 pr-3 font-mono">{t("minUnit", { n: o.guestClashMin })}</td>
                            <td className="py-2 pr-3 font-mono">{o.healthBefore} → {o.healthAfter}</td>
                            <td className="py-2 pr-3">{VERDICT_ICON[o.verdict]} {t(`v_${o.verdict}` as LiveKey)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <ul className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2">
                    {result.options.map((o) => (
                      <li key={o.id} className={`rounded-xl border-2 bg-card p-4 ${VERDICT_CLS[o.verdict]}`}>
                        <p className="font-semibold">{VERDICT_ICON[o.verdict]} {o.title}</p>
                        <p className="mt-1 text-sm text-ink">{o.summary}</p>
                        {o.costNote && <p className="mt-1 text-xs text-muted-ink">{o.costNote}</p>}
                        {o.hardViolations.map((h) => <p key={h} className="mt-1 text-sm text-[#B4282D]">✗ {t("hard")}: {h}</p>)}
                        {o.newIssues.length > 0 && (
                          <div className="mt-2 text-sm text-ink">
                            <p className="font-medium">{t("newIssues")}:</p>
                            <ul className="list-disc pl-5">{o.newIssues.map((i) => <li key={i.checkId}><span className="font-mono text-xs">{i.checkId}</span> ({i.severity}): {i.evidence}</li>)}</ul>
                          </div>
                        )}
                        <Button className="mt-3 h-11 w-full" disabled={o.verdict === "rejected"} variant={o.recommended ? "default" : "outline"} onClick={() => approve(o)}>
                          {t("approve")}
                        </Button>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </>
          )}

          {applied && (
            <Card>
              <CardHeader><CardTitle>✓ {t("applied", { v: applied.plan.version })}</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <section>
                  <h3 className="text-sm font-semibold text-ink">{t("changes")}</h3>
                  <ul className="mt-1 list-disc pl-5 text-sm text-ink">{applied.diff.changes.map((c, i) => <li key={i}>{c.reason}</li>)}</ul>
                </section>
                <section>
                  <h3 className="text-sm font-semibold text-ink">{t("notify")}</h3>
                  <ul className="mt-2 grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2">
                    {applied.notices.map((n) => {
                      const text = `${plan.input.title ?? "Event"} update for ${n.role}:\n${n.lines.map((l) => `• ${l}`).join("\n")}`;
                      return (
                        <li key={n.role} className="rounded-lg border border-border bg-card p-3">
                          <p className="font-medium text-ink">{n.role}</p>
                          <ul className="mt-1 text-sm text-ink">{n.lines.map((l) => <li key={l}>• {l}</li>)}</ul>
                          <div className="mt-2 flex gap-2">
                            <Button variant="outline" className="h-10" onClick={() => copy(n.role, text)}>{copied === n.role ? `✓ ${t("copied")}` : t("copy")}</Button>
                            <Button asChild variant="outline" className="h-10">
                              <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">{t("whatsapp")}</a>
                            </Button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
                <Button variant="outline" className="h-11" onClick={() => setApplied(null)}>{t("another")}</Button>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <Card className="mt-6">
        <CardContent className="pt-2">
          <Accordion type="multiple">
            <AccordionItem value="methods">
              <AccordionTrigger>{t("methods")}</AccordionTrigger>
              <AccordionContent className="space-y-2 text-sm text-ink">
                <p>{t("m1")}</p>
                <p>{t("m2")}</p>
                <p>{t("m3")}</p>
                <p>{t("m4")}</p>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </CardContent>
      </Card>
    </div>
  );
}

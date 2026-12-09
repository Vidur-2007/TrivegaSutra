"use client";

import Link from "next/link";
import { useDeferredValue, useId, useMemo, useState } from "react";
import { CartesianGrid, Line, LineChart, Pie, PieChart, ReferenceDot, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { EventInput, EventType, Playbook, VenueType } from "@/lib/contracts";
import { budgetCurve, simulate, suggestSavings } from "@/lib/engine";
import { formatINR, formatNumber, groupDigits, todayYmd } from "@/lib/client/format";
import { chartPalette } from "@/lib/client/tokens";
import { useLang } from "@/lib/i18n";
import { useReducedMotion } from "@/components/site/Providers";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { simT, type SimKey } from "./strings";

const EVENT_TYPES: EventType[] = ["college_fest", "workshop", "birthday", "conference", "wedding", "corporate", "custom"];
const VENUES: VenueType[] = ["indoor", "outdoor", "mixed"];
const CURVE_STEPS = [10, 50, 100, 250, 500, 750, 1000, 1500, 2000, 3000];
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number.isFinite(n) ? Math.round(n) : lo));

function addDays(ymd: string, days: number) {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function endTime(hours: number) {
  const end = 9 * 60 + hours * 60;
  return `${String(Math.floor(end / 60)).padStart(2, "0")}:${String(end % 60).padStart(2, "0")}`;
}

export function Simulator({ playbooks }: { playbooks: Partial<Record<string, Playbook>> }) {
  const [lang] = useLang();
  const t = (k: SimKey, p?: Record<string, string | number>) => simT(lang, k, p);
  const reduced = useReducedMotion();
  const ids = useId();

  const [eventType, setEventType] = useState<EventType>("college_fest");
  const [guests, setGuests] = useState(500);
  const [budget, setBudget] = useState(200000);
  const [hours, setHours] = useState(8);
  const [venue, setVenue] = useState<VenueType>("outdoor");
  const [wheelchair, setWheelchair] = useState(4);

  const state = useDeferredValue({ eventType, guests, budget, hours, venue, wheelchair });
  const playbook = (playbooks[state.eventType] ?? playbooks.generic) as Playbook;

  const { input, sim, curve, savings } = useMemo(() => {
    const input: EventInput = {
      eventType: state.eventType,
      date: addDays(todayYmd(), 21),
      startTime: "09:00",
      endTime: endTime(state.hours),
      days: 1,
      budget: state.budget,
      guests: state.guests,
      venueType: state.venue,
      accessibility: { wheelchairUsers: Math.min(state.wheelchair, state.guests), hearingSupport: false, visualSupport: false, quietRoom: false },
      language: "en",
    };
    const sim = simulate(input, playbook);
    const curve = budgetCurve(input, playbook, [...CURVE_STEPS, state.guests]);
    return { input, sim, curve, savings: suggestSavings(sim.budget, input, playbook) };
  }, [state, playbook]);

  const short = Math.max(0, sim.minimumBudget - input.budget);
  const fits = sim.feasible && short === 0;
  const summary = fits
    ? t("summaryFits", { guests: formatNumber(input.guests), budget: formatINR(input.budget), contingency: formatINR(sim.budget.contingency) })
    : t("summaryShort", { guests: formatNumber(input.guests), minimum: formatINR(sim.minimumBudget), budget: formatINR(input.budget), short: formatINR(short) });

  const lines = [...sim.budget.lines].sort((a, b) => b.amount - a.amount);
  const donut = [
    ...lines.map((l, i) => ({ name: l.category, value: l.amount, fill: chartPalette[i % chartPalette.length] })),
    { name: t("contingency"), value: sim.budget.contingency, fill: "#7C8597" },
  ].filter((d) => d.value > 0);
  const pct = (n: number) => (input.budget > 0 ? `${((n / input.budget) * 100).toFixed(1)}%` : "—");
  const current = curve.find((p) => p.guests === input.guests);

  const q = sim.quantities;
  const quantityCards: [SimKey, number][] = [
    ["foodPortions", q.foodPortions],
    ["water", q.waterLitres],
    ["chairs", q.chairs],
    ["volunteers", q.volunteers],
    ["accessibleSeats", q.accessibleSeats],
  ];

  const planHref = `/plan?${new URLSearchParams({ type: eventType, guests: String(guests), budget: String(budget), hours: String(hours), venue }).toString()}`;
  const label = "mb-1 block text-sm font-medium text-ink";

  return (
    <div className="mx-auto w-full min-w-0 max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="font-serif text-3xl text-ivory sm:text-4xl">{t("title")}</h1>
      <p className="mt-2 max-w-2xl text-ivory/90">{t("intro")}</p>

      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
        {/* Controls */}
        <Card>
          <CardContent className="space-y-5 pt-6">
            <div>
              <label htmlFor={`${ids}-type`} className={label}>{t("eventType")}</label>
              <select
                id={`${ids}-type`}
                value={eventType}
                onChange={(e) => setEventType(e.target.value as EventType)}
                className="h-11 w-full rounded-md border border-input bg-background px-3 text-ink"
              >
                {EVENT_TYPES.map((et) => <option key={et} value={et}>{t(et)}</option>)}
              </select>
            </div>

            <div>
              <label htmlFor={`${ids}-guests`} className={label}>{t("guests")}</label>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  aria-labelledby={`${ids}-guests-l`}
                  min={10}
                  max={3000}
                  step={10}
                  value={guests}
                  onChange={(e) => setGuests(clamp(Number(e.target.value), 10, 3000))}
                  className="h-11 min-w-0 flex-1 accent-[#6E7BFF]"
                />
                <span id={`${ids}-guests-l`} className="sr-only">{t("guests")}</span>
                <Input
                  id={`${ids}-guests`}
                  type="number"
                  inputMode="numeric"
                  min={10}
                  max={3000}
                  value={guests}
                  onChange={(e) => setGuests(clamp(Number(e.target.value), 10, 3000))}
                  className="h-11 w-24 font-mono"
                />
              </div>
            </div>

            <div>
              <label htmlFor={`${ids}-budget`} className={label}>{t("budget")}</label>
              <Input
                id={`${ids}-budget`}
                inputMode="numeric"
                value={groupDigits(String(budget))}
                onChange={(e) => setBudget(clamp(Number(e.target.value.replace(/\D/g, "")), 0, 100_000_000))}
                className="h-11 font-mono"
              />
            </div>

            <div>
              <label htmlFor={`${ids}-hours`} className={label}>{t("hours")}: <span className="font-mono">{hours}</span></label>
              <input
                id={`${ids}-hours`}
                type="range"
                min={1}
                max={14}
                value={hours}
                onChange={(e) => setHours(clamp(Number(e.target.value), 1, 14))}
                className="h-11 w-full accent-[#6E7BFF]"
              />
            </div>

            <fieldset>
              <legend className={label}>{t("venue")}</legend>
              <div className="grid grid-cols-3 gap-2">
                {VENUES.map((v) => (
                  <label key={v} className={`flex h-11 cursor-pointer items-center justify-center rounded-md border text-sm ${venue === v ? "border-ink bg-ink text-background" : "border-input"}`}>
                    <input type="radio" name={`${ids}-venue`} value={v} checked={venue === v} onChange={() => setVenue(v)} className="sr-only" />
                    {venue === v ? "✓ " : ""}{t(v)}
                  </label>
                ))}
              </div>
            </fieldset>

            <div>
              <span id={`${ids}-wc`} className={label}>{t("wheelchair")}</span>
              <div className="flex items-center gap-2" role="group" aria-labelledby={`${ids}-wc`}>
                <Button type="button" variant="outline" className="h-11 w-11" aria-label={`${t("less")}: ${t("wheelchair")}`} onClick={() => setWheelchair((w) => Math.max(0, w - 1))}>−</Button>
                <output className="w-12 text-center font-mono text-lg" aria-live="polite">{wheelchair}</output>
                <Button type="button" variant="outline" className="h-11 w-11" aria-label={`${t("more")}: ${t("wheelchair")}`} onClick={() => setWheelchair((w) => Math.min(guests, w + 1))}>+</Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Outputs */}
        <div className="min-w-0 space-y-6">
          <p className="sr-only" aria-live="polite">{summary}</p>

          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-3">
            <Card className={fits ? "border-[#2FB67C]" : "border-[#E5484D]"}>
              <CardContent className="pt-6">
                <p className="text-sm text-muted-ink">{fits ? "✓" : "⚠"} {summary}</p>
                <p className={`mt-1 text-2xl font-semibold ${fits ? "text-[#1F7A52]" : "text-[#B4282D]"}`}>
                  {fits ? t("fits") : t("shortBy", { amount: formatINR(short) })}
                </p>
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
                  <div
                    className={`h-full ${fits ? "bg-[#2FB67C]" : "bg-[#E5484D]"} ${reduced ? "" : "transition-[width] duration-300"}`}
                    style={{ width: `${Math.min(100, sim.minimumBudget > 0 ? (input.budget / sim.minimumBudget) * 100 : 100)}%` }}
                  />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <p className="text-sm text-muted-ink">{t("perGuest")}</p>
                <p className="mt-1 font-mono text-2xl text-ink">{formatINR(sim.perGuest)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <p className="text-sm text-muted-ink">{t("minimum")}</p>
                <p className="mt-1 font-mono text-2xl text-ink">{formatINR(sim.minimumBudget)}</p>
                <p className="text-xs text-muted-ink">{t("estimate")}</p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader><CardTitle>{t("budgetSplit")}</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-[240px_minmax(0,1fr)]">
              <div className="mx-auto h-60 w-full max-w-[240px]" aria-hidden>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={donut} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="96%" paddingAngle={1.5} stroke="#FFFDF8" strokeWidth={2} isAnimationActive={!reduced} />
                    <Tooltip formatter={(v) => formatINR(Number(v))} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <caption className="sr-only">{t("budgetSplit")}</caption>
                  <thead>
                    <tr className="text-left text-muted-ink">
                      <th scope="col" className="py-1 pr-2 font-medium">{t("category")}</th>
                      <th scope="col" className="py-1 pr-2 text-right font-medium">{t("amount")}</th>
                      <th scope="col" className="py-1 text-right font-medium">{t("share")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {donut.map((d) => (
                      <tr key={d.name} className="border-t border-border">
                        <th scope="row" className="py-1.5 pr-2 text-left font-normal">
                          <span className="mr-2 inline-block h-2.5 w-2.5 rounded-sm align-middle" style={{ background: d.fill }} aria-hidden />
                          {d.name}
                        </th>
                        <td className="py-1.5 pr-2 text-right font-mono">{formatINR(d.value)}</td>
                        <td className="py-1.5 text-right font-mono">{pct(d.value)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          <section aria-labelledby={`${ids}-q`}>
            <h2 id={`${ids}-q`} className="mb-3 text-lg font-semibold text-ivory">{t("quantities")}</h2>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {quantityCards.map(([k, v]) => (
                <li key={k} className="rounded-lg border border-border bg-card p-3">
                  <p className="text-sm text-muted-ink">{t(k)}</p>
                  <p className="font-mono text-xl text-ink">{formatNumber(v)}</p>
                  <p className="text-xs text-muted-ink">{t("estimate")}</p>
                </li>
              ))}
            </ul>
          </section>

          <Card>
            <CardHeader><CardTitle>{t("curve")}</CardTitle></CardHeader>
            <CardContent>
              <div className="h-64 w-full" aria-hidden>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={curve} margin={{ left: 8, right: 8, top: 8, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E3DED2" />
                    <XAxis dataKey="guests" type="number" domain={[0, "dataMax"]} tick={{ fontSize: 12 }} />
                    <YAxis tickFormatter={(v) => `₹${Math.round(Number(v) / 100000)}L`} tick={{ fontSize: 12 }} width={48} />
                    <Tooltip formatter={(v) => formatINR(Number(v))} labelFormatter={(g) => `${t("guests")}: ${g}`} />
                    <Line type="monotone" dataKey="minimumBudget" name={t("curveMin")} stroke="#E5484D" strokeWidth={2} dot={false} isAnimationActive={!reduced} />
                    <Line type="monotone" dataKey="typicalBudget" name={t("curveTyp")} stroke="#6E7BFF" strokeWidth={2} strokeDasharray="6 3" dot={false} isAnimationActive={!reduced} />
                    <ReferenceDot x={input.guests} y={input.budget} r={6} fill="#F2A33A" stroke="#1A1A1A" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <p className="mt-2 text-xs text-muted-ink">
                — {t("curveMin")} · - - {t("curveTyp")} · ● {t("you")} ({formatNumber(input.guests)}, {formatINR(input.budget)}) · {t("estimate")}
              </p>
              <details className="mt-3">
                <summary className="cursor-pointer text-sm underline">{t("showTable")}</summary>
                <table className="mt-2 w-full text-sm">
                  <caption className="sr-only">{t("curve")}</caption>
                  <thead>
                    <tr className="text-left text-muted-ink">
                      <th scope="col" className="py-1 font-medium">{t("guests")}</th>
                      <th scope="col" className="py-1 text-right font-medium">{t("curveMin")}</th>
                      <th scope="col" className="py-1 text-right font-medium">{t("curveTyp")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {curve.map((p) => (
                      <tr key={p.guests} className={`border-t border-border ${p === current ? "font-semibold" : ""}`}>
                        <th scope="row" className="py-1 text-left font-mono font-normal">{formatNumber(p.guests)}{p === current ? ` (${t("you")})` : ""}</th>
                        <td className="py-1 text-right font-mono">{formatINR(p.minimumBudget)}</td>
                        <td className="py-1 text-right font-mono">{formatINR(p.typicalBudget)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            </CardContent>
          </Card>

          <section aria-labelledby={`${ids}-s`}>
            <h2 id={`${ids}-s`} className="mb-3 text-lg font-semibold text-ivory">{t("savings")}</h2>
            {savings.length === 0 ? (
              <p className="text-sm text-mist">{t("noSavings")}</p>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {savings.map((s) => (
                  <li key={s.id} className="rounded-lg border border-border bg-card p-4">
                    <p className="font-medium text-ink">{s.category}</p>
                    <p className="font-mono text-lg text-[#1F7A52]">{t("save", { amount: formatINR(s.amount) })}</p>
                    <p className="mt-1 text-sm text-muted-ink">{s.reason}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <Button asChild size="lg" className="h-12 w-full sm:w-auto">
            <Link href={planHref}>{t("planIt")} →</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

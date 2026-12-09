"use client";

/** Suite tools 1–8: before the event. Remounted when the data source changes, so ticks never carry over. */
import { useMemo, useState } from "react";
import type { Plan, Playbook } from "@/lib/contracts";
import { simulate } from "@/lib/engine";
import * as I from "@/lib/intel";
import { formatINR, todayYmd } from "@/lib/client/format";
import { Input } from "@/components/ui/input";
import { ParetoCompare } from "./SuiteExtras";
import { Hint, ScoreRow, Section, Tool, fieldLabel, num } from "./ui";

const READY_AT = 80;
const DEFAULT_WEIGHTS = { cost: 1, time: 1, risk: 1, a11y: 1, budget: 1 };

export function PrepTools({ plan, pb }: { plan: Plan; pb: Playbook }) {
  const [done, setDone] = useState<Set<string>>(new Set());
  const [today, setToday] = useState(todayYmd());
  const [twinGuests, setTwinGuests] = useState(0); // 0 = the plan's own guest count
  const [counters, setCounters] = useState(4);
  const [arrivalWindow, setArrivalWindow] = useState(30);
  const [serviceSec, setServiceSec] = useState(30);
  const [weights, setWeights] = useState<Record<string, number>>(DEFAULT_WEIGHTS);

  const fixed = useMemo(
    () => ({ leaks: I.budgetLeaks(plan), a11y: I.accessibilityIntel(plan), evidence: I.quantityEvidence(plan), crowd: I.crowdBySlot(plan) }),
    [plan],
  );

  const toggleDone = (id: string) =>
    setDone((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const ready = I.readiness(plan, done);
  const auto = I.autopilot(plan, today, done);
  const guests = twinGuests || plan.input.guests;
  const twin = simulate({ ...plan.input, guests, budget: plan.input.budget }, pb);
  const queue = I.checkIn({ guests, arrivalWindowMin: arrivalWindow, counters, serviceSec });
  const obj = I.objectives(plan, weights);
  const peak = fixed.crowd.reduce((m, c) => (c.perSpace > m.perSpace ? c : m), fixed.crowd[0]);

  return (
    <>
      <p className="sr-only" aria-live="polite">
        Readiness {ready.score} of 100. Check-in wait about {queue.waitMin} minutes with {counters} counters.
      </p>
      <Section title="Before the event">
        <Tool n={1} title="Event readiness score" tag="live">
          <p className="font-mono text-4xl">
            {ready.score}
            <span className="text-base text-muted-ink"> / 100</span> {ready.score >= READY_AT ? "✓ Ready" : "⚠ Needs attention"}
          </p>
          {ready.parts.map((p) => (
            <ScoreRow key={p.key} label={p.label} value={p.pct} unit=" %" basis={p.basis} />
          ))}
          <Hint>Tick tasks done in AutoPilot below; the score updates.</Hint>
        </Tool>

        <Tool n={2} title="AutoPilot operations" tag="approval-based">
          <label className={fieldLabel} htmlFor="sx-today">Date to check against</label>
          <Input id="sx-today" type="date" value={today} onChange={(e) => e.target.value && setToday(e.target.value)} className="h-10 w-44" />
          <p className="font-medium">Overdue ({auto.overdue.length})</p>
          <ul className="space-y-1">
            {auto.overdue.slice(0, 6).map((a) => (
              <li key={a.taskId} className="flex items-start gap-2">
                <input type="checkbox" aria-label={`Mark done: ${a.title}`} className="mt-1 h-4 w-4" checked={done.has(a.taskId)} onChange={() => toggleDone(a.taskId)} />
                <span>
                  {a.escalate ? "⛔ Escalate · " : ""}
                  {a.title} — <span className="text-muted-ink">{a.ownerRole}; {a.why}</span>
                </span>
              </li>
            ))}
          </ul>
          {auto.blocked.length > 0 && <p>Blocked by overdue work: {auto.blocked.map((b) => b.title).join("; ")}</p>}
          <p className="font-medium">Next best actions</p>
          <ol className="list-decimal pl-5">
            {auto.next.map((a) => (
              <li key={a.taskId}>
                {a.title} — <span className="text-muted-ink">{a.ownerRole}; {a.why}</span>
              </li>
            ))}
          </ol>
          <Hint>The AI proposes; the organiser confirms. Nothing is sent automatically.</Hint>
        </Tool>

        <Tool n={3} title="Event Twin: change attendance and see the effects">
          <label className={fieldLabel} htmlFor="sx-twin">
            Attendance: <span className="font-mono">{guests}</span>
          </label>
          <input id="sx-twin" type="range" min={10} max={3000} step={10} value={guests} onChange={(e) => setTwinGuests(Number(e.target.value))} className="h-10 w-full accent-[#6E7BFF]" />
          <ul className="grid grid-cols-2 gap-2">
            <li>Food portions: <b className="font-mono">{twin.quantities.foodPortions}</b></li>
            <li>Water: <b className="font-mono">{twin.quantities.waterLitres} L</b></li>
            <li>Chairs: <b className="font-mono">{twin.quantities.chairs}</b></li>
            <li>Volunteers: <b className="font-mono">{twin.quantities.volunteers}</b></li>
            <li>Minimum budget: <b className="font-mono">{formatINR(twin.minimumBudget)}</b></li>
            <li>{twin.feasible ? "✓ Fits the budget" : `⚠ Short by ${formatINR(twin.shortfall)}`}</li>
            <li>Check-in counters needed: <b className="font-mono">{queue.countersNeeded}</b></li>
            <li>Busiest half hour: <b className="font-mono">{peak?.time}</b></li>
          </ul>
          <Hint>Planning estimates from the playbook. A venue map and layout are not modelled yet.</Hint>
        </Tool>

        <Tool n={4} title="CrowdFlow and check-in queue" tag="queueing model">
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className={fieldLabel} htmlFor="sx-c">Counters</label>
              <Input id="sx-c" type="number" min={1} value={counters} onChange={(e) => setCounters(Math.max(1, num(e.target.value, 1)))} className="h-10" />
            </div>
            <div>
              <label className={fieldLabel} htmlFor="sx-w">Arrival window (min)</label>
              <Input id="sx-w" type="number" min={5} value={arrivalWindow} onChange={(e) => setArrivalWindow(Math.max(5, num(e.target.value, 30)))} className="h-10" />
            </div>
            <div>
              <label className={fieldLabel} htmlFor="sx-s">Seconds per guest</label>
              <Input id="sx-s" type="number" min={5} value={serviceSec} onChange={(e) => setServiceSec(Math.max(5, num(e.target.value, 30)))} className="h-10" />
            </div>
          </div>
          <p>
            {queue.perMinute} guests per minute; counters {queue.utilisation} % busy.{" "}
            {queue.peakQueue > 0 ? `⚠ Queue builds to about ${queue.peakQueue} people, about ${queue.waitMin} min wait.` : `✓ Average wait about ${queue.waitMin} min.`} Recommended counters:{" "}
            <b>{queue.countersNeeded}</b>.
          </p>
          <details>
            <summary className="cursor-pointer underline">Guests per active space, every half hour</summary>
            <table className="mt-1 w-full text-xs">
              <thead>
                <tr>
                  <th scope="col" className="text-left">Time</th>
                  <th scope="col" className="text-left">Running</th>
                  <th scope="col" className="text-right">Per space</th>
                </tr>
              </thead>
              <tbody>
                {fixed.crowd.map((c) => (
                  <tr key={c.time} className="border-t border-border">
                    <td className="font-mono">{c.time}</td>
                    <td>{c.active.map((a) => a.space).join(", ") || "—"}</td>
                    <td className="text-right font-mono">{c.perSpace}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
          <Hint>Assumptions: guests arrive evenly over the window; inside, guests split evenly across what is running. Live camera density is not included.</Hint>
        </Tool>

        <Tool n={5} title="Multi-objective optimiser: set your priorities">
          {obj.goals.map((g) => (
            <div key={g.key} className="grid grid-cols-[minmax(0,1fr)_6rem] items-center gap-2">
              <ScoreRow label={g.label} value={g.score} basis={g.basis} />
              <label className="text-xs">
                Weight
                <input type="range" min={0} max={3} step={1} value={weights[g.key]} aria-label={`Weight for ${g.label}`} onChange={(e) => setWeights((w) => ({ ...w, [g.key]: Number(e.target.value) }))} className="w-full accent-[#6E7BFF]" />
              </label>
            </div>
          ))}
          <p className="font-mono text-2xl">
            {obj.total} / 100 <span className="font-sans text-sm text-muted-ink">weighted plan score</span>
          </p>
          <ParetoCompare plan={plan} weights={weights} />
        </Tool>

        <Tool n={6} title="Budget leak detector">
          <ul>
            {fixed.leaks.map((l) => (
              <li key={l.label}>{l.covered ? "✓" : "⚠ Missing:"} {l.label}</li>
            ))}
          </ul>
          <Hint>Looks for each commonly forgotten cost in the budget lines and tasks. It flags gaps; it does not price them.</Hint>
        </Tool>

        <Tool n={7} title="Accessibility intelligence">
          <ul>
            {fixed.a11y.needs.map((need) => (
              <li key={need.need}>
                {need.stated ? (need.covered ? "✓" : "⚠ Stated but not covered:") : "○ Not stated:"} {need.need}
              </li>
            ))}
          </ul>
          {fixed.a11y.unknown.length > 0 && <p>Unknown, please confirm with the venue: {fixed.a11y.unknown.join(", ")}.</p>}
          <Hint>The venue is never assumed to be accessible.</Hint>
        </Tool>

        <Tool n={8} title="Confidence and evidence for each number">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left">
                <th scope="col">Quantity</th>
                <th scope="col">Value</th>
                <th scope="col">Confidence</th>
                <th scope="col">Wrong if</th>
              </tr>
            </thead>
            <tbody>
              {fixed.evidence.map((e) => (
                <tr key={e.label} className="border-t border-border align-top">
                  <th scope="row" className="text-left font-normal">
                    {e.label}
                    <span className="block text-muted-ink">{e.basis}</span>
                  </th>
                  <td className="font-mono">{e.value}</td>
                  <td>
                    {e.confidence}
                    <span className="block text-muted-ink">{e.assumption}</span>
                  </td>
                  <td>{e.wrongIf}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Tool>
      </Section>
    </>
  );
}

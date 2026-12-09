"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import type { Plan, Playbook } from "@/lib/contracts";
import { fixtureRun } from "@/lib/contracts/fixtures";
import { simulate } from "@/lib/engine";
import * as I from "@/lib/intel";
import { formatINR, todayYmd } from "@/lib/client/format";
import { useRunStore } from "@/lib/client/runStore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DataSourceBar, type DataSource } from "@/components/site/DataSourceBar";
import { CheckInDesk, CompanionReminders, DayTimeline, HistoryLessons, ParetoCompare, QuoteReader, VendorEmails } from "./SuiteExtras";

const box = "rounded-xl border border-border bg-card p-4 text-ink";
const lbl = "mb-1 block text-sm font-medium text-ink";
const num = (v: string, d = 0) => (Number.isFinite(Number(v)) && v !== "" ? Number(v) : d);

function F({ n, title, tag, children }: { n: number; title: string; tag?: string; children: ReactNode }) {
  return (
    <details className={box} open={n <= 4}>
      <summary className="cursor-pointer text-base font-semibold">
        <span className="mr-2 font-mono text-xs text-muted-ink">{String(n).padStart(2, "0")}</span>
        {title}
        {tag && <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs font-normal text-muted-ink">{tag}</span>}
      </summary>
      <div className="mt-3 space-y-2 text-sm">{children}</div>
    </details>
  );
}

function Bar({ pct }: { pct: number }) {
  return (
    <span className="mt-1 block h-2 w-full overflow-hidden rounded bg-muted" aria-hidden>
      <span className={`block h-full ${pct >= 80 ? "bg-[#2FB67C]" : pct >= 50 ? "bg-[#F2A33A]" : "bg-[#E5484D]"}`} style={{ width: `${pct}%` }} />
    </span>
  );
}

export function Suite({ playbooks }: { playbooks: Partial<Record<string, Playbook>> }) {
  const livePlan = useRunStore((s) => s.plan);
  const [choice, setChoice] = useState<DataSource>("sample");
  // sample data by default; the organiser's own plan only when they ask for it
  const sample = !(choice === "mine" && livePlan);
  const plan: Plan | null = sample ? fixtureRun.plan : livePlan;

  const [done, setDone] = useState<Set<string>>(new Set());
  const [today, setToday] = useState(todayYmd());
  const [twinGuests, setTwinGuests] = useState(0);
  const [counters, setCounters] = useState(4);
  const [window_, setWindow] = useState(30);
  const [serviceSec, setServiceSec] = useState(30);
  const [weights, setWeights] = useState<Record<string, number>>({ cost: 1, time: 1, risk: 1, a11y: 1, budget: 1 });
  const [vendors, setVendors] = useState<I.Vendor[]>([
    { name: "Vendor A", price: 90000, onTimePct: 70, cancellations: 2, jobs: 12, rating: 3.8 },
    { name: "Vendor B", price: 98000, onTimePct: 97, cancellations: 0, jobs: 15, rating: 4.6 },
  ]);
  const [quoteCat, setQuoteCat] = useState("Catering");
  const [quote, setQuote] = useState(110000);
  const [question, setQuestion] = useState("When is lunch?");
  const [feedback, setFeedback] = useState("");
  const [past, setPast] = useState("");
  const [entity, setEntity] = useState("");
  const [actual, setActual] = useState<I.Actuals>({});

  const pb = plan ? ((playbooks[plan.input.eventType] ?? playbooks.generic) as Playbook) : null;
  const memo = useMemo(() => {
    if (!plan || !pb) return null;
    return { leaks: I.budgetLeaks(plan), a11y: I.accessibilityIntel(plan), evidence: I.quantityEvidence(plan), green: I.sustainability(plan, pb), crowd: I.crowdBySlot(plan) };
  }, [plan, pb]);

  if (!plan || !pb || !memo) return null; // the sample plan and a playbook are always bundled

  const switchSource = (next: DataSource) => {
    // ticks and actuals belong to the plan they were entered on
    setChoice(next);
    setDone(new Set());
    setActual({});
  };

  const ready = I.readiness(plan, done);
  const auto = I.autopilot(plan, today, done);
  const guestsTwin = twinGuests || plan.input.guests;
  const twin = simulate({ ...plan.input, guests: guestsTwin, budget: plan.input.budget }, pb);
  const queue = I.checkIn({ guests: guestsTwin, arrivalWindowMin: window_, counters, serviceSec });
  const obj = I.objectives(plan, weights);
  const vs = I.scoreVendors(vendors);
  const neg = I.negotiate(plan, pb, quoteCat, quote);
  const answers = I.concierge(plan, question);
  const senti = I.sentiment(feedback);
  const dna = I.eventDNA(past);
  const avp = I.actualVsPlanned(plan, actual);
  const report = I.eventReport(plan, actual, dna.map((d) => `${d.issue}: ${d.fix}`));
  const peak = memo.crowd.reduce((m, c) => (c.perSpace > m.perSpace ? c : m), memo.crowd[0]);

  return (
    <div className="mx-auto w-full min-w-0 max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="font-serif text-3xl text-ivory sm:text-4xl">
        Event Intelligence Suite {sample && <span className="ml-2 rounded-full bg-[#F2A33A] px-3 py-1 align-middle font-sans text-sm text-[#1A1A1A]">Sample</span>}
      </h1>
      <p className="mt-2 max-w-3xl text-ivory/90">
        24 event-intelligence tools around one plan. Everything is computed in code from the plan, the playbook (planning estimates) or what you type in. No AI calls and no invented data; assumptions are labelled. For 32 forecasting, queueing, Monte Carlo and risk models, open the <Link className="underline" href="/lab">Data Lab</Link>.
      </p>
      <DataSourceBar
        source={sample ? "sample" : "mine"}
        hasMine={livePlan !== null}
        onChange={switchSource}
        labels={{ sampleNote: "Showing sample data. Try it with a real event of your own.", mineNote: "Showing your own plan.", useMine: "Use my plan", useSample: "Back to sample data", tryReal: "Plan a real event" }}
      />
      <p className="sr-only" aria-live="polite">Readiness {ready.score} of 100. Check-in wait about {queue.waitMin} minutes with {counters} counters.</p>

      <h2 className="mt-8 text-lg font-semibold text-ivory">Before the event</h2>
      <div className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
        <F n={1} title="Event readiness score" tag="live">
          <p className="font-mono text-4xl">{ready.score}<span className="text-base text-muted-ink"> / 100</span> {ready.score >= 80 ? "✓ Ready" : "⚠ Needs attention"}</p>
          {ready.parts.map((p) => (
            <div key={p.key}><p className="flex justify-between"><span>{p.label}</span><span className="font-mono">{p.pct} %</span></p><Bar pct={p.pct} /><p className="text-xs text-muted-ink">{p.basis}</p></div>
          ))}
          <p className="text-xs text-muted-ink">Tick tasks done in AutoPilot below; the score updates.</p>
        </F>

        <F n={2} title="AutoPilot operations" tag="approval-based">
          <label className={lbl} htmlFor="sx-today">Date to check against</label>
          <Input id="sx-today" type="date" value={today} onChange={(e) => e.target.value && setToday(e.target.value)} className="h-10 w-44" />
          <p className="font-medium">Overdue ({auto.overdue.length})</p>
          <ul className="space-y-1">
            {auto.overdue.slice(0, 6).map((a) => (
              <li key={a.taskId} className="flex items-start gap-2">
                <input type="checkbox" aria-label={`Mark done: ${a.title}`} className="mt-1 h-4 w-4" checked={done.has(a.taskId)} onChange={() => setDone((s) => { const n = new Set(s); if (n.has(a.taskId)) n.delete(a.taskId); else n.add(a.taskId); return n; })} />
                <span>{a.escalate ? "⛔ Escalate · " : ""}{a.title} — <span className="text-muted-ink">{a.ownerRole}; {a.why}</span></span>
              </li>
            ))}
          </ul>
          {auto.blocked.length > 0 && <p>Blocked by overdue work: {auto.blocked.map((b) => b.title).join("; ")}</p>}
          <p className="font-medium">Next best actions</p>
          <ol className="list-decimal pl-5">{auto.next.map((a) => <li key={a.taskId}>{a.title} — <span className="text-muted-ink">{a.ownerRole}; {a.why}</span></li>)}</ol>
          <p className="text-xs text-muted-ink">The AI proposes; the organiser confirms. Nothing is sent automatically.</p>
        </F>

        <F n={3} title="Event Twin: change attendance and see the effects">
          <label className={lbl} htmlFor="sx-twin">Attendance: <span className="font-mono">{guestsTwin}</span></label>
          <input id="sx-twin" type="range" min={10} max={3000} step={10} value={guestsTwin} onChange={(e) => setTwinGuests(Number(e.target.value))} className="h-10 w-full accent-[#6E7BFF]" />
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
          <p className="text-xs text-muted-ink">Planning estimates from the playbook. A venue map and layout are not modelled yet.</p>
        </F>

        <F n={4} title="CrowdFlow and check-in queue" tag="queueing model">
          <div className="grid grid-cols-3 gap-2">
            <div><label className={lbl} htmlFor="sx-c">Counters</label><Input id="sx-c" type="number" min={1} value={counters} onChange={(e) => setCounters(Math.max(1, num(e.target.value, 1)))} className="h-10" /></div>
            <div><label className={lbl} htmlFor="sx-w">Arrival window (min)</label><Input id="sx-w" type="number" min={5} value={window_} onChange={(e) => setWindow(Math.max(5, num(e.target.value, 30)))} className="h-10" /></div>
            <div><label className={lbl} htmlFor="sx-s">Seconds per guest</label><Input id="sx-s" type="number" min={5} value={serviceSec} onChange={(e) => setServiceSec(Math.max(5, num(e.target.value, 30)))} className="h-10" /></div>
          </div>
          <p>{queue.perMinute} guests per minute; counters {queue.utilisation} % busy. {queue.peakQueue > 0 ? `⚠ Queue builds to about ${queue.peakQueue} people, about ${queue.waitMin} min wait.` : `✓ Average wait about ${queue.waitMin} min.`} Recommended counters: <b>{queue.countersNeeded}</b>.</p>
          <details><summary className="cursor-pointer underline">Guests per active space, every half hour</summary>
            <table className="mt-1 w-full text-xs"><thead><tr><th scope="col" className="text-left">Time</th><th scope="col" className="text-left">Running</th><th scope="col" className="text-right">Per space</th></tr></thead>
              <tbody>{memo.crowd.map((c) => <tr key={c.time} className="border-t border-border"><td className="font-mono">{c.time}</td><td>{c.active.map((a) => a.space).join(", ") || "—"}</td><td className="text-right font-mono">{c.perSpace}</td></tr>)}</tbody></table>
          </details>
          <p className="text-xs text-muted-ink">Assumptions: guests arrive evenly over the window; inside, guests split evenly across what is running. Live camera density is not included.</p>
        </F>

        <F n={5} title="Multi-objective optimiser: set your priorities">
          {obj.goals.map((g) => (
            <div key={g.key} className="grid grid-cols-[minmax(0,1fr)_6rem] items-center gap-2">
              <div><p className="flex justify-between"><span>{g.label}</span><span className="font-mono">{g.score}</span></p><Bar pct={g.score} /><p className="text-xs text-muted-ink">{g.basis}</p></div>
              <label className="text-xs">Weight<input type="range" min={0} max={3} step={1} value={weights[g.key]} aria-label={`Weight for ${g.label}`} onChange={(e) => setWeights((w) => ({ ...w, [g.key]: Number(e.target.value) }))} className="w-full accent-[#6E7BFF]" /></label>
            </div>
          ))}
          <p className="font-mono text-2xl">{obj.total} / 100 <span className="font-sans text-sm text-muted-ink">weighted plan score</span></p>
          <ParetoCompare plan={plan} weights={weights} />
        </F>

        <F n={6} title="Budget leak detector">
          <ul>{memo.leaks.map((l) => <li key={l.label}>{l.covered ? "✓" : "⚠ Missing:"} {l.label}</li>)}</ul>
          <p className="text-xs text-muted-ink">Looks for each commonly forgotten cost in the budget lines and tasks. It flags gaps; it does not price them.</p>
        </F>

        <F n={7} title="Accessibility intelligence">
          <ul>{memo.a11y.needs.map((n) => <li key={n.need}>{n.stated ? (n.covered ? "✓" : "⚠ Stated but not covered:") : "○ Not stated:"} {n.need}</li>)}</ul>
          {memo.a11y.unknown.length > 0 && <p>Unknown, please confirm with the venue: {memo.a11y.unknown.join(", ")}.</p>}
          <p className="text-xs text-muted-ink">The venue is never assumed to be accessible.</p>
        </F>

        <F n={8} title="Confidence and evidence for each number">
          <table className="w-full text-xs"><thead><tr className="text-left"><th scope="col">Quantity</th><th scope="col">Value</th><th scope="col">Confidence</th><th scope="col">Wrong if</th></tr></thead>
            <tbody>{memo.evidence.map((e) => <tr key={e.label} className="border-t border-border align-top"><th scope="row" className="text-left font-normal">{e.label}<span className="block text-muted-ink">{e.basis}</span></th><td className="font-mono">{e.value}</td><td>{e.confidence}<span className="block text-muted-ink">{e.assumption}</span></td><td>{e.wrongIf}</td></tr>)}</tbody></table>
        </F>
      </div>

      <h2 className="mt-8 text-lg font-semibold text-ivory">Vendors</h2>
      <div className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
        <F n={9} title="Vendor trust and reliability score" tag="your data">
          <table className="w-full text-xs"><thead><tr className="text-left"><th scope="col">Vendor</th><th scope="col">Price ₹</th><th scope="col">On time %</th><th scope="col">Cancels / jobs</th><th scope="col">Rating</th><th scope="col">Score</th></tr></thead>
            <tbody>{vendors.map((v, i) => (
              <tr key={i} className="border-t border-border">
                {(["name", "price", "onTimePct"] as const).map((k) => <td key={k}><input aria-label={`${k} of vendor ${i + 1}`} className="w-full bg-transparent" value={String(v[k])} onChange={(e) => setVendors((a) => a.map((x, j) => (j === i ? { ...x, [k]: k === "name" ? e.target.value : num(e.target.value) } : x)))} /></td>)}
                <td><input aria-label={`cancellations of vendor ${i + 1}`} className="w-8 bg-transparent" value={v.cancellations} onChange={(e) => setVendors((a) => a.map((x, j) => (j === i ? { ...x, cancellations: num(e.target.value) } : x)))} />/{v.jobs}</td>
                <td><input aria-label={`rating of vendor ${i + 1}`} className="w-10 bg-transparent" value={v.rating} onChange={(e) => setVendors((a) => a.map((x, j) => (j === i ? { ...x, rating: num(e.target.value) } : x)))} /></td>
                <td className="font-mono">{vs.find((x) => x.name === v.name)?.score}</td>
              </tr>))}</tbody></table>
          <Button variant="outline" className="h-9" onClick={() => setVendors((a) => [...a, { name: `Vendor ${String.fromCharCode(65 + a.length)}`, price: 0, onTimePct: 90, cancellations: 0, jobs: 1, rating: 4 }])}>Add vendor</Button>
          <p>Best: <b>{vs[0]?.name}</b> (reliability {vs[0]?.reliability} %). Score = 45 % reliability + 25 % rating + 30 % price.</p>
        </F>

        <F n={10} title="Smart vendor negotiator">
          <div className="grid grid-cols-2 gap-2">
            <div><label className={lbl} htmlFor="sx-qc">Category</label><select id="sx-qc" value={quoteCat} onChange={(e) => setQuoteCat(e.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-2">{plan.budget.lines.map((l) => <option key={l.id}>{l.category}</option>)}</select></div>
            <div><label className={lbl} htmlFor="sx-q">Quote (₹)</label><Input id="sx-q" type="number" value={quote} onChange={(e) => setQuote(num(e.target.value))} className="h-10" /></div>
          </div>
          {neg ? (<>
            <p>{neg.abovePct > 0 ? `⚠ ${neg.abovePct} % above target` : "✓ Within target"} · target {formatINR(neg.target)} · maximum {formatINR(neg.max)}</p>
            <p className="rounded-md bg-muted p-2">{neg.message}</p>
            <p className="text-xs text-muted-ink">{neg.basis}.</p>
          </>) : <p>No playbook range for this category.</p>}
          <QuoteReader categories={plan.budget.lines.map((l) => l.category)} onUse={(c, a) => { if (c) setQuoteCat(c); setQuote(a); }} />
        </F>

        <F n={11} title="Smart resource reallocation and live recovery" tag="see /live">
          <p>When a vendor cancels or runs late on the day, the recovery engine finds the affected items, tasks and people, builds options (shift, compress, backup vendor from contingency), checks each with the 24 rule checks, and updates the plan you approve.</p>
          <Button asChild className="h-10"><Link href="/live">Open live recovery</Link></Button>
        </F>
      </div>

      <h2 className="mt-8 text-lg font-semibold text-ivory">Attendees</h2>
      <div className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
        <F n={12} title="AI event concierge (answers from the plan only)">
          <label className={lbl} htmlFor="sx-ask">Ask about the event</label>
          <Input id="sx-ask" value={question} onChange={(e) => setQuestion(e.target.value)} className="h-10" />
          <ul className="list-disc pl-5">{answers.map((a) => <li key={a}>{a}</li>)}</ul>
          <p className="text-xs text-muted-ink">Matches your words against the schedule and quantities, so it cannot make things up.</p>
        </F>

        <F n={13} title="Personalised event companion">
          <p>Each attendee&apos;s day, by space. Share a space&apos;s slots as their personal schedule:</p>
          <ul>{[...new Set(plan.schedule.map((s) => s.space))].map((sp) => <li key={sp}><b>{sp}</b>: {plan.schedule.filter((s) => s.space === sp && s.kind !== "setup" && s.kind !== "teardown").map((s) => `${s.start} ${s.title}`).join(" · ")}</li>)}</ul>
          <CompanionReminders plan={plan} />
          <p className="text-xs text-muted-ink">Reminders work in any calendar app. Navigation inside the venue needs a venue map, which the plan does not have.</p>
        </F>

        <F n={14} title="Attendee sentiment radar" tag="paste feedback">
          <Textarea aria-label="Feedback, one comment per line" placeholder={"One comment per line, e.g.\nLunch queue was too long\nGreat DJ night"} value={feedback} onChange={(e) => setFeedback(e.target.value)} rows={4} />
          {senti.total > 0 && (<>
            <p>{senti.total} comments · {senti.positive} positive · {senti.negative} negative</p>
            <ul>{senti.topics.map((t) => <li key={t.topic}>{t.topic}: {t.mentions} ({t.negative} negative)</li>)}</ul>
            {senti.alerts.map((a) => <p key={a} className="text-[#B4282D]">⚠ {a}</p>)}
          </>)}
          <p className="text-xs text-muted-ink">Keyword-based (English, a few Hindi and Telugu words), not a trained model.</p>
        </F>

        <F n={15} title="Smart check-in" tag="guest codes">
          <CheckInDesk plan={plan} />
          <p className="text-xs text-muted-ink">Counters and expected wait are in CrowdFlow (04).</p>
        </F>
      </div>

      <h2 className="mt-8 text-lg font-semibold text-ivory">Agents and knowledge</h2>
      <div className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
        <F n={16} title="Agent debate timeline">
          <ol className="space-y-1">{plan.reviews.map((r) => <li key={r.round}><b>Round {r.round}</b> · health {r.healthScore} · Devil&apos;s Advocate raised {r.objections.length}{r.objections.length ? `: ${r.objections.map((o) => `${o.title ?? o.checkId} (${o.status})`).join("; ")}` : ""}</li>)}</ol>
          <p className="text-xs text-muted-ink">Full charts in <Link className="underline" href="/insights">Insights</Link>.</p>
        </F>

        <F n={17} title="Event memory graph">
          <label className={lbl} htmlFor="sx-ent">Pick a task or programme item</label>
          <select id="sx-ent" value={entity} onChange={(e) => setEntity(e.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-2">
            <option value="">—</option>
            {plan.schedule.map((s) => <option key={s.id} value={s.id}>Programme: {s.title}</option>)}
            {plan.checklist.map((t) => <option key={t.id} value={t.id}>Task: {t.title}</option>)}
          </select>
          {entity && <ul className="list-disc pl-5">{I.relatedEntities(plan, entity).map((r) => <li key={r}>{r}</li>)}</ul>}
        </F>

        <F n={18} title="Event DNA: learn from past events" tag="paste notes">
          <Textarea aria-label="Notes from a past event" placeholder="e.g. Registration took 20 minutes; food ran out at 2 pm" value={past} onChange={(e) => setPast(e.target.value)} rows={3} />
          {dna.map((d) => <p key={d.issue}>⚠ <b>{d.issue}</b> → {d.fix}</p>)}
          <p className="text-xs text-muted-ink">Pattern-matched lessons from your notes.</p>
          <HistoryLessons />
        </F>

        <F n={19} title="Research, tools and integrations">
          <ul className="list-disc pl-5">
            <li>Research: the plan already checks the real Open-Meteo forecast for outdoor events and retrieves playbooks and guides with sources.</li>
            <li>Tools: calendar (.ics), spreadsheet (CSV), PDF and WhatsApp share are built in, and vendor emails below. You send every email yourself; nothing is sent or booked automatically.</li>
          </ul>
          <VendorEmails plan={plan} />
        </F>
      </div>

      <h2 className="mt-8 text-lg font-semibold text-ivory">After the event</h2>
      <div className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
        <F n={20} title="Actual vs planned" tag="your data">
          <div className="grid grid-cols-2 gap-2">
            {([["spend", "Actual spend (₹)"], ["attendance", "Actual attendance"], ["startDelayMin", "Start delay (min)"], ["leftoverPortions", "Leftover portions"]] as const).map(([k, l]) => (
              <div key={k}><label className={lbl} htmlFor={`sx-${k}`}>{l}</label><Input id={`sx-${k}`} type="number" value={actual[k] ?? ""} onChange={(e) => setActual((a) => ({ ...a, [k]: e.target.value === "" ? undefined : num(e.target.value) }))} className="h-10" /></div>
            ))}
          </div>
          <table className="w-full text-xs"><thead><tr className="text-left"><th scope="col">Metric</th><th scope="col">Planned</th><th scope="col">Actual</th><th scope="col">Change</th></tr></thead>
            <tbody>{avp.map((r) => <tr key={r.metric} className="border-t border-border"><th scope="row" className="text-left font-normal">{r.metric}</th><td className="font-mono">{r.fmt(r.planned)}</td><td className="font-mono">{r.actual === undefined ? "—" : r.fmt(r.actual)}</td><td className="font-mono">{r.deltaPct === null ? "—" : `${r.deltaPct > 0 ? "+" : ""}${r.deltaPct} %`}</td></tr>)}</tbody></table>
        </F>

        <F n={21} title="Event report generator">
          <Button variant="outline" className="h-10" onClick={() => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([report], { type: "text/markdown" })); a.download = "event-report.md"; a.click(); }}>Download report (.md)</Button>
          <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded bg-muted p-2 text-xs">{report}</pre>
        </F>

        <F n={22} title="Carbon and sustainability">
          <ul>{memo.green.map((g) => <li key={g.label}><b>{g.label}:</b> {g.value}. {g.tip}</li>)}</ul>
          <p className="text-xs text-muted-ink">From the plan&apos;s quantities. CO₂ figures need emission factors we have not sourced, so none are shown.</p>
        </F>

        <F n={23} title="Event replay: the day, planned vs actual">
          <DayTimeline plan={plan} />
          <p className="text-xs text-muted-ink">The Agent Room replays the planning run step by step, and each recovery on <Link className="underline" href="/live">/live</Link> is kept as a new plan version with its diff.</p>
        </F>

        <F n={24} title="Recovery from disruptions" tag="see /live">
          <p>Covered by live recovery (11): impact graph, validated options, approval and owner notices.</p>
        </F>
      </div>
    </div>
  );
}

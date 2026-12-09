"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import type { Plan, Playbook } from "@/lib/contracts";
import { fixtureRun } from "@/lib/contracts/fixtures";
import * as D from "@/lib/datasci";
import { formatINR, todayYmd } from "@/lib/client/format";
import { useRunStore } from "@/lib/client/runStore";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DataSourceBar, type DataSource } from "@/components/site/DataSourceBar";

const box = "rounded-xl border border-border bg-card p-4 text-ink";
const lbl = "block text-xs font-medium text-muted-ink";
const n = (v: string, d = 0) => (v !== "" && Number.isFinite(Number(v)) ? Number(v) : d);
const pct = (p: number) => `${Math.round(p * 100)}%`;

function F({ id, title, model, children }: { id: number; title: string; model: string; children: ReactNode }) {
  return (
    <details id={`lab-${id}`} className={box} open={id <= 2 || id === 6 || id === 13 || id === 30}>
      <summary className="cursor-pointer text-base font-semibold">
        <span className="mr-2 font-mono text-xs text-muted-ink">{String(id).padStart(2, "0")}</span>
        {title}
        <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs font-normal text-muted-ink">{model}</span>
      </summary>
      <div className="mt-3 space-y-2 text-sm">{children}</div>
    </details>
  );
}
function Num({ label, value, set, step = 1 }: { label: string; value: number; set: (v: number) => void; step?: number }) {
  return (
    <label className="flex flex-col gap-1">
      <span className={lbl}>{label}</span>
      <Input type="number" step={step} value={value} onChange={(e) => set(n(e.target.value, value))} className="h-9 w-full" />
    </label>
  );
}
const Grid = ({ children }: { children: ReactNode }) => <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{children}</div>;
const Big = ({ children }: { children: ReactNode }) => <p className="font-mono text-2xl">{children}</p>;
const Note = ({ children }: { children: ReactNode }) => <p className="text-xs text-muted-ink">{children}</p>;
const Sample = () => <Note>Sample input: replace it with your own numbers.</Note>;
function Bar({ v, max = 100 }: { v: number; max?: number }) {
  const w = Math.min(100, (v / max) * 100);
  return <span className="mt-1 block h-2 w-full overflow-hidden rounded bg-muted" aria-hidden><span className={`block h-full ${w >= 90 ? "bg-[#E5484D]" : w >= 60 ? "bg-[#F2A33A]" : "bg-[#2FB67C]"}`} style={{ width: `${w}%` }} /></span>;
}
function Table({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead><tr>{head.map((h) => <th key={h} className="border-b border-border py-1 pr-2 font-medium text-muted-ink">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className="border-b border-border/50 py-1 pr-2">{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

const GROUPS = [
  ["Attendance & demand", 1],
  ["Crowd, queue & venue", 6],
  ["Budget & finance", 11],
  ["Vendors & logistics", 17],
  ["Attendee behaviour & engagement", 22],
  ["Risk & operations", 28],
] as const;

export function Lab({ playbooks }: { playbooks: Partial<Record<string, Playbook>> }) {
  const live = useRunStore((s) => s.plan);
  const [choice, setChoice] = useState<DataSource>("sample");
  const sample = !(choice === "mine" && live);
  const plan: Plan = sample ? fixtureRun.plan : live!;
  const pb = (playbooks[plan.input.eventType] ?? playbooks.generic) as Playbook;
  const g = plan.input.guests;

  // inputs (sample values, editable)
  const [reg, setReg] = useState(Math.round(g * 1.15));
  const [hist, setHist] = useState("0.12, 0.18, 0.15");
  const [daily, setDaily] = useState("8, 12, 10, 15, 34, 14, 11, 9, 13");
  const [channels, setChannels] = useState("Instagram 64, WhatsApp 41, Posters 12, Email 9");
  const [promo, setPromo] = useState(true);
  const [open, setOpen] = useState(plan.input.eventType === "college_fest");
  const [arr, setArr] = useState(6), [svc, setSvc] = useState(0.75), [srv, setSrv] = useState(5), [target, setTarget] = useState(5);
  const [cap, setCap] = useState(Math.round(g * 0.6));
  const [from, setFrom] = useState(0);
  const [gates, setGates] = useState(2), [gateRate, setGateRate] = useState(12), [win, setWin] = useState(45);
  const [exp, setExp] = useState("Sound 18000\nDecor 22000\nSound 18000\nPrinting 6000\nStage 95000");
  const [spentPct, setSpentPct] = useState(40);
  const [ticket, setTicket] = useState(150), [spons, setSpons] = useState(60000), [sponsP, setSponsP] = useState(0.7), [stalls, setStalls] = useState(10), [stallFee, setStallFee] = useState(3000), [disc, setDisc] = useState(10), [sold, setSold] = useState(120), [perDay, setPerDay] = useState(25);
  const [quote, setQuote] = useState(Math.round(g * 260)), [unitLo, setUnitLo] = useState(180), [unitHi, setUnitHi] = useState(280);
  const [delays, setDelays] = useState("0, 1, 0, 2, 4, 1, 0, 3");
  const [buffer, setBuffer] = useState(8), [perHead, setPerHead] = useState(1);
  const [vols, setVols] = useState("Asha: activity, setup 08:00-14:00\nRavi: meal 09:00-18:00\nMeena: ceremony, activity 10:00-18:00\nKiran: setup, teardown 07:00-20:00");
  const [sat, setSat] = useState({ sessionRating: 4, foodRating: 3, comfort: 3.5, queueMin: 12, delayMin: 15 });
  const [fb, setFb] = useState("10:05 great opening, loved the band\n10:40 registration queue too long\n12:50 food was tasty\n13:15 lunch queue long and food ran out\n13:30 bad delay on stage\n15:10 workshop was helpful\n16:20 sound was too loud");
  const [journeys, setJourneys] = useState("4 1 0 0 2\n5 0 0 1 1\n0 1 3 0 2\n0 0 4 1 1\n0 2 0 4 3\n1 0 0 5 2");
  const [task, setTask] = useState(plan.checklist.find((t) => plan.checklist.some((x) => x.dependsOn.includes(t.id)))?.id ?? plan.checklist[0]?.id ?? "");
  const [slip, setSlip] = useState(3);
  const [today, setToday] = useState(todayYmd());
  const [rain, setRain] = useState(40);
  const [inc, setInc] = useState("10:05 Sound: mic failed at opening\n10:20 Sound: speaker crackling\n13:10 Food: counter ran out of plates\n13:25 Food: queue blocked exit\n18:40 Exit: gate jam");

  const switchSource = (next: DataSource) => setChoice(next);

  const att = D.attendance(reg, D.parseNums(hist).map((x) => (x > 1 ? x / 100 : x)), plan.input.eventType);
  const vel = D.velocity(D.parseNums(daily), plan.input.venueCapacity ?? reg, Object.fromEntries(channels.split(",").map((c) => c.trim().match(/^(.*?)\s+(\d+)$/)).filter((m): m is RegExpMatchArray => !!m).map((m) => [m[1], Number(m[2])])));
  const ns = D.noShowRisk([
    { label: "Paid, reminded", registered: Math.round(reg * 0.5), paid: true, reminded: true, daysAhead: 14 },
    { label: "Free, reminded", registered: Math.round(reg * 0.3), paid: false, reminded: true, daysAhead: 21 },
    { label: "Free, no reminder", registered: reg - Math.round(reg * 0.5) - Math.round(reg * 0.3), paid: false, reminded: false, daysAhead: 30 },
  ]);
  const sd = D.sessionDemand(plan, att.expected, {}, {});
  const walk = D.walkIns(plan.input.eventType, reg, promo, open);
  const q = D.queue(arr, svc, srv, target);
  const dens = useMemo(() => D.densityGrid(plan, att.expected, Object.fromEntries([...new Set(plan.schedule.map((s) => s.space))].map((z) => [z, cap]))), [plan, att.expected, cap]);
  const mv = D.movement(att.expected, from, 3);
  const gate = D.gateLoad(att.expected + walk.mid, win, gates, gateRate);
  const expenses: D.Expense[] = exp.split("\n").map((l) => l.trim().match(/^(.*?)\s+(\d+)$/)).filter((m): m is RegExpMatchArray => !!m).map((m) => ({ category: m[1], amount: Number(m[2]) }));
  const anom = D.anomalies(plan, pb, expenses);
  const spent = Object.fromEntries(plan.budget.lines.map((l, i) => [l.category, Math.round(l.amount * (spentPct / 100) * (i === 0 ? 1.25 : 1))]));
  const fc = D.finalCost(plan, spent, spentPct);
  const br = useMemo(() => D.budgetRisk(plan, pb, { cateringPct: [5, 12], overtimeP: 0.3, overtimeCost: Math.round(plan.input.budget * 0.03), transportP: 0.2, transportCost: Math.round(plan.input.budget * 0.02) }), [plan, pb]);
  const bm = D.benchmark(quote, g, unitLo, unitHi);
  const rv: D.Revenue = { ticket, sponsors: [{ amount: spons, p: sponsP }], stalls, stallFee, perHeadFnB: 0, discountPct: disc };
  const rev = D.revenue(att, rv);
  const be = D.breakEven(plan.budget.total, rv, att.expected, perDay, sold);
  const rel = D.reliability([
    { name: "Caterer A", jobs: 14, late: 3, cancelled: 0, avgRating: 4.3, replyHours: 6 },
    { name: "Caterer B", jobs: 4, late: 0, cancelled: 0, avgRating: 4.8, replyHours: 30 },
    { name: "Sound Co", jobs: 20, late: 6, cancelled: 2, avgRating: 3.9, replyHours: 3 },
  ]);
  const dd = D.deliveryDelay(D.parseNums(delays), plan.input.date);
  const inv = D.inventory(plan, att);
  const fw = useMemo(() => D.foodWaste(plan.quantities.foodPortions, att, perHead, buffer), [plan, att, perHead, buffer]);
  const volunteers: D.Volunteer[] = vols.split("\n").map((l) => l.match(/^(.*?):\s*(.*?)\s+(\d{1,2}:\d{2})-(\d{1,2}:\d{2})$/)).filter((m): m is RegExpMatchArray => !!m).map((m) => ({ name: m[1], skills: m[2].split(",").map((s) => s.trim()), from: m[3].padStart(5, "0"), to: m[4].padStart(5, "0") }));
  const al = D.allocate(plan, volunteers);
  const eng = D.engagement([
    { name: "Opening keynote", sessions: 420, workshops: 0, polls: 180, feedback: 60, activities: 0 },
    { name: "Workshop track", sessions: 90, workshops: 75, polls: 40, feedback: 55, activities: 10 },
    { name: "Cultural night", sessions: 350, workshops: 0, polls: 20, feedback: 30, activities: 140 },
  ]);
  const drop = D.dropOff(plan);
  const satis = D.satisfaction(sat);
  const tops = D.topics(fb);
  const trend = D.sentimentTrend(fb);
  const jPts = journeys.split("\n").map((l) => D.parseNums(l)).filter((r) => r.length === 5);
  const km = D.kmeans(jPts, Math.min(3, jPts.length));
  const rp = D.riskProbability(plan);
  const prop = D.propagate(plan, task, slip);
  const pert = useMemo(() => D.pertRisk(plan, today), [plan, today]);
  const wx = D.weatherImpact(plan, rain, att.expected);
  const incs = D.incidents(inc);

  const cards: Record<number, ReactNode> = {
    1: (
      <F id={1} title="Attendance prediction" model="binomial + history variance">
        <Grid><Num label="Registered" value={reg} set={setReg} /></Grid>
        <label className={lbl}>Past no-show rates (0–1 or %, comma separated)<Input value={hist} onChange={(e) => setHist(e.target.value)} className="mt-1 h-9" /></label>
        <Big>{att.expected}</Big>
        <p>Expected attendance. Likely range (80%): <b>{att.low}–{att.high}</b>. No-show rate {pct(att.noShowRate)} from {att.basis}.</p>
      </F>
    ),
    2: (
      <F id={2} title="Registration velocity" model="moving average · regression · change points">
        <label className={lbl}>Daily registrations<Input value={daily} onChange={(e) => setDaily(e.target.value)} className="mt-1 h-9" /></label>
        <label className={lbl}>Channels<Input value={channels} onChange={(e) => setChannels(e.target.value)} className="mt-1 h-9" /></label>
        <Sample />
        <p><b>{vel.total}</b> registered, {vel.perDay}/day (3-day average), trend <b>{vel.trend}</b>. {vel.daysToCap ? `About ${vel.daysToCap} days to reach capacity.` : "At capacity."}</p>
        {vel.changes.length > 0 && <p>Change points: {vel.changes.map((c) => `day ${c.day} ${c.kind}`).join(", ")}.</p>}
        {vel.ranked[0] && <p>Best channel: <b>{vel.ranked[0][0]}</b> ({vel.ranked[0][1]}).</p>}
        {vel.promote && <p className="text-[#B4232A]">Recommend more promotion now; sign-ups are slowing or capacity is far off.</p>}
      </F>
    ),
    3: (
      <F id={3} title="No-show risk by segment" model="logistic regression (aggregate only)">
        <Table head={["Segment", "Registered", "P(no-show)", "Expected"]} rows={ns.rows.map((r) => [r.label, r.registered, pct(r.p), r.expectedNoShows])} />
        <p>About <b>{ns.noShows}</b> no-shows: offer <b>{ns.waitlistOffers}</b> waitlist places and cater for <b>{ns.cateringFor}</b>. Send reminders to the "no reminder" group first.</p>
        <Note>Used only for totals; no individual attendee is scored or excluded. Coefficients are assumptions.</Note>
      </F>
    ),
    4: (
      <F id={4} title="Session demand" model="interest-weighted share of parallel sessions">
        <Table head={["Session", "Room", "Parallel", "Demand", "Capacity", "Advice"]} rows={sd.slice(0, 8).map((s) => [s.title, s.space, s.parallel, s.demand, s.cap, s.advice])} />
        <Note>Assumes 90% of attendees are in a session at any time, split evenly across parallel sessions.</Note>
      </F>
    ),
    5: (
      <F id={5} title="Walk-in estimate" model="event-type rate × promotion × entry">
        <div className="flex flex-wrap gap-4">
          <label className="flex items-center gap-2"><input type="checkbox" checked={promo} onChange={(e) => setPromo(e.target.checked)} /> Public promotion</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={open} onChange={(e) => setOpen(e.target.checked)} /> Open entry</label>
        </div>
        <Big>{walk.low}–{walk.high}</Big>
        <p>Walk-ins likely (midpoint {walk.mid}). Plan entry and food for {att.expected + walk.mid}.</p>
        <Note>Base rates per event type are planning assumptions.</Note>
      </F>
    ),
    6: (
      <F id={6} title="Queue waiting time" model="M/M/c queueing (Erlang C)">
        <Grid><Num label="Arrivals / min" value={arr} set={setArr} step={0.5} /><Num label="Minutes per person" value={svc} set={setSvc} step={0.25} /><Num label="Counters" value={srv} set={setSrv} /><Num label="Target wait (min)" value={target} set={setTarget} /></Grid>
        <Big>{q.waitMin === null ? "∞" : `${q.waitMin} min`}</Big>
        <p>{q.waitMin === null ? "Counters cannot keep up; the queue grows without limit." : `Average wait, about ${q.queueLen} people in line, utilisation ${pct(q.utilisation)}.`} You need <b>{q.serversNeeded}</b> counters to stay under {target} minutes.</p>
      </F>
    ),
    7: (
      <F id={7} title="Crowd density heatmap" model="zone × time occupancy grid">
        <Grid><Num label="Capacity per zone" value={cap} set={setCap} /></Grid>
        <div className="overflow-x-auto">
          <table className="text-[10px]">
            <thead><tr><th />{dens.slots.map((s) => <th key={s} className="px-0.5 font-normal text-muted-ink">{s}</th>)}</tr></thead>
            <tbody>{dens.zones.map((z, i) => (
              <tr key={z}><th className="pr-2 text-left font-normal">{z}</th>{dens.cells[i].map((c, j) => (
                <td key={j} title={`${z} ${dens.slots[j]}: ${Math.round(c * 100)}%`} className="h-5 w-7" style={{ background: c === 0 ? "transparent" : c >= 0.9 ? "#E5484D" : c >= 0.6 ? "#F2A33A" : "#2FB67C", opacity: c === 0 ? 1 : 0.35 + Math.min(c, 1) * 0.65 }} />
              ))}</tr>
            ))}</tbody>
          </table>
        </div>
        <Note>Green under 60%, amber 60–90%, red 90% or more of zone capacity. Attendees split evenly across what is running.</Note>
      </F>
    ),
    8: (
      <F id={8} title="Venue utilisation" model="occupancy statistics per zone">
        {dens.util.map((u) => <div key={u.zone}><p className="flex justify-between"><span>{u.zone}</span><span className="font-mono">avg {u.avg}% · peak {u.peak}% at {u.peakAt} · idle {u.idle}%</span></p><Bar v={u.peak} /></div>)}
        {dens.msg.map((m) => <p key={m}>• {m}</p>)}
      </F>
    ),
    9: (
      <F id={9} title="Crowd movement" model="Markov chain">
        <label className={lbl}>Everyone starts in
          <select value={from} onChange={(e) => setFrom(Number(e.target.value))} className="ml-2 rounded border border-border bg-card px-2 py-1">{D.MOVE_STATES.slice(0, 3).map((s, i) => <option key={s} value={i}>{s}</option>)}</select>
        </label>
        <Table head={["Step", ...D.MOVE_STATES]} rows={mv.map((r, i) => [i === 0 ? "now" : `+${i * 30} min`, ...r])} />
        <Note>Transition odds are a labelled assumption (for example 35% from a session to food). Edit MOVE_MATRIX with observed counts.</Note>
      </F>
    ),
    10: (
      <F id={10} title="Entrance & exit load" model="triangular arrivals · fluid queue">
        <Grid><Num label="Gates" value={gates} set={setGates} /><Num label="People / gate / min" value={gateRate} set={setGateRate} /><Num label="Arrival window (min)" value={win} set={setWin} /></Grid>
        <p>Peak arrivals <b>{gate.peakPerMin}/min</b>; longest queue <b>{gate.maxQueue}</b> people (≈{gate.worstWaitMin} min) at minute {gate.maxQueueAtMin}. Open <b>{gate.gatesNeeded}</b> gates at peak.</p>
        <p>Exit rush ≈ {gate.exitRushPerMin} people/min in the 15 minutes after the end; stagger the last session or open all gates.</p>
      </F>
    ),
    11: (
      <F id={11} title="Expense anomaly detector" model="robust z-score · playbook range · duplicates">
        <Textarea rows={4} value={exp} onChange={(e) => setExp(e.target.value)} aria-label="Expenses, one per line: category amount" />
        <Sample />
        {anom.length ? anom.map((a, i) => <p key={i}>⚠ <b>{a.what}</b>: {a.why}</p>) : <p>No anomalies.</p>}
      </F>
    ),
    12: (
      <F id={12} title="Final cost prediction" model="estimate at completion (plan × burn rate blend)">
        <Grid><Num label="% of work done" value={spentPct} set={setSpentPct} /></Grid>
        <Note>Spend so far is simulated as plan × % done, with the first line 25% over, to show the method.</Note>
        <Big>{formatINR(fc.eac)}</Big>
        <p>Predicted final cost against a {formatINR(fc.budget)} budget: <b className={fc.overrun > 0 ? "text-[#B4232A]" : ""}>{fc.overrun > 0 ? `${formatINR(fc.overrun)} over` : `${formatINR(-fc.overrun)} under`}</b>.{fc.drivers.length > 0 && ` Driven by ${fc.drivers.join(", ")}.`}</p>
      </F>
    ),
    13: (
      <F id={13} title="Budget risk simulator" model="Monte Carlo, 2,000 runs">
        <Big>{pct(br.pOver)}</Big>
        <p>Chance of exceeding the budget with shocks (catering +5–12%, 30% chance of overtime, 20% chance of extra transport), against {pct(br.baseOver)} without them.</p>
        <p className="font-mono text-xs">P10 {formatINR(br.p10)} · P50 {formatINR(br.p50)} · P90 {formatINR(br.p90)}</p>
        <Link href="/insights" className="text-xs underline">Full cost distribution in Insights →</Link>
      </F>
    ),
    14: (
      <F id={14} title="Vendor price benchmark" model="unit-price normalisation">
        <Grid><Num label="Catering quote (₹)" value={quote} set={setQuote} /><Num label="Range low ₹/guest" value={unitLo} set={setUnitLo} /><Num label="Range high ₹/guest" value={unitHi} set={setUnitHi} /></Grid>
        <p>₹{bm.unit}/guest sits at the <b>{bm.percentile}th</b> percentile of the range: <b>{bm.verdict}</b>.</p>
      </F>
    ),
    15: (
      <F id={15} title="Revenue & sponsorship forecast" model="attendance scenarios × expected sponsorship">
        <Grid><Num label="Ticket ₹" value={ticket} set={setTicket} /><Num label="Sponsor ₹" value={spons} set={setSpons} /><Num label="P(sponsor signs)" value={sponsP} set={setSponsP} step={0.1} /><Num label="Stalls" value={stalls} set={setStalls} /><Num label="Stall fee ₹" value={stallFee} set={setStallFee} /><Num label="Discount %" value={disc} set={setDisc} /></Grid>
        <Table head={["Scenario", "Attendance", "Revenue"]} rows={[["Low", att.low, formatINR(rev.low)], ["Expected", att.expected, formatINR(rev.expected)], ["High", att.high, formatINR(rev.high)]]} />
      </F>
    ),
    16: (
      <F id={16} title="Break-even analysis" model="cost-volume-profit">
        <Grid><Num label="Tickets sold" value={sold} set={setSold} /><Num label="Sales / day" value={perDay} set={setPerDay} /></Grid>
        <p>Need <b>{be.ticketsNeeded === Infinity ? "—" : be.ticketsNeeded}</b> tickets to cover {formatINR(plan.budget.total)}{be.daysToBreakEven !== null && `, reached in about ${be.daysToBreakEven} days`}. Margin {be.margin}% at expected attendance.</p>
        <p className="text-xs">Cost/attendee {formatINR(be.costPerAttendee)} · revenue/attendee {formatINR(be.revenuePerAttendee)} · discount costs {formatINR(be.discountCost)}</p>
      </F>
    ),
    17: (
      <F id={17} title="Vendor reliability" model="Beta-Binomial posterior">
        <Table head={["Vendor", "Jobs", "P(late)", "P(cancel)", "Score", "History"]} rows={rel.map((v) => [v.name, v.jobs, pct(v.pLate), pct(v.pCancel), v.score, v.confidence])} />
        <Sample />
        <Note>Few jobs means a wide prior: Caterer B&apos;s perfect record over 4 jobs is trusted less than a long record.</Note>
      </F>
    ),
    18: (
      <F id={18} title="Delivery delay prediction" model="empirical quantiles">
        <label className={lbl}>Past delays in days (0 = on time)<Input value={delays} onChange={(e) => setDelays(e.target.value)} className="mt-1 h-9" /></label>
        <p>Median delay {dd.p50} d, 90th percentile {dd.p90} d. {dd.onTimeIfPromisedOnDay !== null && `On time ${pct(dd.onTimeIfPromisedOnDay)} of the time.`} Ask for delivery by <b>{dd.orderDeliveryBy}</b> to be 90% safe.</p>
      </F>
    ),
    19: (
      <F id={19} title="Inventory demand" model="per-guest rate × attendance + safety stock (95%)">
        <Table head={["Item", "Planned", "Recommended"]} rows={inv.map((i) => [i.name, i.planned, i.recommended])} />
      </F>
    ),
    20: (
      <F id={20} title="Food consumption & waste" model="Monte Carlo (newsvendor)">
        <Grid><Num label="Portions per head" value={perHead} set={setPerHead} step={0.25} /><Num label="Safety buffer %" value={buffer} set={setBuffer} /></Grid>
        <p>With {plan.quantities.foodPortions} portions planned: expected waste <b>{fw.expectedWaste}</b> portions, chance of running short <b>{pct(fw.pShort)}</b>. Recommended: <b>{fw.recommended}</b>.</p>
      </F>
    ),
    21: (
      <F id={21} title="Volunteer allocation" model="greedy assignment · no overlaps · balanced load">
        <Textarea rows={4} value={vols} onChange={(e) => setVols(e.target.value)} aria-label="Volunteers, one per line: name: skills HH:MM-HH:MM" />
        <Table head={["Shift", "Space", "Assigned", "Short"]} rows={al.out.map((o) => [o.shift, o.space, o.people.join(", ") || "—", o.short || ""])} />
        <p className="text-xs">Hours: {al.hours.map((h) => `${h.name} ${h.hours}`).join(" · ")}</p>
        {al.understaffed.length > 0 && <p className="text-[#B4232A]">Understaffed: {[...new Set(al.understaffed)].join(", ")}</p>}
      </F>
    ),
    22: (
      <F id={22} title="Engagement score" model="weighted, normalised index">
        {eng.scored.map((s) => <div key={s.name}><p className="flex justify-between"><span>{s.name}</span><span className="font-mono">{s.score}</span></p><Bar v={100 - s.score} /></div>)}
        <p>Event engagement <b>{eng.overall}</b>/100.</p>
        <Note>Sample counts. Weights: sessions 35%, workshops 25%, polls 15%, feedback 15%, activities 10%. Participation is optional and counted only in aggregate.</Note>
      </F>
    ),
    23: (
      <F id={23} title="Session drop-off" model="logistic heuristic on length, slot and position">
        <Table head={["Session", "Start", "Min", "Drop-off", "Why"]} rows={drop.slice(0, 6).map((d) => [d.title, d.start, d.dur, `${d.drop}%`, d.why])} />
        <Note>Coefficients are assumptions until you have exit counts; recommendation: keep sessions under 90 minutes and avoid the slot right after lunch.</Note>
      </F>
    ),
    24: (
      <F id={24} title="Satisfaction predictor" model="linear model with contributions">
        <Grid>
          <Num label="Session rating (1–5)" value={sat.sessionRating} set={(v) => setSat({ ...sat, sessionRating: v })} step={0.5} />
          <Num label="Food rating (1–5)" value={sat.foodRating} set={(v) => setSat({ ...sat, foodRating: v })} step={0.5} />
          <Num label="Comfort (1–5)" value={sat.comfort} set={(v) => setSat({ ...sat, comfort: v })} step={0.5} />
          <Num label="Queue minutes" value={sat.queueMin} set={(v) => setSat({ ...sat, queueMin: v })} />
          <Num label="Delay minutes" value={sat.delayMin} set={(v) => setSat({ ...sat, delayMin: v })} />
        </Grid>
        <Big>{satis.score} / 5</Big>
        <p className="text-xs">{satis.parts.map((p) => `${p.k} ${p.v >= 0 ? "+" : ""}${p.v}`).join(" · ")}</p>
      </F>
    ),
    25: (
      <F id={25} title="Feedback topic discovery" model="term frequency clustering">
        <Textarea rows={5} value={fb} onChange={(e) => setFb(e.target.value)} aria-label="Feedback, one per line, optional HH:MM prefix" />
        {tops.map((t) => <p key={t.topic}><b>{t.topic}</b> ({t.mentions}): <span className="text-muted-ink">{t.examples.join(" | ")}</span></p>)}
      </F>
    ),
    26: (
      <F id={26} title="Sentiment trend" model="lexicon sentiment · hourly series">
        {trend.series.map((s) => <div key={s.hour}><p className="flex justify-between"><span>{s.hour}</span><span className="font-mono">{s.score > 0 ? "+" : ""}{s.score} ({s.n})</span></p><Bar v={(1 - s.score) * 50} /></div>)}
        {trend.dips.length > 0 && <p className="text-[#B4232A]">Sudden drop at {trend.dips.join(", ")}.</p>}
        <Note>Uses the feedback from tool 25.</Note>
      </F>
    ),
    27: (
      <F id={27} title="Attendee journey clusters" model="k-means">
        <label className={lbl}>Visits per attendee: {D.JOURNEY_DIMS.join(", ")}<Textarea rows={4} value={journeys} onChange={(e) => setJourneys(e.target.value)} className="mt-1" /></label>
        <Sample />
        {km.names.map((name, i) => <p key={i}><b>{name}</b>: {km.sizes[i]} attendees (centre {km.centroids[i].join(", ")})</p>)}
      </F>
    ),
    28: (
      <F id={28} title="Event risk probability" model="likelihood → probability, independence">
        <Big>{pct(rp.pAny)}</Big>
        <p>Chance at least one listed risk happens.</p>
        <Table head={["Risk", "P", "Expected harm"]} rows={rp.rows.slice(0, 6).map((r) => [r.title, pct(r.p), r.expectedHarm])} />
        <Note>Likelihood 1–5 maps to 5/15/30/50/70% (assumption).</Note>
      </F>
    ),
    29: (
      <F id={29} title="Risk propagation" model="dependency graph BFS">
        <div className="flex flex-wrap gap-2">
          <select value={task} onChange={(e) => setTask(e.target.value)} className="max-w-full rounded border border-border bg-card px-2 py-1" aria-label="Delayed task">{plan.checklist.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}</select>
          <Num label="Delay (days)" value={slip} set={setSlip} />
        </div>
        <p>{prop.rows.length} downstream tasks affected, {prop.critical} on the critical path. {prop.eventSlip > 0 ? <b className="text-[#B4232A]">The event-day work could slip {prop.eventSlip} days.</b> : "Absorbed by slack."}</p>
        <Table head={["Task", "Delay (d)", "Critical"]} rows={prop.rows.slice(0, 6).map((r) => [r.title, r.delay, r.critical ? "yes" : ""])} />
      </F>
    ),
    30: (
      <F id={30} title="Critical path risk" model="PERT · Monte Carlo, 1,500 runs">
        <label className={lbl}>From date<Input type="date" value={today} onChange={(e) => e.target.value && setToday(e.target.value)} className="mt-1 h-9 w-44" /></label>
        <Big>{pct(pert.pLate)}</Big>
        <p>Chance the open tasks are not finished before the event ({pert.daysLeft} days left). Median {pert.p50} d, P90 {pert.p90} d.</p>
        <p className="text-xs">Most often critical: {pert.critical.map((c) => `${c.title} (${c.pct}%)`).join(" · ")}</p>
        <Note>Durations drawn from triangular(0.8×, 1×, 1.6×) of each task&apos;s estimate.</Note>
      </F>
    ),
    31: (
      <F id={31} title="Weather impact" model="scenario model">
        <Grid><Num label="Rain chance %" value={rain} set={setRain} /></Grid>
        <p>Venue: {plan.input.venueType}. Expected attendance <b>{wx.expectedAttendance}</b>; about {wx.indoorDemand} people need cover; transport adds ≈{wx.transportDelayMin} min.</p>
        <p className={wx.activate ? "text-[#B4232A]" : ""}>{wx.activate ? "Activate the indoor plan." : "No switch needed yet."} {wx.trigger}.</p>
      </F>
    ),
    32: (
      <F id={32} title="Incident pattern mining" model="frequency by category × time of day">
        <Textarea rows={4} value={inc} onChange={(e) => setInc(e.target.value)} aria-label="Incidents, one per line: HH:MM Category: text" />
        <Table head={["Category", "When", "Count", ""]} rows={incs.map((i) => [i.cat, i.slot, i.n, i.recurring ? "recurring" : ""])} />
        {incs.filter((i) => i.recurring).map((i) => <p key={i.cat + i.slot}>↻ <b>{i.cat}</b> keeps failing in the {i.slot}: add a check task before that slot.</p>)}
      </F>
    ),
  };

  return (
    <div className="mx-auto w-full min-w-0 max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="font-serif text-3xl text-ivory sm:text-4xl">
        Data Lab {sample && <span className="ml-2 rounded-full bg-[#F2A33A] px-3 py-1 align-middle font-sans text-sm text-[#1A1A1A]">Sample</span>}
      </h1>
      <p className="mt-2 max-w-3xl text-ivory/90">
        32 predictive, optimisation and anomaly models for event decisions: forecasting, queueing theory, Monte Carlo, Markov chains, k-means, Bayesian estimates and PERT.
        All run in your browser from the plan and the numbers you type. No AI calls; every assumption is labelled.
      </p>
      <DataSourceBar
        source={sample ? "sample" : "mine"}
        hasMine={live !== null}
        onChange={switchSource}
        labels={{ sampleNote: "Showing sample data. Try it with a real event of your own.", mineNote: "Showing your own plan.", useMine: "Use my plan", useSample: "Back to sample data", tryReal: "Plan a real event" }}
      />
      <nav aria-label="Data lab sections" className="mt-4 flex flex-wrap gap-2">
        {GROUPS.map(([name, first]) => <a key={name} href={`#lab-g${first}`} className="rounded-full border border-white/20 px-3 py-1 text-sm text-ivory/90 hover:bg-white/10">{name}</a>)}
        <Link href="/suite" className="rounded-full border border-white/20 px-3 py-1 text-sm text-ivory/90 hover:bg-white/10">Suite →</Link>
        <Link href="/insights" className="rounded-full border border-white/20 px-3 py-1 text-sm text-ivory/90 hover:bg-white/10">Insights →</Link>
      </nav>
      <p className="sr-only" aria-live="polite">Expected attendance {att.expected}. Chance of exceeding the budget {pct(br.pOver)}.</p>
      {GROUPS.map(([name, first], gi) => {
        const last = gi + 1 < GROUPS.length ? GROUPS[gi + 1][1] : 33;
        return (
          <section key={name} id={`lab-g${first}`} aria-label={name} className="scroll-mt-20">
            <h2 className="mt-8 text-lg font-semibold text-ivory">{name}</h2>
            <div className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
              {Array.from({ length: last - first }, (_, i) => <div key={first + i}>{cards[first + i]}</div>)}
            </div>
          </section>
        );
      })}
    </div>
  );
}

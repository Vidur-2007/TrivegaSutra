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
import { Bar, Big, Card, Grid, Note, Num, Sample, Table, TextField, Warn, fieldLabel, pct } from "./ui";
import { SAMPLE, SAMPLE_ENGAGEMENT, SAMPLE_VENDORS, parseChannels, parseExpenses, parseRates, parseVolunteers, sampleSegments } from "./samples";

/** Section headings and the number of the first card in each. */
const GROUPS = [
  ["Attendance & demand", 1],
  ["Crowd, queue & venue", 6],
  ["Budget & finance", 11],
  ["Vendors & logistics", 17],
  ["Attendee behaviour & engagement", 22],
  ["Risk & operations", 28],
] as const;
const LAST_CARD = 32;

/** A task that others depend on, so the propagation card has something to show. */
const firstUpstreamTask = (plan: Plan) =>
  plan.checklist.find((t) => plan.checklist.some((x) => x.dependsOn.includes(t.id)))?.id ?? plan.checklist[0]?.id ?? "";

export function Lab({ playbooks }: { playbooks: Partial<Record<string, Playbook>> }) {
  const live = useRunStore((s) => s.plan);
  const [choice, setChoice] = useState<DataSource>("sample");
  const sample = !(choice === "mine" && live);
  const plan: Plan = !sample && live ? live : fixtureRun.plan;
  const pb = (playbooks[plan.input.eventType] ?? playbooks.generic) as Playbook;
  const guests = plan.input.guests;

  // Attendance & demand
  const [reg, setReg] = useState(Math.round(guests * 1.15));
  const [hist, setHist] = useState<string>(SAMPLE.noShowHistory);
  const [daily, setDaily] = useState<string>(SAMPLE.dailyRegistrations);
  const [channels, setChannels] = useState<string>(SAMPLE.channels);
  const [promo, setPromo] = useState(true);
  const [open, setOpen] = useState(plan.input.eventType === "college_fest");
  // Crowd, queue & venue
  const [arr, setArr] = useState(6);
  const [svc, setSvc] = useState(0.75);
  const [srv, setSrv] = useState(5);
  const [target, setTarget] = useState(5);
  const [cap, setCap] = useState(Math.round(guests * 0.6));
  const [from, setFrom] = useState(0);
  const [gates, setGates] = useState(2);
  const [gateRate, setGateRate] = useState(12);
  const [win, setWin] = useState(45);
  // Budget & finance
  const [exp, setExp] = useState<string>(SAMPLE.expenses);
  const [spentPct, setSpentPct] = useState(40);
  const [ticket, setTicket] = useState(150);
  const [spons, setSpons] = useState(60000);
  const [sponsP, setSponsP] = useState(0.7);
  const [stalls, setStalls] = useState(10);
  const [stallFee, setStallFee] = useState(3000);
  const [disc, setDisc] = useState(10);
  const [sold, setSold] = useState(120);
  const [perDay, setPerDay] = useState(25);
  const [quote, setQuote] = useState(Math.round(guests * 260));
  const [unitLo, setUnitLo] = useState(180);
  const [unitHi, setUnitHi] = useState(280);
  // Vendors & logistics
  const [delays, setDelays] = useState<string>(SAMPLE.deliveryDelays);
  const [buffer, setBuffer] = useState(8);
  const [perHead, setPerHead] = useState(1);
  const [vols, setVols] = useState<string>(SAMPLE.volunteers);
  // Attendee behaviour & engagement
  const [sat, setSat] = useState<D.SatisfactionInput>({ sessionRating: 4, foodRating: 3, comfort: 3.5, queueMin: 12, delayMin: 15 });
  const [fb, setFb] = useState<string>(SAMPLE.feedback);
  const [journeys, setJourneys] = useState<string>(SAMPLE.journeys);
  // Risk & operations
  const [task, setTask] = useState(firstUpstreamTask(plan));
  const [slip, setSlip] = useState(3);
  const [today, setToday] = useState(todayYmd());
  const [rain, setRain] = useState(40);
  const [inc, setInc] = useState<string>(SAMPLE.incidents);

  const att = D.attendance(reg, parseRates(hist, D.parseNums), plan.input.eventType);
  const vel = D.velocity(D.parseNums(daily), plan.input.venueCapacity ?? reg, parseChannels(channels));
  const ns = D.noShowRisk(sampleSegments(reg));
  const sd = D.sessionDemand(plan, att.expected, {}, {});
  const walk = D.walkIns(plan.input.eventType, reg, promo, open);

  const q = D.queue(arr, svc, srv, target);
  const zoneCaps = Object.fromEntries([...new Set(plan.schedule.map((s) => s.space))].map((z) => [z, cap]));
  const dens = D.densityGrid(plan, att.expected, zoneCaps);
  const mv = D.movement(att.expected, from, 3);
  const gate = D.gateLoad(att.expected + walk.mid, win, gates, gateRate);

  const anom = D.anomalies(plan, pb, parseExpenses(exp));
  // Illustrative spend so far: plan × % done, with the first line running 25 % over.
  const spent = Object.fromEntries(
    plan.budget.lines.map((l, i) => [l.category, Math.round(l.amount * (spentPct / 100) * (i === 0 ? 1.25 : 1))]),
  );
  const fc = D.finalCost(plan, spent, spentPct);
  const br = useMemo(() => {
    const budget = plan.input.budget;
    const shocks = { cateringPct: [5, 12] as [number, number], overtimeP: 0.3, overtimeCost: Math.round(budget * 0.03), transportP: 0.2, transportCost: Math.round(budget * 0.02) };
    return D.budgetRisk(plan, pb, shocks);
  }, [plan, pb]);
  const bm = D.benchmark(quote, guests, unitLo, unitHi);
  const rv: D.Revenue = { ticket, sponsors: [{ amount: spons, p: sponsP }], stalls, stallFee, perHeadFnB: 0, discountPct: disc };
  const rev = D.revenue(att, rv);
  const be = D.breakEven(plan.budget.total, rv, att.expected, perDay, sold);

  const rel = D.reliability(SAMPLE_VENDORS);
  const dd = D.deliveryDelay(D.parseNums(delays), plan.input.date);
  const inv = D.inventory(plan, att);
  const fw = D.foodWaste(plan.quantities.foodPortions, att, perHead, buffer);
  const al = D.allocate(plan, parseVolunteers(vols));

  const eng = D.engagement(SAMPLE_ENGAGEMENT);
  const drop = D.dropOff(plan);
  const satis = D.satisfaction(sat);
  const tops = D.topics(fb);
  const trend = D.sentimentTrend(fb);
  const journeyRows = journeys.split("\n").map((l) => D.parseNums(l)).filter((r) => r.length === D.JOURNEY_DIMS.length);
  const km = D.kmeans(journeyRows, Math.min(3, journeyRows.length));

  const rp = D.riskProbability(plan);
  const prop = D.propagate(plan, task, slip);
  const pert = useMemo(() => D.pertRisk(plan, today), [plan, today]);
  const wx = D.weatherImpact(plan, rain, att.expected);
  const incs = D.incidents(inc);

  const cards: Record<number, ReactNode> = {
    1: (
      <Card id={1} title="Attendance prediction" model="binomial + history variance">
        <Grid><Num label="Registered" value={reg} set={setReg} /></Grid>
        <TextField label="Past no-show rates (0–1 or %, comma separated)" value={hist} set={setHist} />
        <Big>{att.expected}</Big>
        <p>Expected attendance. Likely range (80%): <b>{att.low}–{att.high}</b>. No-show rate {pct(att.noShowRate)} from {att.basis}.</p>
      </Card>
    ),
    2: (
      <Card id={2} title="Registration velocity" model="moving average · regression · change points">
        <TextField label="Daily registrations" value={daily} set={setDaily} />
        <TextField label="Channels" value={channels} set={setChannels} />
        <Sample />
        <p><b>{vel.total}</b> registered, {vel.perDay}/day (3-day average), trend <b>{vel.trend}</b>. {vel.daysToCap ? `About ${vel.daysToCap} days to reach capacity.` : "At capacity."}</p>
        {vel.changes.length > 0 && <p>Change points: {vel.changes.map((c) => `day ${c.day} ${c.kind}`).join(", ")}.</p>}
        {vel.ranked[0] && <p>Best channel: <b>{vel.ranked[0][0]}</b> ({vel.ranked[0][1]}).</p>}
        {vel.promote && <Warn>Recommend more promotion now; sign-ups are slowing or capacity is far off.</Warn>}
      </Card>
    ),
    3: (
      <Card id={3} title="No-show risk by segment" model="logistic regression (aggregate only)">
        <Table head={["Segment", "Registered", "P(no-show)", "Expected"]} rows={ns.rows.map((r) => [r.label, r.registered, pct(r.p), r.expectedNoShows])} />
        <p>About <b>{ns.noShows}</b> no-shows: offer <b>{ns.waitlistOffers}</b> waitlist places and cater for <b>{ns.cateringFor}</b>. Send reminders to the &ldquo;no reminder&rdquo; group first.</p>
        <Note>Used only for totals; no individual attendee is scored or excluded. Coefficients are assumptions.</Note>
      </Card>
    ),
    4: (
      <Card id={4} title="Session demand" model="interest-weighted share of parallel sessions">
        <Table head={["Session", "Room", "Parallel", "Demand", "Capacity", "Advice"]} rows={sd.slice(0, 8).map((s) => [s.title, s.space, s.parallel, s.demand, s.cap, s.advice])} />
        <Note>Assumes 90% of attendees are in a session at any time, split evenly across parallel sessions.</Note>
      </Card>
    ),
    5: (
      <Card id={5} title="Walk-in estimate" model="event-type rate × promotion × entry">
        <div className="flex flex-wrap gap-4">
          <label className="flex items-center gap-2"><input type="checkbox" checked={promo} onChange={(e) => setPromo(e.target.checked)} /> Public promotion</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={open} onChange={(e) => setOpen(e.target.checked)} /> Open entry</label>
        </div>
        <Big>{walk.low}–{walk.high}</Big>
        <p>Walk-ins likely (midpoint {walk.mid}). Plan entry and food for {att.expected + walk.mid}.</p>
        <Note>Base rates per event type are planning assumptions.</Note>
      </Card>
    ),
    6: (
      <Card id={6} title="Queue waiting time" model="M/M/c queueing (Erlang C)">
        <Grid><Num label="Arrivals / min" value={arr} set={setArr} step={0.5} /><Num label="Minutes per person" value={svc} set={setSvc} step={0.25} /><Num label="Counters" value={srv} set={setSrv} /><Num label="Target wait (min)" value={target} set={setTarget} /></Grid>
        <Big>{q.waitMin === null ? "∞" : `${q.waitMin} min`}</Big>
        <p>{q.waitMin === null ? "Counters cannot keep up; the queue grows without limit." : `Average wait, about ${q.queueLen} people in line, utilisation ${pct(q.utilisation)}.`} You need <b>{q.serversNeeded}</b> counters to stay under {target} minutes.</p>
      </Card>
    ),
    7: (
      <Card id={7} title="Crowd density heatmap" model="zone × time occupancy grid">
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
      </Card>
    ),
    8: (
      <Card id={8} title="Venue utilisation" model="occupancy statistics per zone">
        {dens.util.map((u) => <div key={u.zone}><p className="flex justify-between"><span>{u.zone}</span><span className="font-mono">avg {u.avg}% · peak {u.peak}% at {u.peakAt} · idle {u.idle}%</span></p><Bar v={u.peak} /></div>)}
        {dens.msg.map((m) => <p key={m}>• {m}</p>)}
      </Card>
    ),
    9: (
      <Card id={9} title="Crowd movement" model="Markov chain">
        <label className={fieldLabel}>Everyone starts in
          <select value={from} onChange={(e) => setFrom(Number(e.target.value))} className="ml-2 rounded border border-border bg-card px-2 py-1">{D.MOVE_STATES.slice(0, 3).map((s, i) => <option key={s} value={i}>{s}</option>)}</select>
        </label>
        <Table head={["Step", ...D.MOVE_STATES]} rows={mv.map((r, i) => [i === 0 ? "now" : `+${i * 30} min`, ...r])} />
        <Note>Transition odds are a labelled assumption (for example 35% from a session to food). Edit MOVE_MATRIX with observed counts.</Note>
      </Card>
    ),
    10: (
      <Card id={10} title="Entrance & exit load" model="triangular arrivals · fluid queue">
        <Grid><Num label="Gates" value={gates} set={setGates} /><Num label="People / gate / min" value={gateRate} set={setGateRate} /><Num label="Arrival window (min)" value={win} set={setWin} /></Grid>
        <p>Peak arrivals <b>{gate.peakPerMin}/min</b>; longest queue <b>{gate.maxQueue}</b> people (≈{gate.worstWaitMin} min) at minute {gate.maxQueueAtMin}. Open <b>{gate.gatesNeeded}</b> gates at peak.</p>
        <p>Exit rush ≈ {gate.exitRushPerMin} people/min in the 15 minutes after the end; stagger the last session or open all gates.</p>
      </Card>
    ),
    11: (
      <Card id={11} title="Expense anomaly detector" model="robust z-score · playbook range · duplicates">
        <Textarea rows={4} value={exp} onChange={(e) => setExp(e.target.value)} aria-label="Expenses, one per line: category amount" />
        <Sample />
        {anom.length ? anom.map((a, i) => <p key={i}>⚠ <b>{a.what}</b>: {a.why}</p>) : <p>No anomalies.</p>}
      </Card>
    ),
    12: (
      <Card id={12} title="Final cost prediction" model="estimate at completion (plan × burn rate blend)">
        <Grid><Num label="% of work done" value={spentPct} set={setSpentPct} /></Grid>
        <Note>Spend so far is simulated as plan × % done, with the first line 25% over, to show the method.</Note>
        <Big>{formatINR(fc.eac)}</Big>
        <p>Predicted final cost against a {formatINR(fc.budget)} budget: <b className={fc.overrun > 0 ? "text-[#B4232A]" : ""}>{fc.overrun > 0 ? `${formatINR(fc.overrun)} over` : `${formatINR(-fc.overrun)} under`}</b>.{fc.drivers.length > 0 && ` Driven by ${fc.drivers.join(", ")}.`}</p>
      </Card>
    ),
    13: (
      <Card id={13} title="Budget risk simulator" model="Monte Carlo, 2,000 runs">
        <Big>{pct(br.pOver)}</Big>
        <p>Chance of exceeding the budget with shocks (catering +5–12%, 30% chance of overtime, 20% chance of extra transport), against {pct(br.baseOver)} without them.</p>
        <p className="font-mono text-xs">P10 {formatINR(br.p10)} · P50 {formatINR(br.p50)} · P90 {formatINR(br.p90)}</p>
        <Link href="/insights" className="text-xs underline">Full cost distribution in Insights →</Link>
      </Card>
    ),
    14: (
      <Card id={14} title="Vendor price benchmark" model="unit-price normalisation">
        <Grid><Num label="Catering quote (₹)" value={quote} set={setQuote} /><Num label="Range low ₹/guest" value={unitLo} set={setUnitLo} /><Num label="Range high ₹/guest" value={unitHi} set={setUnitHi} /></Grid>
        <p>₹{bm.unit}/guest sits at the <b>{bm.percentile}th</b> percentile of the range: <b>{bm.verdict}</b>.</p>
      </Card>
    ),
    15: (
      <Card id={15} title="Revenue & sponsorship forecast" model="attendance scenarios × expected sponsorship">
        <Grid><Num label="Ticket ₹" value={ticket} set={setTicket} /><Num label="Sponsor ₹" value={spons} set={setSpons} /><Num label="P(sponsor signs)" value={sponsP} set={setSponsP} step={0.1} /><Num label="Stalls" value={stalls} set={setStalls} /><Num label="Stall fee ₹" value={stallFee} set={setStallFee} /><Num label="Discount %" value={disc} set={setDisc} /></Grid>
        <Table head={["Scenario", "Attendance", "Revenue"]} rows={[["Low", att.low, formatINR(rev.low)], ["Expected", att.expected, formatINR(rev.expected)], ["High", att.high, formatINR(rev.high)]]} />
      </Card>
    ),
    16: (
      <Card id={16} title="Break-even analysis" model="cost-volume-profit">
        <Grid><Num label="Tickets sold" value={sold} set={setSold} /><Num label="Sales / day" value={perDay} set={setPerDay} /></Grid>
        <p>Need <b>{be.ticketsNeeded === Infinity ? "—" : be.ticketsNeeded}</b> tickets to cover {formatINR(plan.budget.total)}{be.daysToBreakEven !== null && `, reached in about ${be.daysToBreakEven} days`}. Margin {be.margin}% at expected attendance.</p>
        <p className="text-xs">Cost/attendee {formatINR(be.costPerAttendee)} · revenue/attendee {formatINR(be.revenuePerAttendee)} · discount costs {formatINR(be.discountCost)}</p>
      </Card>
    ),
    17: (
      <Card id={17} title="Vendor reliability" model="Beta-Binomial posterior">
        <Table head={["Vendor", "Jobs", "P(late)", "P(cancel)", "Score", "History"]} rows={rel.map((v) => [v.name, v.jobs, pct(v.pLate), pct(v.pCancel), v.score, v.confidence])} />
        <Sample />
        <Note>Few jobs means a wide prior: Caterer B&apos;s perfect record over 4 jobs is trusted less than a long record.</Note>
      </Card>
    ),
    18: (
      <Card id={18} title="Delivery delay prediction" model="empirical quantiles">
        <TextField label="Past delays in days (0 = on time)" value={delays} set={setDelays} />
        <p>Median delay {dd.p50} d, 90th percentile {dd.p90} d. {dd.onTimeIfPromisedOnDay !== null && `On time ${pct(dd.onTimeIfPromisedOnDay)} of the time.`} Ask for delivery by <b>{dd.orderDeliveryBy}</b> to be 90% safe.</p>
      </Card>
    ),
    19: (
      <Card id={19} title="Inventory demand" model="per-guest rate × attendance + safety stock (95%)">
        <Table head={["Item", "Planned", "Recommended"]} rows={inv.map((i) => [i.name, i.planned, i.recommended])} />
      </Card>
    ),
    20: (
      <Card id={20} title="Food consumption & waste" model="Monte Carlo (newsvendor)">
        <Grid><Num label="Portions per head" value={perHead} set={setPerHead} step={0.25} /><Num label="Safety buffer %" value={buffer} set={setBuffer} /></Grid>
        <p>With {plan.quantities.foodPortions} portions planned: expected waste <b>{fw.expectedWaste}</b> portions, chance of running short <b>{pct(fw.pShort)}</b>. Recommended: <b>{fw.recommended}</b>.</p>
      </Card>
    ),
    21: (
      <Card id={21} title="Volunteer allocation" model="greedy assignment · no overlaps · balanced load">
        <Textarea rows={4} value={vols} onChange={(e) => setVols(e.target.value)} aria-label="Volunteers, one per line: name: skills HH:MM-HH:MM" />
        <Table head={["Shift", "Space", "Assigned", "Short"]} rows={al.out.map((o) => [o.shift, o.space, o.people.join(", ") || "—", o.short || ""])} />
        <p className="text-xs">Hours: {al.hours.map((h) => `${h.name} ${h.hours}`).join(" · ")}</p>
        {al.understaffed.length > 0 && <Warn>Understaffed: {[...new Set(al.understaffed)].join(", ")}</Warn>}
      </Card>
    ),
    22: (
      <Card id={22} title="Engagement score" model="weighted, normalised index">
        {eng.scored.map((s) => <div key={s.name}><p className="flex justify-between"><span>{s.name}</span><span className="font-mono">{s.score}</span></p><Bar v={100 - s.score} /></div>)}
        <p>Event engagement <b>{eng.overall}</b>/100.</p>
        <Note>Sample counts. Weights: sessions 35%, workshops 25%, polls 15%, feedback 15%, activities 10%. Participation is optional and counted only in aggregate.</Note>
      </Card>
    ),
    23: (
      <Card id={23} title="Session drop-off" model="logistic heuristic on length, slot and position">
        <Table head={["Session", "Start", "Min", "Drop-off", "Why"]} rows={drop.slice(0, 6).map((d) => [d.title, d.start, d.dur, `${d.drop}%`, d.why])} />
        <Note>Coefficients are assumptions until you have exit counts; recommendation: keep sessions under 90 minutes and avoid the slot right after lunch.</Note>
      </Card>
    ),
    24: (
      <Card id={24} title="Satisfaction predictor" model="linear model with contributions">
        <Grid>
          <Num label="Session rating (1–5)" value={sat.sessionRating} set={(v) => setSat({ ...sat, sessionRating: v })} step={0.5} />
          <Num label="Food rating (1–5)" value={sat.foodRating} set={(v) => setSat({ ...sat, foodRating: v })} step={0.5} />
          <Num label="Comfort (1–5)" value={sat.comfort} set={(v) => setSat({ ...sat, comfort: v })} step={0.5} />
          <Num label="Queue minutes" value={sat.queueMin} set={(v) => setSat({ ...sat, queueMin: v })} />
          <Num label="Delay minutes" value={sat.delayMin} set={(v) => setSat({ ...sat, delayMin: v })} />
        </Grid>
        <Big>{satis.score} / 5</Big>
        <p className="text-xs">{satis.parts.map((p) => `${p.k} ${p.v >= 0 ? "+" : ""}${p.v}`).join(" · ")}</p>
      </Card>
    ),
    25: (
      <Card id={25} title="Feedback topic discovery" model="term frequency clustering">
        <Textarea rows={5} value={fb} onChange={(e) => setFb(e.target.value)} aria-label="Feedback, one per line, optional HH:MM prefix" />
        {tops.map((t) => <p key={t.topic}><b>{t.topic}</b> ({t.mentions}): <span className="text-muted-ink">{t.examples.join(" | ")}</span></p>)}
      </Card>
    ),
    26: (
      <Card id={26} title="Sentiment trend" model="lexicon sentiment · hourly series">
        {trend.series.map((s) => <div key={s.hour}><p className="flex justify-between"><span>{s.hour}</span><span className="font-mono">{s.score > 0 ? "+" : ""}{s.score} ({s.n})</span></p><Bar v={(1 - s.score) * 50} /></div>)}
        {trend.dips.length > 0 && <Warn>Sudden drop at {trend.dips.join(", ")}.</Warn>}
        <Note>Uses the feedback from tool 25.</Note>
      </Card>
    ),
    27: (
      <Card id={27} title="Attendee journey clusters" model="k-means">
        <label className={fieldLabel}>Visits per attendee: {D.JOURNEY_DIMS.join(", ")}<Textarea rows={4} value={journeys} onChange={(e) => setJourneys(e.target.value)} className="mt-1" /></label>
        <Sample />
        {km.names.map((name, i) => <p key={i}><b>{name}</b>: {km.sizes[i]} attendees (centre {km.centroids[i].join(", ")})</p>)}
      </Card>
    ),
    28: (
      <Card id={28} title="Event risk probability" model="likelihood → probability, independence">
        <Big>{pct(rp.pAny)}</Big>
        <p>Chance at least one listed risk happens.</p>
        <Table head={["Risk", "P", "Expected harm"]} rows={rp.rows.slice(0, 6).map((r) => [r.title, pct(r.p), r.expectedHarm])} />
        <Note>Likelihood 1–5 maps to 5/15/30/50/70% (assumption).</Note>
      </Card>
    ),
    29: (
      <Card id={29} title="Risk propagation" model="dependency graph BFS">
        <div className="flex flex-wrap gap-2">
          <select value={task} onChange={(e) => setTask(e.target.value)} className="max-w-full rounded border border-border bg-card px-2 py-1" aria-label="Delayed task">{plan.checklist.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}</select>
          <Num label="Delay (days)" value={slip} set={setSlip} />
        </div>
        <p>{prop.rows.length} downstream tasks affected, {prop.critical} on the critical path. {prop.eventSlip > 0 ? <b className="text-[#B4232A]">The event-day work could slip {prop.eventSlip} days.</b> : "Absorbed by slack."}</p>
        <Table head={["Task", "Delay (d)", "Critical"]} rows={prop.rows.slice(0, 6).map((r) => [r.title, r.delay, r.critical ? "yes" : ""])} />
      </Card>
    ),
    30: (
      <Card id={30} title="Critical path risk" model="PERT · Monte Carlo, 1,500 runs">
        <label className={fieldLabel}>From date<Input type="date" value={today} onChange={(e) => e.target.value && setToday(e.target.value)} className="mt-1 h-9 w-44" /></label>
        <Big>{pct(pert.pLate)}</Big>
        <p>Chance the open tasks are not finished before the event ({pert.daysLeft} days left). Median {pert.p50} d, P90 {pert.p90} d.</p>
        <p className="text-xs">Most often critical: {pert.critical.map((c) => `${c.title} (${c.pct}%)`).join(" · ")}</p>
        <Note>Durations drawn from triangular(0.8×, 1×, 1.6×) of each task&apos;s estimate.</Note>
      </Card>
    ),
    31: (
      <Card id={31} title="Weather impact" model="scenario model">
        <Grid><Num label="Rain chance %" value={rain} set={setRain} /></Grid>
        <p>Venue: {plan.input.venueType}. Expected attendance <b>{wx.expectedAttendance}</b>; about {wx.indoorDemand} people need cover; transport adds ≈{wx.transportDelayMin} min.</p>
        <p className={wx.activate ? "text-[#B4232A]" : ""}>{wx.activate ? "Activate the indoor plan." : "No switch needed yet."} {wx.trigger}.</p>
      </Card>
    ),
    32: (
      <Card id={32} title="Incident pattern mining" model="frequency by category × time of day">
        <Textarea rows={4} value={inc} onChange={(e) => setInc(e.target.value)} aria-label="Incidents, one per line: HH:MM Category: text" />
        <Table head={["Category", "When", "Count", ""]} rows={incs.map((i) => [i.cat, i.slot, i.n, i.recurring ? "recurring" : ""])} />
        {incs.filter((i) => i.recurring).map((i) => <p key={i.cat + i.slot}>↻ <b>{i.cat}</b> keeps failing in the {i.slot}: add a check task before that slot.</p>)}
      </Card>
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
        onChange={setChoice}
        labels={{ sampleNote: "Showing sample data. Try it with a real event of your own.", mineNote: "Showing your own plan.", useMine: "Use my plan", useSample: "Back to sample data", tryReal: "Plan a real event" }}
      />
      <nav aria-label="Data lab sections" className="mt-4 flex flex-wrap gap-2">
        {GROUPS.map(([name, first]) => <a key={name} href={`#lab-g${first}`} className="rounded-full border border-white/20 px-3 py-1 text-sm text-ivory/90 hover:bg-white/10">{name}</a>)}
        <Link href="/suite" className="rounded-full border border-white/20 px-3 py-1 text-sm text-ivory/90 hover:bg-white/10">Suite →</Link>
        <Link href="/insights" className="rounded-full border border-white/20 px-3 py-1 text-sm text-ivory/90 hover:bg-white/10">Insights →</Link>
      </nav>
      <p className="sr-only" aria-live="polite">Expected attendance {att.expected}. Chance of exceeding the budget {pct(br.pOver)}.</p>
      {GROUPS.map(([name, first], gi) => {
        const last = gi + 1 < GROUPS.length ? GROUPS[gi + 1][1] : LAST_CARD + 1;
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

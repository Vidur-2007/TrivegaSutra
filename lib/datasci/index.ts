/**
 * Data lab: 32 small, deterministic data-science models for event decisions.
 * No AI calls and no invented facts: every input is the plan, the playbook, or numbers the organiser types.
 * Where a model needs a prior (no-show rate, walk-in rate, transition odds) it is exported as an
 * ASSUMPTION constant so the UI can label it.
 */
import type { EventType, Plan, Playbook } from "@/lib/contracts";
import { costModel, monteCarloBudget, mulberry32, quantile, triangular } from "@/lib/analytics";

const tm = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
const hm = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(Math.round(m % 60)).padStart(2, "0")}`;
const mean = (a: number[]) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
const sd = (a: number[]) => { const m = mean(a); return a.length > 1 ? Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)) : 0; };
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const r0 = Math.round;
export const parseNums = (s: string) => s.split(/[\s,]+/).map(Number).filter((n) => Number.isFinite(n));

// ───────── 1. Attendance prediction (binomial + history variance) ─────────
export const NO_SHOW_PRIOR: Record<EventType, number> = { college_fest: 0.25, workshop: 0.2, birthday: 0.08, conference: 0.3, wedding: 0.1, corporate: 0.15, custom: 0.15 };
export function attendance(registered: number, history: number[], type: EventType) {
  const hist = history.filter((x) => x >= 0 && x < 1);
  const p = hist.length ? mean(hist) : NO_SHOW_PRIOR[type];
  const varRate = hist.length > 1 ? sd(hist) ** 2 : (p * 0.35) ** 2;
  const exp = registered * (1 - p);
  const sigma = Math.sqrt(registered * p * (1 - p) + registered ** 2 * varRate);
  return { expected: r0(exp), low: r0(Math.max(0, exp - 1.28 * sigma)), high: r0(Math.min(registered, exp + 1.28 * sigma)), noShowRate: p, basis: hist.length ? `${hist.length} past events` : "assumed prior for this event type" };
}

// ───────── 2. Registration velocity (moving average, regression, change points) ─────────
export function velocity(daily: number[], capacity: number, channels: Record<string, number> = {}) {
  const cum = daily.reduce<number[]>((a, x) => [...a, (a.at(-1) ?? 0) + x], []);
  const ma = daily.map((_, i) => mean(daily.slice(Math.max(0, i - 2), i + 1)));
  const last = daily.slice(-7);
  const xs = last.map((_, i) => i), mx = mean(xs), my = mean(last);
  const slope = xs.reduce((s, x, i) => s + (x - mx) * (last[i] - my), 0) / (xs.reduce((s, x) => s + (x - mx) ** 2, 0) || 1);
  const rate = Math.max(ma.at(-1) ?? 0, 0.01);
  const total = cum.at(-1) ?? 0;
  const daysToCap = total >= capacity ? 0 : Math.ceil((capacity - total) / rate);
  const s = sd(daily), m = mean(daily);
  const changes = daily.map((x, i) => ({ day: i + 1, z: s ? (x - m) / s : 0 })).filter((c) => Math.abs(c.z) >= 1.8).map((c) => ({ day: c.day, kind: c.z > 0 ? "spike" : "slowdown" }));
  const ranked = Object.entries(channels).sort((a, b) => b[1] - a[1]);
  return { total, perDay: +rate.toFixed(1), trend: slope > 0.3 ? "rising" : slope < -0.3 ? "slowing" : "steady", daysToCap, changes, ranked, promote: slope < -0.3 || daysToCap > 21 };
}

// ───────── 3. No-show risk by segment (aggregate only, logistic) ─────────
export type Segment = { label: string; registered: number; paid: boolean; reminded: boolean; daysAhead: number };
export const NO_SHOW_COEF = { intercept: -1.2, unpaid: 0.9, noReminder: 0.5, perWeekAhead: 0.15 };
export function noShowRisk(segs: Segment[]) {
  const rows = segs.map((s) => {
    const z = NO_SHOW_COEF.intercept + (s.paid ? 0 : NO_SHOW_COEF.unpaid) + (s.reminded ? 0 : NO_SHOW_COEF.noReminder) + NO_SHOW_COEF.perWeekAhead * (s.daysAhead / 7);
    const p = 1 / (1 + Math.exp(-z));
    return { ...s, p: +p.toFixed(2), expectedNoShows: r0(s.registered * p) };
  });
  const noShows = rows.reduce((t, r) => t + r.expectedNoShows, 0);
  return { rows, noShows, waitlistOffers: r0(noShows * 0.8), cateringFor: segs.reduce((t, s) => t + s.registered, 0) - noShows };
}

// ───────── 4. Session demand (share of crowd across parallel sessions) ─────────
export function sessionDemand(plan: Plan, attendees: number, interest: Record<string, number>, roomCap: Record<string, number>) {
  const acts = plan.schedule.filter((s) => s.kind === "activity" || s.kind === "ceremony");
  return acts.map((a) => {
    const parallel = acts.filter((b) => b.day === a.day && tm(b.start) < tm(a.end) && tm(a.start) < tm(b.end));
    const w = (id: string) => interest[id] ?? 1;
    const share = w(a.id) / parallel.reduce((t, b) => t + w(b.id), 0);
    const demand = r0(attendees * share * 0.9);
    const cap = roomCap[a.space] ?? plan.input.venueCapacity ?? plan.input.guests;
    return { id: a.id, title: a.title, space: a.space, parallel: parallel.length, demand, cap, over: demand > cap, advice: demand > cap ? (parallel.length > 1 ? "Repeat the session or move it to a bigger room" : "Move to a bigger room or add an overflow screen") : demand < cap * 0.3 ? "Room will feel empty; use a smaller space" : "Fits" };
  });
}

// ───────── 5. Walk-ins ─────────
export const WALK_IN_RATE: Record<EventType, [number, number]> = { college_fest: [0.15, 0.35], workshop: [0, 0.05], birthday: [0, 0.05], conference: [0.03, 0.1], wedding: [0.05, 0.15], corporate: [0, 0.03], custom: [0.05, 0.15] };
export function walkIns(type: EventType, registered: number, publicPromo: boolean, openEntry: boolean) {
  const [lo, hi] = WALK_IN_RATE[type];
  const k = (publicPromo ? 1.4 : 1) * (openEntry ? 1.5 : 0.6);
  return { low: r0(registered * lo * k), high: r0(registered * hi * k), mid: r0(registered * ((lo + hi) / 2) * k) };
}

// ───────── 6. Queue wait (M/M/c, Erlang C) ─────────
export function erlangC(lambda: number, mu: number, c: number) {
  const a = lambda / mu, rho = a / c;
  if (rho >= 1) return { pWait: 1, waitMin: Infinity, rho };
  let sum = 0, term = 1;
  for (let k = 0; k < c; k++) { if (k > 0) term *= a / k; sum += term; }
  const last = term * (a / c) / (1 - rho);
  const pWait = last / (sum + last);
  return { pWait, waitMin: pWait / (c * mu - lambda), rho };
}
export function queue(arrivalsPerMin: number, serviceMin: number, servers: number, targetMin: number) {
  const mu = 1 / serviceMin;
  const now = erlangC(arrivalsPerMin, mu, servers);
  let need = Math.max(1, Math.ceil(arrivalsPerMin * serviceMin));
  while (erlangC(arrivalsPerMin, mu, need).waitMin > targetMin && need < 200) need++;
  return { waitMin: Number.isFinite(now.waitMin) ? +now.waitMin.toFixed(1) : null, queueLen: Number.isFinite(now.waitMin) ? r0(now.waitMin * arrivalsPerMin) : null, utilisation: +Math.min(now.rho, 1).toFixed(2), serversNeeded: need };
}

// ───────── 7 + 8. Crowd density and venue utilisation (zone × time grid) ─────────
export function densityGrid(plan: Plan, attendees: number, cap: Record<string, number>, step = 30) {
  const day = plan.schedule.filter((s) => s.day === 1);
  const zones = [...new Set(day.map((s) => s.space))];
  const t0 = Math.min(...day.map((s) => tm(s.start))), t1 = Math.max(...day.map((s) => tm(s.end)));
  const slots: number[] = [];
  for (let t = t0; t < t1; t += step) slots.push(t);
  const capOf = (z: string) => cap[z] ?? plan.input.venueCapacity ?? plan.input.guests;
  const cells = zones.map((z) => slots.map((t) => {
    const live = day.filter((s) => tm(s.start) <= t && t < tm(s.end) && s.kind !== "setup" && s.kind !== "teardown");
    const here = live.filter((s) => s.space === z).length;
    return live.length ? (attendees * here) / live.length / capOf(z) : 0;
  }));
  const util = zones.map((z, i) => {
    const row = cells[i], used = row.filter((x) => x > 0);
    return { zone: z, avg: r0(mean(used) * 100), peak: r0(Math.max(0, ...row) * 100), idle: r0((1 - used.length / row.length) * 100), peakAt: hm(slots[row.indexOf(Math.max(...row))]) };
  });
  const msg = util.filter((u) => u.peak >= 90).map((u) => `${u.zone} reaches ${u.peak}% of capacity at ${u.peakAt}`)
    .concat(util.filter((u) => u.peak > 0 && u.avg < 50).map((u) => `${u.zone} is under-used (${u.avg}% average when in use)`));
  return { zones, slots: slots.map(hm), cells, util, msg };
}

// ───────── 9. Crowd movement (Markov chain) ─────────
export const MOVE_STATES = ["Session", "Food", "Networking", "Exit"] as const;
export const MOVE_MATRIX = [ // rows = from, labelled assumption
  [0.35, 0.35, 0.2, 0.1],
  [0.4, 0.15, 0.35, 0.1],
  [0.45, 0.2, 0.25, 0.1],
  [0, 0, 0, 1],
];
export function movement(crowd: number, from: number, steps: number, m = MOVE_MATRIX) {
  let v = MOVE_STATES.map((_, i) => (i === from ? crowd : 0));
  const out = [v];
  for (let s = 0; s < steps; s++) { v = MOVE_STATES.map((_, j) => v.reduce((t, x, i) => t + x * m[i][j], 0)); out.push(v.map(r0)); }
  return out.map((row) => row.map(r0));
}

// ───────── 10. Gate load (triangular arrivals, fluid queue) ─────────
export function gateLoad(attendees: number, windowMin: number, gates: number, perGatePerMin: number, peakAt = 0.6) {
  const arr: number[] = [];
  for (let t = 0; t < windowMin; t++) {
    const f = (x: number) => (x <= peakAt ? (x * x) / peakAt : 1 - ((1 - x) ** 2) / (1 - peakAt));
    arr.push(attendees * (f((t + 1) / windowMin) - f(t / windowMin)));
  }
  let q = 0, maxQ = 0, maxAt = 0;
  arr.forEach((a, t) => { q = Math.max(0, q + a - gates * perGatePerMin); if (q > maxQ) { maxQ = q; maxAt = t; } });
  const peakRate = Math.max(...arr);
  return { peakPerMin: r0(peakRate), maxQueue: r0(maxQ), maxQueueAtMin: maxAt, worstWaitMin: +(maxQ / (gates * perGatePerMin)).toFixed(1), gatesNeeded: Math.ceil(peakRate / perGatePerMin), exitRushPerMin: r0((attendees * 0.7) / 15) };
}

// ───────── 11. Expense anomalies (robust z, playbook range, duplicates) ─────────
export type Expense = { category: string; amount: number; note?: string };
export function anomalies(plan: Plan, pb: Playbook, expenses: Expense[]) {
  const out: { what: string; why: string }[] = [];
  for (const b of costModel(plan, pb).bands) {
    const line = plan.budget.lines.find((l) => l.category === b.category);
    if (line && line.amount > b.max * 1.15) out.push({ what: `${line.category} ₹${line.amount.toLocaleString("en-IN")}`, why: `above the playbook range (₹${r0(b.min).toLocaleString("en-IN")}–₹${r0(b.max).toLocaleString("en-IN")})` });
  }
  const amts = expenses.map((e) => e.amount), med = quantile([...amts].sort((a, b) => a - b), 0.5);
  const mad = quantile(amts.map((a) => Math.abs(a - med)).sort((a, b) => a - b), 0.5) || 1;
  expenses.forEach((e, i) => {
    const z = (0.6745 * (e.amount - med)) / mad;
    if (z > 3.5) out.push({ what: `${e.category} ₹${e.amount.toLocaleString("en-IN")}`, why: `outlier (robust z ${z.toFixed(1)} against the other expenses)` });
    if (expenses.findIndex((f) => f.category === e.category && f.amount === e.amount) < i) out.push({ what: `${e.category} ₹${e.amount.toLocaleString("en-IN")}`, why: "possible duplicate entry" });
  });
  return out;
}

// ───────── 12. Final cost (estimate at completion) ─────────
export function finalCost(plan: Plan, spent: Record<string, number>, pctDone: number) {
  const rows = plan.budget.lines.map((l) => {
    const s = spent[l.category] ?? 0, p = clamp(pctDone / 100, 0.05, 1);
    // blend: early on trust the plan, later trust the burn rate
    const burn = s / p, eac = r0(p * burn + (1 - p) * Math.max(l.amount, s));
    return { category: l.category, planned: l.amount, spent: s, eac, over: eac - l.amount };
  });
  const eac = rows.reduce((t, r) => t + r.eac, 0) + plan.budget.contingency;
  return { rows: rows.sort((a, b) => b.over - a.over), eac, budget: plan.input.budget, overrun: eac - plan.input.budget, drivers: rows.filter((r) => r.over > 0).slice(0, 3).map((r) => r.category) };
}

// ───────── 13. Budget risk with shocks (Monte Carlo) ─────────
export function budgetRisk(plan: Plan, pb: Playbook, shocks: { cateringPct: [number, number]; overtimeP: number; overtimeCost: number; transportP: number; transportCost: number }, runs = 2000) {
  const base = monteCarloBudget(plan, pb, runs);
  const rnd = mulberry32(7);
  const cat = plan.budget.lines.filter((l) => /cater|food/i.test(l.category)).reduce((t, l) => t + l.amount, 0);
  const totals: number[] = [];
  for (let i = 0; i < runs; i++) {
    const b = base.p50 + (base.p90 - base.p10) * (rnd() - 0.5);
    const c = cat * triangular(rnd(), shocks.cateringPct[0], (shocks.cateringPct[0] + shocks.cateringPct[1]) / 2, shocks.cateringPct[1]) / 100;
    totals.push(b + c + (rnd() < shocks.overtimeP ? shocks.overtimeCost : 0) + (rnd() < shocks.transportP ? shocks.transportCost : 0));
  }
  totals.sort((a, b) => a - b);
  return { p10: r0(quantile(totals, 0.1)), p50: r0(quantile(totals, 0.5)), p90: r0(quantile(totals, 0.9)), pOver: +(totals.filter((t) => t > base.budget).length / runs).toFixed(2), baseOver: base.pOverBudget };
}

// ───────── 14. Vendor price benchmark (normalised unit price vs range) ─────────
export function benchmark(quote: number, units: number, unitLo: number, unitHi: number) {
  const unit = quote / Math.max(units, 1);
  const pos = (unit - unitLo) / (unitHi - unitLo || 1);
  return { unit: r0(unit), percentile: r0(clamp(pos, 0, 1) * 100), verdict: pos > 1 ? "above range: negotiate" : pos < 0 ? "below range: check what is excluded" : pos > 0.7 ? "high end of range" : "fair" };
}

// ───────── 15 + 16. Revenue scenarios and break-even ─────────
export type Revenue = { ticket: number; sponsors: { amount: number; p: number }[]; stalls: number; stallFee: number; perHeadFnB: number; discountPct: number };
export function revenue(att: { low: number; expected: number; high: number }, r: Revenue) {
  const spons = r.sponsors.reduce((t, s) => t + s.amount * s.p, 0);
  const at = (n: number) => r0(n * r.ticket * (1 - r.discountPct / 100) + spons + r.stalls * r.stallFee + n * r.perHeadFnB);
  return { low: at(att.low), expected: at(att.expected), high: at(att.high), sponsorsExpected: r0(spons) };
}
export function breakEven(cost: number, r: Revenue, attendees: number, dailySales: number, sold: number) {
  const perHead = r.ticket * (1 - r.discountPct / 100) + r.perHeadFnB;
  const fixedIn = r.sponsors.reduce((t, s) => t + s.amount * s.p, 0) + r.stalls * r.stallFee;
  const need = perHead > 0 ? Math.max(0, Math.ceil((cost - fixedIn) / perHead)) : Infinity;
  const rev = fixedIn + perHead * attendees;
  return { ticketsNeeded: need, margin: rev ? +(((rev - cost) / rev) * 100).toFixed(1) : 0, costPerAttendee: r0(cost / Math.max(attendees, 1)), revenuePerAttendee: r0(rev / Math.max(attendees, 1)), discountCost: r0(r.ticket * (r.discountPct / 100) * attendees), daysToBreakEven: need === Infinity ? null : Math.max(0, Math.ceil((need - sold) / Math.max(dailySales, 0.01))) };
}

// ───────── 17. Vendor reliability (Beta-Binomial posterior) ─────────
export type VendorHist = { name: string; jobs: number; late: number; cancelled: number; avgRating: number; replyHours: number };
export function reliability(vs: VendorHist[]) {
  return vs.map((v) => {
    const pLate = (v.late + 1) / (v.jobs + 2), pCancel = (v.cancelled + 0.5) / (v.jobs + 5);
    const score = r0(100 * (1 - pLate) * (1 - pCancel * 3) * clamp(v.avgRating / 5, 0, 1) * (v.replyHours > 24 ? 0.9 : 1));
    return { ...v, pLate: +pLate.toFixed(2), pCancel: +pCancel.toFixed(2), score: clamp(score, 0, 100), confidence: v.jobs >= 10 ? "good" : v.jobs >= 3 ? "some" : "little history" };
  }).sort((a, b) => b.score - a.score);
}

// ───────── 18. Delivery delay (empirical quantiles) ─────────
export function deliveryDelay(pastDelaysDays: number[], neededBy: string) {
  const s = [...pastDelaysDays].sort((a, b) => a - b);
  const p50 = s.length ? quantile(s, 0.5) : 1, p90 = s.length ? quantile(s, 0.9) : 3;
  const d = new Date(`${neededBy}T00:00:00Z`); d.setUTCDate(d.getUTCDate() - Math.ceil(p90));
  return { p50: +p50.toFixed(1), p90: +p90.toFixed(1), onTimeIfPromisedOnDay: s.length ? +(s.filter((x) => x <= 0).length / s.length).toFixed(2) : null, orderDeliveryBy: d.toISOString().slice(0, 10) };
}

// ───────── 19 + 20. Inventory and food (newsvendor with safety stock) ─────────
const Z = { 0.9: 1.28, 0.95: 1.645, 0.99: 2.33 } as const;
export function inventory(plan: Plan, att: { expected: number; low: number; high: number }, service: keyof typeof Z = 0.95) {
  const q = plan.quantities, g = plan.input.guests, sigma = (att.high - att.low) / 2.56;
  const per = (x: number) => x / g;
  const items: [string, number][] = [["Food portions", q.foodPortions], ["Water (litres)", q.waterLitres], ["Chairs", q.chairs], ["Badges / wristbands", g], ["Certificates", g]];
  return items.map(([name, planned]) => ({ name, planned, recommended: Math.ceil(per(planned) * (att.expected + Z[service] * sigma)) }));
}
export function foodWaste(portions: number, att: { expected: number; low: number; high: number }, perHead: number, bufferPct: number, runs = 2000) {
  const rnd = mulberry32(11), sigma = (att.high - att.low) / 2.56;
  let waste = 0, short = 0;
  for (let i = 0; i < runs; i++) {
    const u = Math.max(rnd(), 1e-9), v = rnd();
    const n = att.expected + sigma * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    const eaten = n * perHead * triangular(rnd(), 0.85, 1, 1.1);
    waste += Math.max(0, portions - eaten); if (eaten > portions) short++;
  }
  const rec = Math.ceil(att.expected * perHead * (1 + bufferPct / 100));
  return { expectedWaste: r0(waste / runs), pShort: +(short / runs).toFixed(2), recommended: rec };
}

// ───────── 21. Volunteer allocation (greedy, no overlaps, balanced) ─────────
export type Volunteer = { name: string; skills: string[]; from: string; to: string };
export function allocate(plan: Plan, vols: Volunteer[], perShift = 2) {
  const shifts = plan.schedule.filter((s) => s.day === 1 && s.kind !== "break");
  const load = new Map(vols.map((v) => [v.name, 0]));
  const busy = new Map<string, [number, number][]>(vols.map((v) => [v.name, []]));
  const out = shifts.map((s) => {
    const a = tm(s.start), b = tm(s.end);
    const fit = vols.filter((v) => tm(v.from) <= a && b <= tm(v.to) && !busy.get(v.name)!.some(([x, y]) => x < b && a < y))
      .sort((x, y) => (Number(y.skills.some((k) => s.ownerRole.toLowerCase().includes(k.toLowerCase()) || s.kind === k)) - Number(x.skills.some((k) => s.ownerRole.toLowerCase().includes(k.toLowerCase()) || s.kind === k))) || load.get(x.name)! - load.get(y.name)!)
      .slice(0, perShift);
    fit.forEach((v) => { busy.get(v.name)!.push([a, b]); load.set(v.name, load.get(v.name)! + (b - a)); });
    return { shift: `${s.start} ${s.title}`, space: s.space, people: fit.map((v) => v.name), short: perShift - fit.length };
  });
  return { out, hours: [...load].map(([n, m]) => ({ name: n, hours: +(m / 60).toFixed(1) })), understaffed: out.filter((o) => o.short > 0).map((o) => o.space) };
}

// ───────── 22. Engagement score (weighted, normalised) ─────────
export const ENGAGE_W = { sessions: 0.35, workshops: 0.25, polls: 0.15, feedback: 0.15, activities: 0.1 };
export function engagement(rows: { name: string; sessions: number; workshops: number; polls: number; feedback: number; activities: number }[]) {
  const keys = Object.keys(ENGAGE_W) as (keyof typeof ENGAGE_W)[];
  const max = Object.fromEntries(keys.map((k) => [k, Math.max(1, ...rows.map((r) => r[k]))]));
  const scored = rows.map((r) => ({ name: r.name, score: r0(100 * keys.reduce((t, k) => t + ENGAGE_W[k] * (r[k] / max[k]), 0)) }));
  return { scored, overall: r0(mean(scored.map((s) => s.score))) };
}

// ───────── 23. Session drop-off (logistic heuristic on schedule features) ─────────
export function dropOff(plan: Plan) {
  const day = plan.schedule.filter((s) => s.kind === "activity" || s.kind === "ceremony");
  const lastEnd = Math.max(...plan.schedule.map((s) => tm(s.end)));
  const meals = plan.schedule.filter((s) => s.kind === "meal");
  return day.map((s) => {
    const dur = tm(s.end) - tm(s.start);
    const afterMeal = meals.some((m) => tm(m.end) <= tm(s.start) && tm(s.start) - tm(m.end) <= 30);
    const late = lastEnd - tm(s.end) <= 45;
    const z = -2.2 + 0.012 * Math.max(0, dur - 45) + (afterMeal ? 0.5 : 0) + (late ? 0.7 : 0);
    const p = 1 / (1 + Math.exp(-z));
    return { title: s.title, start: s.start, dur, drop: r0(p * 100), why: [dur > 90 && "long", afterMeal && "right after a meal", late && "near the end"].filter(Boolean).join(", ") || "none" };
  }).sort((a, b) => b.drop - a.drop);
}

// ───────── 24. Satisfaction (linear model, contributions shown) ─────────
export const SAT_W = { base: 3.6, sessionRating: 0.35, foodRating: 0.2, comfort: 0.15, queueMin: -0.025, delayMin: -0.015 };
export function satisfaction(x: { sessionRating: number; foodRating: number; comfort: number; queueMin: number; delayMin: number }) {
  const parts = [
    ["Sessions", SAT_W.sessionRating * (x.sessionRating - 3)], ["Food", SAT_W.foodRating * (x.foodRating - 3)], ["Venue comfort", SAT_W.comfort * (x.comfort - 3)],
    ["Queues", SAT_W.queueMin * Math.max(0, x.queueMin - 5)], ["Delays", SAT_W.delayMin * x.delayMin],
  ] as [string, number][];
  return { score: +clamp(SAT_W.base + parts.reduce((t, [, v]) => t + v, 0), 1, 5).toFixed(1), parts: parts.map(([k, v]) => ({ k, v: +v.toFixed(2) })) };
}

// ───────── 25 + 26. Feedback topics (term frequency clustering) and sentiment trend ─────────
const STOP = new Set("the a an and or but was were is are to of in on at for it this that with very so too we i our my be had have not no".split(" "));
export function topics(text: string, k = 6) {
  const lines = text.split(/\n+/).map((l) => l.toLowerCase().replace(/^\d{1,2}:\d{2}\s*/, "")).filter(Boolean);
  const df = new Map<string, number>();
  lines.forEach((l) => new Set(l.match(/[a-zऀ-౿]{3,}/g) ?? []).forEach((w) => !STOP.has(w) && df.set(w, (df.get(w) ?? 0) + 1)));
  return [...df].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, k).map(([w, n]) => ({ topic: w, mentions: n, examples: lines.filter((l) => l.includes(w)).slice(0, 2) }));
}
const POS = /good|great|love|nice|excellent|amazing|smooth|clean|tasty|fun|awesome|helpful|fast/i;
const NEG = /bad|poor|late|delay|long|queue|cold|dirty|crowd|loud|noisy|hot|ran out|short|confus|rude|slow|broken|worst/i;
export function sentimentTrend(text: string) {
  const pts = text.split(/\n+/).map((l) => l.match(/^(\d{1,2}:\d{2})\s+(.*)$/)).filter((m): m is RegExpMatchArray => !!m)
    .map((m) => ({ t: m[1], s: (POS.test(m[2]) ? 1 : 0) - (NEG.test(m[2]) ? 1 : 0) })).sort((a, b) => tm(a.t) - tm(b.t));
  const byHour = new Map<string, number[]>();
  pts.forEach((p) => { const h = p.t.padStart(5, "0").slice(0, 2) + ":00"; byHour.set(h, [...(byHour.get(h) ?? []), p.s]); });
  const series = [...byHour].map(([h, v]) => ({ hour: h, score: +mean(v).toFixed(2), n: v.length }));
  const dips = series.filter((s, i) => i > 0 && s.score - series[i - 1].score <= -0.5).map((s) => s.hour);
  return { series, dips };
}

// ───────── 27. Journey clustering (k-means, deterministic init) ─────────
export const JOURNEY_DIMS = ["Workshops", "Talks", "Competitions", "Performances", "Food stalls"] as const;
export function kmeans(points: number[][], k = 3, iters = 25) {
  if (!points.length) return { labels: [], centroids: [], names: [], sizes: [] };
  k = Math.min(k, points.length);
  let c = Array.from({ length: k }, (_, i) => points[Math.floor((i * points.length) / k)].slice());
  let labels: number[] = [];
  for (let it = 0; it < iters; it++) {
    labels = points.map((p) => c.map((q) => q.reduce((t, x, j) => t + (x - p[j]) ** 2, 0)).reduce((bi, d, i, a) => (d < a[bi] ? i : bi), 0));
    c = c.map((q, ci) => { const mem = points.filter((_, i) => labels[i] === ci); return mem.length ? q.map((_, j) => mean(mem.map((m) => m[j]))) : q; });
  }
  const names = c.map((q) => `${JOURNEY_DIMS[q.indexOf(Math.max(...q))]}-focused`);
  return { labels, centroids: c.map((q) => q.map((x) => +x.toFixed(1))), names, sizes: c.map((_, i) => labels.filter((l) => l === i).length) };
}

// ───────── 28. Risk probability (likelihood → p, independence) ─────────
export const LIKELIHOOD_P = [0, 0.05, 0.15, 0.3, 0.5, 0.7];
export function riskProbability(plan: Plan) {
  const rows = plan.risks.map((r) => ({ title: r.title, category: r.category, p: LIKELIHOOD_P[r.likelihood], expectedHarm: +(LIKELIHOOD_P[r.likelihood] * r.severity).toFixed(2) })).sort((a, b) => b.expectedHarm - a.expectedHarm);
  const cats = [...new Set(rows.map((r) => r.category))].map((c) => ({ category: c, p: +(1 - rows.filter((r) => r.category === c).reduce((t, r) => t * (1 - r.p), 1)).toFixed(2) }));
  return { rows, cats, pAny: +(1 - rows.reduce((t, r) => t * (1 - r.p), 1)).toFixed(2) };
}

// ───────── 29. Risk propagation (dependency graph BFS) ─────────
export function propagate(plan: Plan, taskId: string, delayDays: number) {
  const kids = new Map<string, string[]>();
  plan.checklist.forEach((t) => t.dependsOn.forEach((d) => kids.set(d, [...(kids.get(d) ?? []), t.id])));
  const byId = new Map(plan.checklist.map((t) => [t.id, t]));
  const hit = new Map<string, number>([[taskId, delayDays]]);
  const q = [taskId];
  while (q.length) {
    const id = q.shift()!;
    for (const k of kids.get(id) ?? []) {
      const slack = plan.criticalPath?.includes(k) ? 0 : 1; // tasks off the critical path absorb about a day
      const d = Math.max(0, hit.get(id)! - slack);
      if (d > (hit.get(k) ?? -1)) { hit.set(k, d); q.push(k); }
    }
  }
  hit.delete(taskId);
  const rows = [...hit].map(([id, d]) => ({ id, title: byId.get(id)?.title ?? id, delay: d, critical: !!plan.criticalPath?.includes(id) })).sort((a, b) => b.delay - a.delay);
  return { rows, critical: rows.filter((r) => r.critical && r.delay > 0).length, eventSlip: Math.max(0, ...rows.filter((r) => r.critical).map((r) => r.delay)) };
}

// ───────── 30. Critical path risk (PERT + Monte Carlo) ─────────
export function pertRisk(plan: Plan, today: string, runs = 1500) {
  const tasks = plan.checklist.filter((t) => !t.eventDay && t.status !== "done");
  const ids = new Set(tasks.map((t) => t.id));
  const daysLeft = Math.round((Date.parse(`${plan.input.date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 864e5);
  const rnd = mulberry32(3);
  const order: typeof tasks = [];
  const seen = new Set<string>();
  const visit = (t: (typeof tasks)[number], stack = new Set<string>()) => {
    if (seen.has(t.id) || stack.has(t.id)) return; stack.add(t.id);
    t.dependsOn.filter((d) => ids.has(d)).forEach((d) => visit(tasks.find((x) => x.id === d)!, stack));
    seen.add(t.id); order.push(t);
  };
  tasks.forEach((t) => visit(t));
  const finish: number[] = [];
  const crit = new Map<string, number>();
  for (let i = 0; i < runs; i++) {
    const end = new Map<string, number>(), from = new Map<string, string | null>();
    for (const t of order) {
      const d = triangular(rnd(), t.durationDays * 0.8, t.durationDays, t.durationDays * 1.6);
      const pre = t.dependsOn.filter((x) => end.has(x));
      const startPre = pre.reduce<[number, string | null]>((m, x) => (end.get(x)! > m[0] ? [end.get(x)!, x] : m), [0, null]);
      end.set(t.id, startPre[0] + d); from.set(t.id, startPre[1]);
    }
    const last = [...end].reduce<[string | null, number]>((m, [k, v]) => (v > m[1] ? [k, v] : m), [null, 0]);
    finish.push(last[1]);
    for (let id = last[0]; id; id = from.get(id) ?? null) crit.set(id, (crit.get(id) ?? 0) + 1);
  }
  finish.sort((a, b) => a - b);
  const pLate = daysLeft > 0 ? finish.filter((f) => f > daysLeft).length / runs : 1;
  return { daysLeft, p50: +quantile(finish, 0.5).toFixed(1), p90: +quantile(finish, 0.9).toFixed(1), pLate: +pLate.toFixed(2), critical: [...crit].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, n]) => ({ title: tasks.find((t) => t.id === id)?.title ?? id, pct: r0((n / runs) * 100) })) };
}

// ───────── 31. Weather impact (scenario model) ─────────
export function weatherImpact(plan: Plan, rainPct: number, attendees: number) {
  const exposed = plan.input.venueType === "outdoor" ? 1 : plan.input.venueType === "mixed" ? 0.5 : 0.1;
  const p = rainPct / 100;
  const drop = p * exposed * 0.2;
  return { expectedAttendance: r0(attendees * (1 - drop)), indoorDemand: r0(attendees * p * exposed), transportDelayMin: r0(p * 25), activate: p * exposed >= 0.3, trigger: `Switch to the indoor plan when rain chance × outdoor share ≥ 30% (now ${r0(p * exposed * 100)}%)` };
}

// ───────── 32. Incident pattern mining (frequency by category × slot) ─────────
export function incidents(text: string) {
  const rows = text.split(/\n+/).map((l) => l.match(/^(?:(\d{1,2}:\d{2})\s+)?([^:]+):\s*(.*)$/)).filter((m): m is RegExpMatchArray => !!m)
    .map((m) => ({ slot: m[1] ? (tm(m[1]) < 720 ? "morning" : tm(m[1]) < 960 ? "afternoon" : "evening") : "any time", cat: m[2].trim().toLowerCase(), text: m[3] }));
  const groups = new Map<string, number>();
  rows.forEach((r) => groups.set(`${r.cat}|${r.slot}`, (groups.get(`${r.cat}|${r.slot}`) ?? 0) + 1));
  return [...groups].map(([k, n]) => { const [cat, slot] = k.split("|"); return { cat, slot, n, recurring: n >= 2 }; }).sort((a, b) => b.n - a.n);
}

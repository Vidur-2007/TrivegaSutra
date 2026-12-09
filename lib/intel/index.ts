/**
 * Event Intelligence Suite: small, deterministic versions of many "event intelligence" ideas.
 * No model calls and no invented data: every number comes from the plan, the playbook, the rule
 * checks, or values the organiser types in; every assumption is returned with a label.
 */
import type { Plan, Playbook, Task } from "@/lib/contracts";
import { CHECK_DEFS, runChecks } from "@/lib/engine";
import { findCategory, inr, labelsMatch, toMin } from "@/lib/engine/util";

const pct = (n: number, d: number) => (d > 0 ? Math.round((n / d) * 100) : 100);
const dayDiff = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
const words = (s: string) => s.toLowerCase().match(/[a-zऀ-෿]{3,}/g) ?? [];

// ───────────── 10. readiness score ─────────────
export type ReadinessPart = { key: string; label: string; pct: number; basis: string };
export function readiness(plan: Plan, done: Set<string>, weights: Record<string, number> = {}): { score: number; parts: ReadinessPart[] } {
  const isDone = (t: Task) => t.status === "done" || done.has(t.id);
  const vendor = plan.checklist.filter((t) => /confirm|book|order|vendor|hire|rent/i.test(t.title));
  const { checks } = runChecks({ ...plan }, plan.input);
  const a11y = checks.filter((c) => c.id.startsWith("a11y."));
  const serious = plan.risks.filter((r) => r.severity * r.likelihood >= 8);
  const parts: ReadinessPart[] = [
    { key: "tasks", label: "Team task completion", pct: pct(plan.checklist.filter(isDone).length, plan.checklist.length), basis: `${plan.checklist.filter(isDone).length} of ${plan.checklist.length} tasks done` },
    { key: "vendors", label: "Vendor confirmation", pct: pct(vendor.filter(isDone).length, vendor.length), basis: `${vendor.filter(isDone).length} of ${vendor.length} confirm/book tasks done` },
    { key: "safety", label: "Safety and risk readiness", pct: pct(serious.filter((r) => r.mitigation.trim()).length, serious.length), basis: `${serious.length} risks scoring 8+ (severity × likelihood); share with a mitigation` },
    { key: "plan", label: "Plan quality (rule checks)", pct: pct(checks.filter((c) => c.passed).length, checks.length), basis: `${checks.filter((c) => c.passed).length} of ${checks.length} rule checks pass` },
    { key: "a11y", label: "Accessibility", pct: pct(a11y.filter((c) => c.passed).length, a11y.length), basis: `${a11y.filter((c) => c.passed).length} of ${a11y.length} accessibility checks pass` },
  ];
  const w = (k: string) => weights[k] ?? 1;
  const tw = parts.reduce((s, p) => s + w(p.key), 0) || 1;
  return { score: Math.round(parts.reduce((s, p) => s + p.pct * w(p.key), 0) / tw), parts };
}

// ───────────── 4. autopilot ─────────────
export type Action = { taskId: string; title: string; ownerRole: string; why: string; escalate: boolean };
export function autopilot(plan: Plan, today: string, done: Set<string>): { overdue: Action[]; blocked: Action[]; next: Action[] } {
  const open = plan.checklist.filter((t) => t.status !== "done" && !done.has(t.id));
  const critical = new Set(plan.criticalPath ?? []);
  const overdue = open
    .filter((t) => t.dueDate && t.dueDate < today)
    .map((t) => {
      const late = dayDiff(t.dueDate!, today);
      return { taskId: t.id, title: t.title, ownerRole: t.ownerRole, why: `Due ${t.dueDate}, ${late} day(s) late`, escalate: late >= 3 || t.priority === "high" };
    });
  const overdueIds = new Set(overdue.map((o) => o.taskId));
  const blocked = open
    .filter((t) => t.dependsOn.some((d) => overdueIds.has(d)))
    .map((t) => ({ taskId: t.id, title: t.title, ownerRole: t.ownerRole, why: `Waits on overdue ${t.dependsOn.filter((d) => overdueIds.has(d)).join(", ")}`, escalate: critical.has(t.id) }));
  const ready = open.filter((t) => t.dependsOn.every((d) => done.has(d) || plan.checklist.find((x) => x.id === d)?.status === "done"));
  const next = ready
    .sort((a, b) => Number(critical.has(b.id)) - Number(critical.has(a.id)) || (a.dueDate ?? "9").localeCompare(b.dueDate ?? "9"))
    .slice(0, 3)
    .map((t) => ({ taskId: t.id, title: t.title, ownerRole: t.ownerRole, why: `${critical.has(t.id) ? "On the critical path; " : ""}all prerequisites done; due ${t.dueDate ?? "—"}`, escalate: false }));
  return { overdue, blocked, next };
}

// ───────────── 2 + 13. crowd flow and check-in queue ─────────────
export type CrowdOpts = { guests: number; arrivalWindowMin: number; counters: number; serviceSec: number };
export function checkIn(o: CrowdOpts) {
  const lambda = o.guests / Math.max(1, o.arrivalWindowMin); // guests per minute
  const mu = 60 / Math.max(1, o.serviceSec); // per counter per minute
  const rho = lambda / (o.counters * mu);
  const needed = Math.ceil(lambda / (mu * 0.85));
  const queue = rho >= 1 ? Math.round((lambda - o.counters * mu) * o.arrivalWindowMin) : 0;
  const waitMin = rho >= 1 ? Math.round(queue / (o.counters * mu)) : Math.round((rho / (mu * (1 - rho))) * 10) / 10;
  return { perMinute: Math.round(lambda * 10) / 10, utilisation: Math.round(rho * 100), countersNeeded: needed, peakQueue: queue, waitMin };
}
/** Guests split evenly across the programme items running at each half hour (assumption, labelled). */
export function crowdBySlot(plan: Plan, guests = plan.input.guests) {
  const out: { time: string; active: { space: string; title: string }[]; perSpace: number }[] = [];
  for (let m = toMin(plan.input.startTime); m < toMin(plan.input.endTime); m += 30) {
    const active = plan.schedule.filter((s) => s.day === 1 && s.kind !== "setup" && s.kind !== "teardown" && toMin(s.start) <= m && m < toMin(s.end));
    const time = `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
    out.push({ time, active: active.map((s) => ({ space: s.space, title: s.title })), perSpace: active.length ? Math.round(guests / active.length) : guests });
  }
  return out;
}

// ───────────── 5. multi-objective score ─────────────
export function objectives(plan: Plan, weights: Record<string, number>) {
  const { checks } = runChecks({ ...plan }, plan.input);
  const share = (prefix: string) => pct(checks.filter((c) => c.id.startsWith(prefix) && c.passed).length, checks.filter((c) => c.id.startsWith(prefix)).length);
  const avgRisk = plan.risks.length ? plan.risks.reduce((s, r) => s + r.severity * r.likelihood, 0) / plan.risks.length : 0;
  const cont = plan.budget.total ? plan.budget.contingency / plan.budget.total : 0;
  const goals = [
    { key: "cost", label: "Cost control", score: Math.min(100, Math.round((cont / 0.1) * 100)), basis: `Contingency ${Math.round(cont * 100)} % of budget (10 % = 100)` },
    { key: "time", label: "Schedule robustness", score: share("schedule."), basis: "Share of schedule checks passed" },
    { key: "risk", label: "Low risk", score: Math.round(100 - (avgRisk / 25) * 100), basis: `Average risk score ${avgRisk.toFixed(1)} of 25` },
    { key: "a11y", label: "Accessibility", score: share("a11y."), basis: "Share of accessibility checks passed" },
    { key: "budget", label: "Budget soundness", score: share("budget."), basis: "Share of budget checks passed" },
  ];
  const tw = goals.reduce((s, g) => s + (weights[g.key] ?? 1), 0) || 1;
  return { goals, total: Math.round(goals.reduce((s, g) => s + g.score * (weights[g.key] ?? 1), 0) / tw) };
}

// ───────────── 6. vendor reliability ─────────────
export type Vendor = { name: string; price: number; onTimePct: number; cancellations: number; jobs: number; rating: number };
export function scoreVendors(vs: Vendor[]) {
  const minPrice = Math.min(...vs.filter((v) => v.price > 0).map((v) => v.price));
  return vs
    .map((v) => {
      const reliability = 0.6 * (v.onTimePct / 100) + 0.4 * (1 - v.cancellations / Math.max(1, v.jobs));
      const score = Math.round(100 * (0.45 * reliability + 0.25 * (v.rating / 5) + 0.3 * (v.price > 0 ? minPrice / v.price : 0)));
      return { ...v, reliability: Math.round(reliability * 100), score };
    })
    .sort((a, b) => b.score - a.score);
}

// ───────────── 7. negotiation helper ─────────────
export function negotiate(plan: Plan, playbook: Playbook, category: string, quote: number) {
  const line = plan.budget.lines.find((l) => labelsMatch(l.category, category));
  const band = findCategory(playbook, category);
  const g = plan.input.guests;
  const target = Math.min(line?.amount ?? Infinity, band ? band.perGuestTypical * g : Infinity);
  const max = Math.max(line?.amount ?? 0, band ? Math.min(band.perGuestMax * g, (line?.amount ?? 0) + plan.budget.contingency) : 0);
  if (!Number.isFinite(target)) return null;
  const above = Math.round(((quote - target) / target) * 100);
  const msg =
    above <= 0
      ? `The quote of ${inr(quote)} is within our planned ${inr(target)}. Please confirm the inclusions (GST, delivery, setup) in writing.`
      : `Thank you for the quote of ${inr(quote)} for ${g} guests. Our planned amount for ${category.toLowerCase()} is ${inr(target)}. Could you offer a revised package near ${inr(target)}, for example by adjusting the menu or service hours? Our maximum is ${inr(max)}.`;
  return { line: line?.category ?? category, target, max, abovePct: above, message: msg, basis: "Target = min(budget line, playbook typical × guests); maximum = line + contingency, capped at playbook max × guests (planning estimates)" };
}

// ───────────── 8. budget leak detector ─────────────
const LEAKS: [string, RegExp][] = [
  ["GST and service charges", /gst|tax|service charge/i],
  ["Transport and delivery", /transport|delivery|logistic|travel/i],
  ["Setup and dismantling", /setup|set-up|dismantl|teardown|labou?r/i],
  ["Generator and electricity", /generator|power|electric/i],
  ["Security deposits", /deposit|advance/i],
  ["Overtime charges", /overtime|extra hour/i],
  ["Last-minute purchases", /misc|contingency|petty|last.minute/i],
];
export function budgetLeaks(plan: Plan) {
  const text = [...plan.budget.lines.map((l) => `${l.category} ${l.rationale}`), ...plan.checklist.map((t) => t.title)].join(" \n ");
  return LEAKS.map(([label, re]) => ({ label, covered: re.test(text) || (label.startsWith("Last") && plan.budget.contingency > 0) }));
}

// ───────────── 12. concierge (answers from plan data only) ─────────────
export function concierge(plan: Plan, q: string): string[] {
  const qs = q.toLowerCase();
  const out: string[] = [];
  if (/water|drink/.test(qs)) out.push(`Water is planned at ${plan.quantities.waterLitres.toLocaleString("en-IN")} L for the day (planning estimate).`);
  if (/lunch|food|eat|meal|snack/.test(qs)) plan.schedule.filter((s) => s.kind === "meal" || s.kind === "break").forEach((s) => out.push(`${s.title}: ${s.start}–${s.end} at ${s.space}.`));
  if (/lost|contact|help|who/.test(qs)) out.push(`Contacts by role: ${[...new Set(plan.schedule.map((s) => s.ownerRole))].join(", ")}.`);
  const qw = new Set(words(qs));
  const hits = plan.schedule.map((s) => ({ s, n: words(`${s.title} ${s.space}`).filter((w) => qw.has(w)).length })).filter((h) => h.n > 0).sort((a, b) => b.n - a.n).slice(0, 3);
  hits.forEach(({ s }) => out.push(`${s.title}: ${s.start}–${s.end} at ${s.space} (contact: ${s.ownerRole}).`));
  if (/next|now/.test(qs)) {
    const upcoming = [...plan.schedule].filter((s) => s.kind !== "setup").sort((a, b) => a.start.localeCompare(b.start));
    if (upcoming[0]) out.push(`The programme starts with ${upcoming[0].title} at ${upcoming[0].start}.`);
  }
  return out.length ? [...new Set(out)] : ["I can only answer from this plan: try asking about a session, a space, food, water or contacts."];
}

// ───────────── 14. sentiment radar ─────────────
const POS = /good|great|loved|love|nice|excellent|amazing|smooth|clean|tasty|fun|awesome|अच्छा|बढ़िया|బాగుంది/i;
const NEG = /bad|poor|late|delay|long|queue|line|cold|dirty|crowd|loud|noisy|hot|ran out|shortage|confus|rude|slow|broken|खराब|देर|బాగాలేదు|ఆలస్యం/i;
const TOPICS: [string, RegExp][] = [["Food", /food|lunch|meal|snack|tea|catering|खाना|భోజనం/i], ["Queues and entry", /queue|line|entry|registration|wait|gate/i], ["Sound and stage", /sound|mic|stage|loud|audio/i], ["Seating and space", /seat|chair|crowd|space/i], ["Toilets and water", /toilet|washroom|water/i], ["Schedule", /late|delay|time|schedule|start/i]];
export function sentiment(text: string) {
  const lines = text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  const scored = lines.map((l) => ({ text: l, polarity: (POS.test(l) ? 1 : 0) - (NEG.test(l) ? 1 : 0), topics: TOPICS.filter(([, re]) => re.test(l)).map(([t]) => t) }));
  const topics = TOPICS.map(([t]) => {
    const rows = scored.filter((s) => s.topics.includes(t));
    return { topic: t, mentions: rows.length, negative: rows.filter((r) => r.polarity < 0).length, positive: rows.filter((r) => r.polarity > 0).length };
  }).filter((t) => t.mentions > 0);
  return { total: lines.length, positive: scored.filter((s) => s.polarity > 0).length, negative: scored.filter((s) => s.polarity < 0).length, topics, alerts: topics.filter((t) => t.negative >= 2 && t.negative >= t.positive).map((t) => `${t.topic}: ${t.negative} complaints`) };
}

// ───────────── 1. Event DNA (lessons from past events, pasted text) ─────────────
const LESSONS: [RegExp, string, string][] = [
  [/registration|check.?in|entry|queue/i, "Entry or registration delays", "Add check-in counters and stagger arrivals (see the check-in queue estimate)."],
  [/food (ran out|short)|shortage|ran out/i, "Food ran short", "Keep the wastage buffer at 10 % or more and confirm portions against the final RSVP count."],
  [/late start|started late|delay/i, "Late start", "Book setup to end at least 10 minutes before opening and confirm vendor arrival times."],
  [/rain|weather|heat|sun/i, "Weather disruption", "Use a mixed or indoor backup space and check the forecast in the plan's Risks tab."],
  [/over ?budget|overspen|extra cost/i, "Overspend", "Keep contingency at 8–10 % and check the Insights overspend probability before booking."],
  [/sound|mic|audio/i, "Sound problems", "Add a sound check task on the event day and a buffer before the first stage slot."],
  [/toilet|washroom|water/i, "Water or toilet complaints", "Check the water quantity and add a facilities task with an owner."],
];
export function eventDNA(text: string) {
  return LESSONS.filter(([re]) => re.test(text)).map(([, issue, fix]) => ({ issue, fix }));
}

// ───────────── 15. accessibility intelligence ─────────────
export function accessibilityIntel(plan: Plan) {
  const a = plan.input.accessibility;
  const text = [...plan.checklist.map((t) => t.title), ...plan.budget.lines.map((l) => l.category)].join(" ");
  const item = (need: string, stated: boolean, re: RegExp) => ({ need, stated, covered: re.test(text) });
  return {
    needs: [
      item("Wheelchair access (ramp, step-free route)", a.wheelchairUsers > 0, /ramp|wheelchair|step.free/i),
      item("Hearing support (interpreter, captions)", a.hearingSupport, /interpreter|sign language|caption/i),
      item("Visual support (large print, audio)", a.visualSupport, /large.print|braille|audio/i),
      item("Quiet room", a.quietRoom, /quiet|sensory/i),
      item("Accessible toilet", a.wheelchairUsers > 0, /accessible toilet|accessible washroom/i),
    ],
    unknown: ["Accessible emergency exits", "Dietary requirements", "Rest areas with seating"].filter((u) => !new RegExp(u.split(" ")[0], "i").test(text)),
  };
}

// ───────────── 17. evidence and confidence for quantities ─────────────
export function quantityEvidence(plan: Plan) {
  const q = plan.quantities;
  const rows: [string, number][] = [["Food portions", q.foodPortions], ["Water (L)", q.waterLitres], ["Chairs", q.chairs], ["Volunteers", q.volunteers], ["Accessible seats", q.accessibleSeats]];
  return rows.map(([label, value], i) => ({
    label,
    value,
    basis: q.notes[i] ?? "Playbook ratio × guests",
    assumption: i < 2 ? "Everyone invited attends; no RSVP data" : "Playbook ratios (planning estimates)",
    confidence: i < 2 ? "Medium" : "High",
    wrongIf: i < 2 ? "Turnout differs from the guest count, or the event runs longer" : "The venue layout differs from the playbook's typical one",
  }));
}

// ───────────── 19. memory graph ─────────────
export function relatedEntities(plan: Plan, id: string) {
  const out: string[] = [];
  const t = plan.checklist.find((x) => x.id === id);
  const s = plan.schedule.find((x) => x.id === id);
  if (t) {
    out.push(`Owner: ${t.ownerRole}`, ...t.dependsOn.map((d) => `Needs: ${plan.checklist.find((x) => x.id === d)?.title ?? d}`));
    plan.checklist.filter((x) => x.dependsOn.includes(id)).forEach((x) => out.push(`Needed by: ${x.title}`));
    plan.budget.lines.filter((l) => labelsMatch(l.category, t.category)).forEach((l) => out.push(`Budget: ${l.category} ${inr(l.amount)}`));
    plan.risks.filter((r) => labelsMatch(r.category, t.category)).forEach((r) => out.push(`Risk: ${r.title}`));
  }
  if (s) {
    out.push(`Owner: ${s.ownerRole}`, `Space: ${s.space}`);
    plan.schedule.filter((x) => x.space === s.space && x.id !== id).forEach((x) => out.push(`Same space: ${x.title} ${x.start}–${x.end}`));
    plan.checklist.filter((x) => x.ownerRole === s.ownerRole).forEach((x) => out.push(`Owner's task: ${x.title}`));
  }
  return out;
}

// ───────────── 21 + 22. actual vs planned, report ─────────────
export type Actuals = { spend?: number; attendance?: number; startDelayMin?: number; leftoverPortions?: number };
export function actualVsPlanned(plan: Plan, a: Actuals) {
  const rows = [
    { metric: "Spend", planned: plan.budget.total, actual: a.spend, fmt: inr },
    { metric: "Attendance", planned: plan.input.guests, actual: a.attendance, fmt: (n: number) => n.toLocaleString("en-IN") },
    { metric: "Start delay (min)", planned: 0, actual: a.startDelayMin, fmt: String },
    { metric: "Leftover food portions", planned: Math.round(plan.quantities.foodPortions - plan.quantities.foodPortions / 1.1), actual: a.leftoverPortions, fmt: String },
  ];
  return rows.map((r) => ({ ...r, deltaPct: r.actual === undefined || !r.planned ? null : Math.round(((r.actual - r.planned) / r.planned) * 100) }));
}
export function eventReport(plan: Plan, a: Actuals, lessons: string[]): string {
  const rows = actualVsPlanned(plan, a);
  return [
    `# Event report: ${plan.input.title ?? plan.input.eventType}`,
    `${plan.input.date} · ${plan.input.guests} guests · plan version ${plan.version} · health ${plan.healthScore}`,
    "",
    "## Planned vs actual",
    "| Metric | Planned | Actual | Change |",
    "|---|---|---|---|",
    ...rows.map((r) => `| ${r.metric} | ${r.fmt(r.planned)} | ${r.actual === undefined ? "—" : r.fmt(r.actual)} | ${r.deltaPct === null ? "—" : `${r.deltaPct > 0 ? "+" : ""}${r.deltaPct} %`} |`),
    "",
    "## Programme",
    ...plan.schedule.map((s) => `- ${s.start}–${s.end} ${s.title} (${s.space})`),
    "",
    "## Issues raised by the Devil's Advocate",
    ...plan.reviews.flatMap((r) => r.objections.map((o) => `- Round ${r.round}: ${o.title ?? o.checkId} (${o.severity}, ${o.status})`)),
    "",
    "## Lessons for next time",
    ...(lessons.length ? lessons.map((l) => `- ${l}`) : ["- None recorded"]),
    "",
    "_Costs are planning estimates from playbook rules of thumb._",
  ].join("\n");
}

// ───────────── 23. sustainability ─────────────
export function sustainability(plan: Plan, playbook: Playbook) {
  const q = plan.quantities;
  const buffer = playbook.wastageBuffer;
  return [
    { label: "Food planned above need (wastage buffer)", value: `${Math.round(q.foodPortions - q.foodPortions / (1 + buffer))} portions (${Math.round(buffer * 100)} %)`, tip: "Share leftovers with a food bank; confirm the final count 2 days before." },
    { label: "Water", value: `${q.waterLitres.toLocaleString("en-IN")} L = ${q.waterLitres.toLocaleString("en-IN")} one-litre bottles if bottled`, tip: "Use refill stations or 20 L dispensers to avoid single-use plastic." },
    { label: "Dustbins", value: `${q.dustbins} planned`, tip: `Pair them as wet and dry bins (${Math.ceil(q.dustbins / 2)} pairs) for segregation.` },
  ];
}

export const RULE_CHECK_COUNT = Object.keys(CHECK_DEFS).length;

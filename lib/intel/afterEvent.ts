/** After the event: planned vs actual, the Markdown report, and the sustainability summary. */
import type { Plan, Playbook } from "@/lib/contracts";
import { inr } from "@/lib/engine/util";

// ───────────── 21. actual vs planned ─────────────

export type Actuals = { spend?: number; attendance?: number; startDelayMin?: number; leftoverPortions?: number };

/** The food quantity includes a 10 % wastage buffer; the planned leftover is that buffer. */
const FOOD_BUFFER_FACTOR = 1.1;

export function actualVsPlanned(plan: Plan, a: Actuals) {
  const food = plan.quantities.foodPortions;
  const rows = [
    { metric: "Spend", planned: plan.budget.total, actual: a.spend, fmt: inr },
    { metric: "Attendance", planned: plan.input.guests, actual: a.attendance, fmt: (n: number) => n.toLocaleString("en-IN") },
    { metric: "Start delay (min)", planned: 0, actual: a.startDelayMin, fmt: String },
    { metric: "Leftover food portions", planned: Math.round(food - food / FOOD_BUFFER_FACTOR), actual: a.leftoverPortions, fmt: String },
  ];
  return rows.map((r) => ({
    ...r,
    deltaPct: r.actual === undefined || !r.planned ? null : Math.round(((r.actual - r.planned) / r.planned) * 100),
  }));
}

// ───────────── 22. event report ─────────────

const signedPct = (d: number | null) => (d === null ? "—" : `${d > 0 ? "+" : ""}${d} %`);

export function eventReport(plan: Plan, a: Actuals, lessons: string[]): string {
  const rows = actualVsPlanned(plan, a);
  return [
    `# Event report: ${plan.input.title ?? plan.input.eventType}`,
    `${plan.input.date} · ${plan.input.guests} guests · plan version ${plan.version} · health ${plan.healthScore}`,
    "",
    "## Planned vs actual",
    "| Metric | Planned | Actual | Change |",
    "|---|---|---|---|",
    ...rows.map((r) => `| ${r.metric} | ${r.fmt(r.planned)} | ${r.actual === undefined ? "—" : r.fmt(r.actual)} | ${signedPct(r.deltaPct)} |`),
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
  const litres = q.waterLitres.toLocaleString("en-IN");
  return [
    {
      label: "Food planned above need (wastage buffer)",
      value: `${Math.round(q.foodPortions - q.foodPortions / (1 + buffer))} portions (${Math.round(buffer * 100)} %)`,
      tip: "Share leftovers with a food bank; confirm the final count 2 days before.",
    },
    {
      label: "Water",
      value: `${litres} L = ${litres} one-litre bottles if bottled`,
      tip: "Use refill stations or 20 L dispensers to avoid single-use plastic.",
    },
    {
      label: "Dustbins",
      value: `${q.dustbins} planned`,
      tip: `Pair them as wet and dry bins (${Math.ceil(q.dustbins / 2)} pairs) for segregation.`,
    },
  ];
}

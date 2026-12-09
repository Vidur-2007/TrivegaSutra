/**
 * Insights: pure, reproducible analytics over a plan, its playbook and its run. No model calls.
 * Every rupee range comes from playbook per-guest bands (planning estimates, not quotes).
 */
import type { EventInput, Plan, Playbook, RunMetrics, StreamEvent, Task } from "@/lib/contracts";
import { computeDueDates } from "@/lib/engine";
import { findCategory, todayIST, toMin } from "@/lib/engine/util";

// ───────────── PRNG ─────────────

/** mulberry32: a small seeded PRNG; the same seed always gives the same sequence. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Inverse-CDF sample of a triangular distribution (min ≤ mode ≤ max). */
export function triangular(u: number, min: number, mode: number, max: number): number {
  if (max <= min) return min;
  const m = Math.min(max, Math.max(min, mode));
  const f = (m - min) / (max - min);
  return u < f ? min + Math.sqrt(u * (max - min) * (m - min)) : max - Math.sqrt((1 - u) * (max - min) * (max - m));
}

export function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

// ───────────── budget model shared by Monte Carlo and sensitivity ─────────────

export type CostBand = { category: string; min: number; typical: number; max: number };

/** Plan lines with a playbook band are uncertain (per guest); the rest are fixed at the plan amount. */
export function costModel(plan: Plan, playbook: Playbook): { bands: CostBand[]; fixed: number } {
  const bands: CostBand[] = [];
  let fixed = 0;
  for (const line of plan.budget.lines) {
    const b = findCategory(playbook, line.category);
    if (b && b.perGuestMax > 0) bands.push({ category: line.category, min: b.perGuestMin, typical: b.perGuestTypical, max: Math.max(b.perGuestMax, b.perGuestMin) });
    else fixed += line.amount;
  }
  return { bands, fixed };
}

// ───────────── Monte Carlo ─────────────

export const NO_SHOW_ASSUMPTION = { min: 0.05, max: 0.15 } as const;

export type MonteCarloResult = {
  runs: number;
  seed: number;
  p10: number;
  p50: number;
  p90: number;
  mean: number;
  /** total budget (lines + contingency) */
  budget: number;
  /** what the lines may spend: budget − contingency */
  spendBudget: number;
  /** P(cost > budget − contingency): the contingency gets used */
  pOverSpend: number;
  /** P(cost > budget): even the contingency is not enough */
  pOverBudget: number;
  noShow: { min: number; max: number; assumption: boolean };
  bins: { from: number; to: number; count: number }[];
};

export function monteCarloBudget(plan: Plan, playbook: Playbook, runs = 2000, seed = 20261209, binCount = 20): MonteCarloResult {
  const rand = mulberry32(seed);
  const { bands, fixed } = costModel(plan, playbook);
  const guests = plan.input.guests;
  const noShow = { ...NO_SHOW_ASSUMPTION, assumption: true };
  const samples: number[] = [];
  for (let i = 0; i < runs; i++) {
    const rate = noShow.min + rand() * (noShow.max - noShow.min);
    const attendees = Math.max(1, Math.round(guests * (1 - rate)));
    let total = fixed;
    for (const b of bands) total += triangular(rand(), b.min, b.typical, b.max) * attendees;
    samples.push(Math.round(total));
  }
  const sorted = [...samples].sort((a, b) => a - b);
  const budget = plan.budget.total;
  const spendBudget = budget - plan.budget.contingency;
  const lo = sorted[0] ?? 0;
  const hi = sorted[sorted.length - 1] ?? 0;
  const width = Math.max(1, (hi - lo) / binCount);
  const bins = Array.from({ length: binCount }, (_, i) => ({ from: Math.round(lo + i * width), to: Math.round(lo + (i + 1) * width), count: 0 }));
  for (const s of samples) bins[Math.min(binCount - 1, Math.floor((s - lo) / width))].count++;
  return {
    runs,
    seed,
    p10: Math.round(quantile(sorted, 0.1)),
    p50: Math.round(quantile(sorted, 0.5)),
    p90: Math.round(quantile(sorted, 0.9)),
    mean: Math.round(samples.reduce((s, x) => s + x, 0) / Math.max(1, runs)),
    budget,
    spendBudget,
    pOverSpend: samples.filter((s) => s > spendBudget).length / Math.max(1, runs),
    pOverBudget: samples.filter((s) => s > budget).length / Math.max(1, runs),
    noShow,
    bins,
  };
}

// ───────────── sensitivity (tornado) ─────────────

export type SensitivityRow = { category: string; low: number; high: number; swing: number };

export function sensitivity(plan: Plan, playbook: Playbook): { base: number; rows: SensitivityRow[] } {
  const { bands, fixed } = costModel(plan, playbook);
  const g = plan.input.guests;
  const base = fixed + bands.reduce((s, b) => s + b.typical * g, 0);
  const rows = bands
    .map((b) => {
      const low = Math.round(base + (b.min - b.typical) * g);
      const high = Math.round(base + (b.max - b.typical) * g);
      return { category: b.category, low, high, swing: high - low };
    })
    .sort((a, b) => b.swing - a.swing);
  return { base: Math.round(base), rows };
}

// ───────────── plan statistics ─────────────

export type PlanStats = {
  concentration: { hhi: number; top3Share: number; shares: { category: string; share: number }[] };
  perGuest: { value: number; min: number; typical: number; max: number; percentile: number };
  schedule: { windowMin: number; scheduledMin: number; utilisation: number; gaps: { day: number; from: string; to: string; minutes: number }[]; longest: { title: string; minutes: number } | null };
  workload: { weeks: string[]; roles: string[]; matrix: number[][]; perRole: { role: string; tasks: number }[] };
  critical: { path: { id: string; title: string; dueDate?: string }[]; lengthDays: number; slack: { id: string; title: string; slackDays: number }[] };
  risks: { rows: { id: string; title: string; severity: number; likelihood: number; score: number; mitigated: boolean }[]; mitigatedShare: number };
};

const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const dayDiff = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

export function planStats(plan: Plan, playbook: Playbook, today: string = todayIST()): PlanStats {
  const input: EventInput = plan.input;
  // concentration
  const spend = plan.budget.lines.reduce((s, l) => s + Math.max(0, l.amount), 0);
  const shares = plan.budget.lines
    .map((l) => ({ category: l.category, share: spend > 0 ? Math.max(0, l.amount) / spend : 0 }))
    .sort((a, b) => b.share - a.share);
  const hhi = shares.reduce((s, x) => s + x.share * x.share, 0);
  const top3Share = shares.slice(0, 3).reduce((s, x) => s + x.share, 0);

  // per-guest position in the playbook range
  const sum = (k: "perGuestMin" | "perGuestTypical" | "perGuestMax") => playbook.budgetCategories.reduce((s, c) => s + c[k], 0);
  const pg = { value: plan.budget.total / input.guests, min: sum("perGuestMin"), typical: sum("perGuestTypical"), max: sum("perGuestMax") };
  const percentile = pg.max > pg.min ? Math.min(100, Math.max(0, ((pg.value - pg.min) / (pg.max - pg.min)) * 100)) : 0;

  // schedule utilisation: union of all items inside the window, per day
  const open = toMin(input.startTime);
  const close = toMin(input.endTime);
  const windowMin = Math.max(0, close - open) * input.days;
  let scheduledMin = 0;
  const gaps: PlanStats["schedule"]["gaps"] = [];
  let longest: PlanStats["schedule"]["longest"] = null;
  for (let day = 1; day <= input.days; day++) {
    const iv = plan.schedule
      .filter((s) => s.day === day)
      .map((s) => [Math.max(open, toMin(s.start)), Math.min(close, toMin(s.end))] as [number, number])
      .filter(([a, b]) => b > a)
      .sort((a, b) => a[0] - b[0]);
    let cursor = open;
    for (const [a, b] of iv) {
      if (a > cursor) {
        if (a - cursor >= 15) gaps.push({ day, from: hhmm(cursor), to: hhmm(a), minutes: a - cursor });
        scheduledMin += b - a;
        cursor = b;
      } else if (b > cursor) {
        scheduledMin += b - cursor;
        cursor = b;
      }
    }
    if (close - cursor >= 15) gaps.push({ day, from: hhmm(cursor), to: hhmm(close), minutes: close - cursor });
  }
  for (const s of plan.schedule) {
    const m = toMin(s.end) - toMin(s.start);
    if (!longest || m > longest.minutes) longest = { title: s.title, minutes: m };
  }

  // workload: weeks before the event × owner role
  const weekOf = (due?: string) => {
    if (!due) return "—";
    const d = dayDiff(due, input.date);
    return d <= 0 ? "Event day" : `T-${Math.ceil(d / 7) * 7}`;
  };
  const weeksSet = new Set<string>();
  const rolesSet = new Set<string>();
  for (const t of plan.checklist) {
    weeksSet.add(weekOf(t.dueDate));
    rolesSet.add(t.ownerRole || "—");
  }
  const weekOrder = (w: string) => (w === "Event day" ? 0 : w === "—" ? -1 : Number(w.slice(2)));
  const weeks = [...weeksSet].sort((a, b) => weekOrder(b) - weekOrder(a));
  const roles = [...rolesSet].sort();
  const matrix = weeks.map(() => roles.map(() => 0));
  for (const t of plan.checklist) matrix[weeks.indexOf(weekOf(t.dueDate))][roles.indexOf(t.ownerRole || "—")]++;
  const perRole = roles.map((role, j) => ({ role, tasks: matrix.reduce((s, row) => s + row[j], 0) })).sort((a, b) => b.tasks - a.tasks);

  // critical path and slack: earliest finish from today forward vs the computed due date
  const due = computeDueDates(input, plan.checklist);
  const byId = new Map<string, Task>(due.tasks.map((t) => [t.id, t]));
  const ef = new Map<string, number>();
  const visiting = new Set<string>();
  const earliestFinish = (id: string): number => {
    if (ef.has(id)) return ef.get(id)!;
    const t = byId.get(id);
    if (!t || visiting.has(id)) return 0;
    visiting.add(id);
    const start = Math.max(0, ...t.dependsOn.map(earliestFinish));
    visiting.delete(id);
    const v = start + t.durationDays;
    ef.set(id, v);
    return v;
  };
  const slack = due.tasks
    .filter((t) => t.dueDate)
    .map((t) => ({ id: t.id, title: t.title, slackDays: Math.round((dayDiff(today, t.dueDate!) - earliestFinish(t.id)) * 10) / 10 }))
    .sort((a, b) => a.slackDays - b.slackDays);
  const path = due.criticalPath.map((id) => ({ id, title: byId.get(id)?.title ?? id, dueDate: byId.get(id)?.dueDate }));
  const lengthDays = due.criticalPath.reduce((s, id) => s + (byId.get(id)?.durationDays ?? 0), 0);

  // risks
  const rows = plan.risks
    .map((r) => ({ id: r.id, title: r.title, severity: r.severity, likelihood: r.likelihood, score: r.severity * r.likelihood, mitigated: r.mitigation.trim().length > 0 }))
    .sort((a, b) => b.score - a.score);
  const mitigatedShare = rows.length ? rows.filter((r) => r.mitigated).length / rows.length : 0;

  return {
    concentration: { hhi, top3Share, shares },
    perGuest: { ...pg, percentile },
    schedule: { windowMin, scheduledMin, utilisation: windowMin > 0 ? scheduledMin / windowMin : 0, gaps, longest },
    workload: { weeks, roles, matrix, perRole },
    critical: { path, lengthDays, slack },
    risks: { rows, mitigatedShare },
  };
}

// ───────────── run statistics ─────────────

export type RunStats = {
  health: { round: number; score: number }[];
  byRound: { round: number; count: number }[];
  byCategory: { category: string; count: number }[];
  bySource: { rule: number; llm: number };
  total: number;
  fixed: number;
  fixRate: number;
  timePerAgent: { agent: string; ms: number }[];
  models: string[];
  fallbacks: number;
  llmCalls: number;
  toolCalls: number;
  totalMs: number;
};

const countBy = <T,>(xs: T[], key: (x: T) => string | number) => {
  const m = new Map<string | number, number>();
  for (const x of xs) m.set(key(x), (m.get(key(x)) ?? 0) + 1);
  return m;
};

export function runStats(plan: Plan, events: StreamEvent[] = [], metrics: RunMetrics | null = plan.metrics ?? null): RunStats {
  const latest = new Map<string, Plan["reviews"][number]["objections"][number]>();
  for (const r of plan.reviews) for (const o of r.objections) latest.set(o.id, o);
  // a later review may mark an earlier objection fixed without repeating it
  for (const e of events) if (e.type === "fix.applied") {
    const id = (e.data as { objectionId?: string }).objectionId;
    const o = id ? latest.get(id) : undefined;
    if (o) latest.set(o.id, { ...o, status: "fixed" });
  }
  const all = [...latest.values()];
  const fixed = all.filter((o) => o.status === "fixed").length;

  const agentMs = new Map<string, number>();
  const sorted = [...events].sort((a, b) => a.seq - b.seq);
  let cur: { agent: string; ts: number } | null = null;
  for (const e of sorted) {
    if (e.type === "agent.started" && e.agent) {
      if (cur) agentMs.set(cur.agent, (agentMs.get(cur.agent) ?? 0) + Math.max(0, e.ts - cur.ts));
      cur = { agent: e.agent, ts: e.ts };
    } else if ((e.type === "run.completed" || e.type === "run.failed") && cur) {
      agentMs.set(cur.agent, (agentMs.get(cur.agent) ?? 0) + Math.max(0, e.ts - cur.ts));
      cur = null;
    }
  }

  return {
    health: plan.reviews.map((r) => ({ round: r.round, score: r.healthScore })),
    byRound: [...countBy(all, (o) => o.round)].map(([round, count]) => ({ round: Number(round), count })).sort((a, b) => a.round - b.round),
    byCategory: [...countBy(all, (o) => (o.source === "llm" ? "ai review" : o.checkId.split(".")[0]))]
      .map(([category, count]) => ({ category: String(category), count }))
      .sort((a, b) => b.count - a.count),
    bySource: { rule: all.filter((o) => o.source === "rule").length, llm: all.filter((o) => o.source === "llm").length },
    total: all.length,
    fixed,
    fixRate: all.length ? fixed / all.length : 1,
    timePerAgent: [...agentMs].map(([agent, ms]) => ({ agent, ms })).sort((a, b) => b.ms - a.ms),
    models: metrics?.modelsUsed ?? [],
    fallbacks: metrics?.fallbacks ?? 0,
    llmCalls: metrics?.llmCalls ?? 0,
    toolCalls: metrics?.toolCalls ?? 0,
    totalMs: metrics?.totalMs ?? 0,
  };
}

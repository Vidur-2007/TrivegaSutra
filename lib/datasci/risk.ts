/** Data Lab, group 6: risk and operational intelligence (models 28–32). */
import type { Plan, Task } from "@/lib/contracts";
import { mulberry32, quantile, triangular } from "@/lib/analytics";
import { fixed, toMinutes } from "./util";

// ───────── 28. Risk probability (likelihood → p, independence) ─────────

/** Likelihood 1–5 → probability (assumption); index 0 is unused. */
export const LIKELIHOOD_P = [0, 0.05, 0.15, 0.3, 0.5, 0.7];

/** P(at least one) for independent events. */
const anyOf = (ps: number[]) => 1 - ps.reduce((t, p) => t * (1 - p), 1);

export function riskProbability(plan: Plan) {
  const rows = plan.risks
    .map((r) => {
      const p = LIKELIHOOD_P[r.likelihood];
      return { title: r.title, category: r.category, p, expectedHarm: fixed(p * r.severity, 2) };
    })
    .sort((a, b) => b.expectedHarm - a.expectedHarm);
  const categories = [...new Set(rows.map((r) => r.category))];
  return {
    rows,
    cats: categories.map((c) => ({ category: c, p: fixed(anyOf(rows.filter((r) => r.category === c).map((r) => r.p)), 2) })),
    pAny: fixed(anyOf(rows.map((r) => r.p)), 2),
  };
}

// ───────── 29. Risk propagation (dependency graph BFS) ─────────

/** Days of slack a task off the critical path is assumed to absorb. */
const OFF_PATH_SLACK_DAYS = 1;

/** Breadth-first walk from a delayed task to everything that depends on it, keeping the worst delay. */
export function propagate(plan: Plan, taskId: string, delayDays: number) {
  const dependents = new Map<string, string[]>();
  for (const t of plan.checklist) {
    for (const d of t.dependsOn) dependents.set(d, [...(dependents.get(d) ?? []), t.id]);
  }
  const critical = new Set(plan.criticalPath ?? []);
  const titles = new Map(plan.checklist.map((t) => [t.id, t.title]));
  const delay = new Map<string, number>([[taskId, delayDays]]);
  const queue = [taskId];
  for (let id = queue.shift(); id !== undefined; id = queue.shift()) {
    const upstream = delay.get(id) ?? 0;
    for (const next of dependents.get(id) ?? []) {
      const d = Math.max(0, upstream - (critical.has(next) ? 0 : OFF_PATH_SLACK_DAYS));
      if (d > (delay.get(next) ?? -1)) {
        delay.set(next, d);
        queue.push(next);
      }
    }
  }
  delay.delete(taskId);
  const rows = [...delay]
    .map(([id, d]) => ({ id, title: titles.get(id) ?? id, delay: d, critical: critical.has(id) }))
    .sort((a, b) => b.delay - a.delay);
  return {
    rows,
    critical: rows.filter((r) => r.critical && r.delay > 0).length,
    eventSlip: Math.max(0, ...rows.filter((r) => r.critical).map((r) => r.delay)),
  };
}

// ───────── 30. Critical path risk (PERT + Monte Carlo) ─────────

/** Topological order by depth-first search; cycles are broken by skipping the back edge. */
function topoOrder(tasks: Task[]): Task[] {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const order: Task[] = [];
  const done = new Set<string>();
  const visit = (t: Task, path: Set<string>) => {
    if (done.has(t.id) || path.has(t.id)) return;
    path.add(t.id);
    for (const d of t.dependsOn) {
      const dep = byId.get(d);
      if (dep) visit(dep, path);
    }
    done.add(t.id);
    order.push(t);
  };
  for (const t of tasks) visit(t, new Set());
  return order;
}

/**
 * Simulates the open tasks `runs` times with durations ~ triangular(0.8×, 1×, 1.6×) of the estimate.
 * Returns the chance they finish after the event date and the tasks most often on the critical path.
 */
export function pertRisk(plan: Plan, today: string, runs = 1500) {
  const tasks = plan.checklist.filter((t) => !t.eventDay && t.status !== "done");
  const daysLeft = Math.round((Date.parse(`${plan.input.date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 864e5);
  const order = topoOrder(tasks);
  const rnd = mulberry32(3);
  const finishes: number[] = [];
  const onCriticalPath = new Map<string, number>();

  for (let i = 0; i < runs; i++) {
    const end = new Map<string, number>();
    const via = new Map<string, string | null>();
    for (const t of order) {
      const duration = triangular(rnd(), t.durationDays * 0.8, t.durationDays, t.durationDays * 1.6);
      let start = 0;
      let latest: string | null = null;
      for (const d of t.dependsOn) {
        const e = end.get(d);
        if (e !== undefined && e > start) {
          start = e;
          latest = d;
        }
      }
      end.set(t.id, start + duration);
      via.set(t.id, latest);
    }
    let lastId: string | null = null;
    let finish = 0;
    for (const [id, e] of end) {
      if (e > finish) {
        finish = e;
        lastId = id;
      }
    }
    finishes.push(finish);
    for (let id = lastId; id; id = via.get(id) ?? null) onCriticalPath.set(id, (onCriticalPath.get(id) ?? 0) + 1);
  }

  finishes.sort((a, b) => a - b);
  const pLate = daysLeft > 0 ? finishes.filter((f) => f > daysLeft).length / runs : 1;
  const titles = new Map(tasks.map((t) => [t.id, t.title]));
  return {
    daysLeft,
    p50: fixed(quantile(finishes, 0.5), 1),
    p90: fixed(quantile(finishes, 0.9), 1),
    pLate: fixed(pLate, 2),
    critical: [...onCriticalPath]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([id, n]) => ({ title: titles.get(id) ?? id, pct: Math.round((n / runs) * 100) })),
  };
}

// ───────── 31. Weather impact (scenario model) ─────────

/** Share of the event exposed to rain, by venue type. */
const EXPOSURE = { outdoor: 1, mixed: 0.5, indoor: 0.1 } as const;
/** Attendance lost at full exposure to certain rain (assumption). */
const RAIN_ATTENDANCE_LOSS = 0.2;
/** Extra travel minutes at certain rain (assumption). */
const RAIN_TRAVEL_MIN = 25;
/** Switch to the indoor plan when rain chance × exposure reaches this. */
const INDOOR_TRIGGER = 0.3;

export function weatherImpact(plan: Plan, rainPct: number, attendees: number) {
  const exposure = EXPOSURE[plan.input.venueType];
  const risk = (rainPct / 100) * exposure;
  return {
    expectedAttendance: Math.round(attendees * (1 - risk * RAIN_ATTENDANCE_LOSS)),
    indoorDemand: Math.round(attendees * risk),
    transportDelayMin: Math.round((rainPct / 100) * RAIN_TRAVEL_MIN),
    activate: risk >= INDOOR_TRIGGER,
    trigger: `Switch to the indoor plan when rain chance × outdoor share ≥ ${INDOOR_TRIGGER * 100}% (now ${Math.round(risk * 100)}%)`,
  };
}

// ───────── 32. Incident pattern mining (frequency by category × time of day) ─────────

const NOON = 12 * 60;
const FOUR_PM = 16 * 60;
const partOfDay = (time?: string) =>
  !time ? "any time" : toMinutes(time) < NOON ? "morning" : toMinutes(time) < FOUR_PM ? "afternoon" : "evening";

/** Counts "HH:MM Category: text" lines by category and part of day; two or more is recurring. */
export function incidents(text: string) {
  const counts = new Map<string, { cat: string; slot: string; n: number }>();
  for (const line of text.split(/\n+/)) {
    const m = line.match(/^(?:(\d{1,2}:\d{2})\s+)?([^:]+):\s*(.*)$/);
    if (!m) continue;
    const cat = m[2].trim().toLowerCase();
    const slot = partOfDay(m[1]);
    const key = `${cat}|${slot}`;
    const row = counts.get(key) ?? { cat, slot, n: 0 };
    row.n++;
    counts.set(key, row);
  }
  return [...counts.values()].map((r) => ({ ...r, recurring: r.n >= 2 })).sort((a, b) => b.n - a.n);
}

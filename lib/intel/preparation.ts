/** Before the event: readiness score, AutoPilot actions and the multi-objective score. */
import type { Plan, Task } from "@/lib/contracts";
import { checksFor, dayDiff, pct, weightedScore } from "./shared";

// ───────────── 10. readiness score ─────────────

export type ReadinessPart = { key: string; label: string; pct: number; basis: string };

const VENDOR_TASK = /confirm|book|order|vendor|hire|rent/i;
/** Risks at or above this severity × likelihood count as serious. */
const SERIOUS_RISK = 8;

/** One readiness part: `done` of `total`, with a sentence saying what was counted. */
function part(key: string, label: string, done: number, total: number, basis: string): ReadinessPart {
  return { key, label, pct: pct(done, total), basis };
}

export function readiness(plan: Plan, done: Set<string>, weights: Record<string, number> = {}): { score: number; parts: ReadinessPart[] } {
  const isDone = (t: Task) => t.status === "done" || done.has(t.id);
  const tasks = plan.checklist;
  const vendorTasks = tasks.filter((t) => VENDOR_TASK.test(t.title));
  const checks = checksFor(plan);
  const a11y = checks.filter((c) => c.id.startsWith("a11y."));
  const serious = plan.risks.filter((r) => r.severity * r.likelihood >= SERIOUS_RISK);

  const tasksDone = tasks.filter(isDone).length;
  const vendorsDone = vendorTasks.filter(isDone).length;
  const mitigated = serious.filter((r) => r.mitigation.trim()).length;
  const checksPassed = checks.filter((c) => c.passed).length;
  const a11yPassed = a11y.filter((c) => c.passed).length;

  const parts = [
    part("tasks", "Team task completion", tasksDone, tasks.length, `${tasksDone} of ${tasks.length} tasks done`),
    part("vendors", "Vendor confirmation", vendorsDone, vendorTasks.length, `${vendorsDone} of ${vendorTasks.length} confirm/book tasks done`),
    part("safety", "Safety and risk readiness", mitigated, serious.length, `${serious.length} risks scoring ${SERIOUS_RISK}+ (severity × likelihood); share with a mitigation`),
    part("plan", "Plan quality (rule checks)", checksPassed, checks.length, `${checksPassed} of ${checks.length} rule checks pass`),
    part("a11y", "Accessibility", a11yPassed, a11y.length, `${a11yPassed} of ${a11y.length} accessibility checks pass`),
  ];
  return { score: weightedScore(parts, (p) => p.pct, weights), parts };
}

// ───────────── 4. AutoPilot ─────────────

export type Action = { taskId: string; title: string; ownerRole: string; why: string; escalate: boolean };

/** Escalate a task this many days late (or any late high-priority task). */
const ESCALATE_AFTER_DAYS = 3;
const NEXT_ACTIONS = 3;

const action = (t: Task, why: string, escalate: boolean): Action => ({ taskId: t.id, title: t.title, ownerRole: t.ownerRole, why, escalate });

/** Overdue tasks, tasks blocked by them, and the next three ready tasks (critical path first). */
export function autopilot(plan: Plan, today: string, done: Set<string>): { overdue: Action[]; blocked: Action[]; next: Action[] } {
  const open = plan.checklist.filter((t) => t.status !== "done" && !done.has(t.id));
  const critical = new Set(plan.criticalPath ?? []);
  const finished = (id: string) => done.has(id) || plan.checklist.find((x) => x.id === id)?.status === "done";

  const overdue = open.flatMap((t) => {
    if (!t.dueDate || t.dueDate >= today) return [];
    const late = dayDiff(t.dueDate, today);
    return [action(t, `Due ${t.dueDate}, ${late} day(s) late`, late >= ESCALATE_AFTER_DAYS || t.priority === "high")];
  });

  const overdueIds = new Set(overdue.map((o) => o.taskId));
  const blocked = open
    .filter((t) => t.dependsOn.some((d) => overdueIds.has(d)))
    .map((t) => action(t, `Waits on overdue ${t.dependsOn.filter((d) => overdueIds.has(d)).join(", ")}`, critical.has(t.id)));

  const next = open
    .filter((t) => t.dependsOn.every(finished))
    .sort((a, b) => Number(critical.has(b.id)) - Number(critical.has(a.id)) || (a.dueDate ?? "9").localeCompare(b.dueDate ?? "9"))
    .slice(0, NEXT_ACTIONS)
    .map((t) => action(t, `${critical.has(t.id) ? "On the critical path; " : ""}all prerequisites done; due ${t.dueDate ?? "—"}`, false));

  return { overdue, blocked, next };
}

// ───────────── 5. multi-objective score ─────────────

/** Contingency at this share of the budget scores 100 for cost control. */
const FULL_CONTINGENCY = 0.1;
/** Highest possible severity × likelihood (5 × 5). */
const MAX_RISK = 25;

export function objectives(plan: Plan, weights: Record<string, number>) {
  const checks = checksFor(plan);
  const share = (prefix: string) => {
    const group = checks.filter((c) => c.id.startsWith(prefix));
    return pct(group.filter((c) => c.passed).length, group.length);
  };
  const avgRisk = plan.risks.length ? plan.risks.reduce((s, r) => s + r.severity * r.likelihood, 0) / plan.risks.length : 0;
  const contingency = plan.budget.total ? plan.budget.contingency / plan.budget.total : 0;

  const goals = [
    { key: "cost", label: "Cost control", score: Math.min(100, Math.round((contingency / FULL_CONTINGENCY) * 100)), basis: `Contingency ${Math.round(contingency * 100)} % of budget (10 % = 100)` },
    { key: "time", label: "Schedule robustness", score: share("schedule."), basis: "Share of schedule checks passed" },
    { key: "risk", label: "Low risk", score: Math.round(100 - (avgRisk / MAX_RISK) * 100), basis: `Average risk score ${avgRisk.toFixed(1)} of ${MAX_RISK}` },
    { key: "a11y", label: "Accessibility", score: share("a11y."), basis: "Share of accessibility checks passed" },
    { key: "budget", label: "Budget soundness", score: share("budget."), basis: "Share of budget checks passed" },
  ];
  return { goals, total: weightedScore(goals, (g) => g.score, weights) };
}

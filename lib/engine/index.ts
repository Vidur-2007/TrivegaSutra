/**
 * STUB — owned by session B. Replace with the full engine (spec 02 §2).
 * Correct signatures, naive logic, never throws. Pure: no network, no LLM.
 */
import { addDays, format, parseISO } from "date-fns";
import type {
  AllocateBudget,
  CheckResult,
  ComputeDueDates,
  ComputeQuantities,
  DiffPlans,
  HealthScore,
  Objection,
  PlaceSchedule,
  RunChecks,
  ToCsv,
  ToIcs,
} from "@/lib/contracts";

const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const hoursBetween = (start: string, end: string) => Math.max(0, (toMin(end) - toMin(start)) / 60);

export const computeQuantities: ComputeQuantities = (input, playbook) => {
  const hours = hoursBetween(input.startTime, input.endTime) * input.days;
  const meals =
    [...playbook.mealsByDuration].sort((a, b) => b.minHours - a.minHours).find((m) => hours >= m.minHours)?.meals ?? 1;
  const accessibleSeats = input.accessibility.wheelchairUsers + Math.ceil(input.guests * 0.01);
  const chairs = Math.ceil(input.guests * playbook.seatedRatio) + accessibleSeats;
  return {
    foodPortions: Math.ceil(input.guests * meals * (1 + playbook.wastageBuffer)),
    waterLitres: Math.max(Math.ceil(input.guests * playbook.waterLitresPerPersonPerHour * hours), input.guests * input.days),
    chairs,
    tables: Math.ceil(chairs / playbook.seatsPerTable),
    volunteers: Math.max(2, Math.ceil(input.guests / playbook.guestsPerVolunteer)),
    firstAidKits: Math.max(1, Math.ceil(input.guests / 250)),
    dustbins: Math.ceil(input.guests / 50),
    accessibleSeats,
    notes: ["Stub engine: planning estimates only."],
  };
};

/** Naive: contingency 5 %, the rest split in proportion to proposed amounts (or priority). */
export const allocateBudget: AllocateBudget = (input, proposal, playbook) => {
  const pct = Math.max(0.05, playbook.contingencyPct, proposal.contingencyPct ?? 0);
  const contingency = Math.round((input.budget * pct) / 100) * 100;
  const available = input.budget - contingency;
  const weights = proposal.lines.map((l) => Math.max(1, l.amount ?? l.priority));
  const wsum = weights.reduce((s, w) => s + w, 0) || 1;
  const lines = proposal.lines.map((l, i) => ({
    id: l.id,
    category: l.category,
    priority: l.priority,
    rationale: l.rationale,
    amount: Math.floor((available * weights[i]) / wsum / 100) * 100,
  }));
  const remainder = available - lines.reduce((s, l) => s + l.amount, 0);
  if (lines.length > 0) {
    const top = lines.reduce((a, b) => (b.priority > a.priority ? b : a));
    top.amount += remainder;
  }
  return {
    budget: { total: input.budget, contingency, lines, perGuest: input.budget / input.guests },
    feasible: true,
  };
};

/** Naive: returns the items sorted by day and start time, unchanged. */
export const placeSchedule: PlaceSchedule = (_input, items) =>
  [...items].sort((a, b) => a.day - b.day || toMin(a.start) - toMin(b.start));

/** Naive: every task due one day before the event (event-day tasks on the day). */
export const computeDueDates: ComputeDueDates = (input, tasks) => {
  const event = parseISO(input.date);
  return {
    tasks: tasks.map((t) => ({ ...t, dueDate: format(addDays(event, t.eventDay ? 0 : -1), "yyyy-MM-dd") })),
    criticalPath: [],
    cycles: [],
  };
};

/** Naive: only budget.sum, budget.over and schedule.overlap. */
export const runChecks: RunChecks = (plan, input) => {
  const checks: CheckResult[] = [];
  const objections: Objection[] = [];
  const add = (c: Omit<CheckResult, "passed">, failed: boolean, affectedIds: string[], suggestedFix: string) => {
    checks.push({ ...c, passed: !failed });
    if (failed) {
      objections.push({
        id: `obj-r${plan.version}-${c.id}`,
        round: plan.version,
        checkId: c.id,
        severity: c.severity ?? "major",
        step: c.step ?? "risks",
        evidence: c.evidence ?? c.label,
        affectedIds,
        suggestedFix,
        source: "rule",
        status: "open",
      });
    }
  };

  const linesSum = plan.budget.lines.reduce((s, l) => s + l.amount, 0);
  add(
    { id: "budget.sum", label: "Budget lines and contingency add up to the total", step: "budget", severity: "blocker", evidence: `Lines ₹${linesSum} + contingency ₹${plan.budget.contingency} ≠ total ₹${plan.budget.total}` },
    Math.abs(linesSum + plan.budget.contingency - plan.budget.total) > 1,
    plan.budget.lines.map((l) => l.id),
    "Make lines plus contingency equal the total.",
  );
  add(
    { id: "budget.over", label: "Total within the stated budget", step: "budget", severity: "blocker", evidence: `Total ₹${plan.budget.total} against budget ₹${input.budget}` },
    plan.budget.total > input.budget,
    plan.budget.lines.map((l) => l.id),
    "Re-allocate within the budget.",
  );

  let overlap: string[] = [];
  const sorted = [...plan.schedule].sort((a, b) => a.day - b.day || toMin(a.start) - toMin(b.start));
  for (let i = 0; i < sorted.length && overlap.length === 0; i++) {
    for (let j = i + 1; j < sorted.length; j++) {
      const a = sorted[i];
      const b = sorted[j];
      if (a.day === b.day && a.space === b.space && toMin(b.start) < toMin(a.end)) {
        overlap = [a.id, b.id];
        break;
      }
    }
  }
  add(
    { id: "schedule.overlap", label: "No overlapping items in the same space", step: "schedule", severity: "blocker", evidence: overlap.length ? `Items ${overlap.join(" and ")} overlap` : undefined },
    overlap.length > 0,
    overlap,
    "Move one of the items.",
  );
  return { checks, objections };
};

export const healthScore: HealthScore = (_checks, objections) =>
  Math.max(
    0,
    100 -
      objections
        .filter((o) => o.status === "open")
        .reduce((s, o) => s + (o.severity === "blocker" ? 25 : o.severity === "major" ? 10 : 3), 0),
  );

export const diffPlans: DiffPlans = (a, b) => ({ fromVersion: a.version, toVersion: b.version, changes: [] });

const csvCell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

export const toCsv: ToCsv = (plan) => {
  const rows = [
    ["Task", "Owner", "Priority", "Due date", "Status", "Category"],
    ...plan.checklist.map((t) => [t.title, t.ownerRole, t.priority, t.dueDate ?? "", t.status, t.category]),
  ];
  return "﻿" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
};

export const toIcs: ToIcs = (plan) => {
  const d = (s: string) => s.replace(/-/g, "");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//TRIVEGA SUTRA//stub//EN"];
  for (const t of plan.checklist) {
    if (!t.dueDate) continue;
    lines.push("BEGIN:VEVENT", `UID:${t.id}@trivega-sutra`, `DTSTART;VALUE=DATE:${d(t.dueDate)}`, `SUMMARY:${t.title}`, "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n") + "\r\n";
};

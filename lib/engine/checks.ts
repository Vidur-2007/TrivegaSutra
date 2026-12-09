/**
 * Deterministic rule checks (spec 02 §2.5). Pure. One CheckResult per applicable check and one
 * Objection per failed check; when a check fails on several items, the evidence lists up to three
 * and `affectedIds` lists all of them (so one problem never counts five times in the health score).
 */
import type { CheckResult, EventInput, Objection, PlanDraft, RunChecks, ScheduleItem, Severity, StepKind, Task } from "@/lib/contracts";
import { buildTaskGraph, findCycles } from "./graph";
import { findCategory, hoursPerDay, inr, isCatering, labelsMatch, listSome, todayIST, toMin } from "./util";

type CheckDef = { id: string; label: string; title: string; step: StepKind; severity: Severity };

export const CHECK_DEFS = {
  "budget.sum": { label: "Budget lines and contingency add up to the total", title: "Budget does not add up", step: "budget", severity: "blocker" },
  "budget.over": { label: "Total within the stated budget", title: "Over budget", step: "budget", severity: "blocker" },
  "budget.contingency": { label: "Contingency at least 5%", title: "Contingency too small", step: "budget", severity: "major" },
  "budget.negative": { label: "No negative budget lines", title: "Negative budget line", step: "budget", severity: "blocker" },
  "budget.range": { label: "Each line within its playbook per-guest range", title: "Budget line out of range", step: "budget", severity: "major" },
  "budget.food_realistic": { label: "Catering per guest is realistic", title: "Catering too low per guest", step: "budget", severity: "major" },
  "schedule.overlap": { label: "No overlapping items in the same space", title: "Schedule clash", step: "schedule", severity: "blocker" },
  "schedule.window": { label: "Items inside the event window", title: "Item outside event hours", step: "schedule", severity: "major" },
  "schedule.setup": { label: "Setup slot before the first activity", title: "No setup slot", step: "schedule", severity: "major" },
  "schedule.teardown": { label: "Teardown after the last activity", title: "No teardown slot", step: "schedule", severity: "minor" },
  "schedule.buffer": { label: "At least 5 minutes between items in a space", title: "No buffer between items", step: "schedule", severity: "minor" },
  "schedule.meal": { label: "A meal or break every 4 hours", title: "No meal or break", step: "schedule", severity: "major" },
  "schedule.duration": { label: "Item durations are realistic", title: "Unrealistic duration", step: "schedule", severity: "major" },
  "checklist.cycle": { label: "No dependency cycles in the checklist", title: "Circular task dependencies", step: "checklist", severity: "blocker" },
  "checklist.past_due": { label: "No task due in the past", title: "Task already overdue", step: "checklist", severity: "major" },
  "checklist.coverage": { label: "Every budget category and space has a task", title: "Missing task", step: "checklist", severity: "major" },
  "checklist.owner": { label: "Every task has an owner", title: "Task without owner", step: "checklist", severity: "minor" },
  "input.date_past": { label: "Event date is in the future", title: "Event date has passed", step: "risks", severity: "blocker" },
  "input.capacity": { label: "Guests within venue capacity", title: "Venue too small", step: "risks", severity: "major" },
  "a11y.wheelchair": { label: "Ramp and accessible-access task for wheelchair users", title: "No wheelchair access task", step: "checklist", severity: "major" },
  "a11y.hearing": { label: "Interpreter or captions for hearing support", title: "No hearing support", step: "checklist", severity: "major" },
  "a11y.visual": { label: "Large-print or audio programme for visual support", title: "No visual support", step: "checklist", severity: "major" },
  "a11y.quiet": { label: "Quiet room when requested", title: "No quiet room", step: "checklist", severity: "minor" },
  "quantities.match": { label: "Catering covers the food portions", title: "Catering short for portions", step: "budget", severity: "major" },
} satisfies Record<string, Omit<CheckDef, "id">>;

export type CheckId = keyof typeof CHECK_DEFS;

type Failure = { evidence: string; affectedIds: string[]; suggestedFix: string };
type Outcome = Failure | null | "skip";

const ACCESS = {
  wheelchair: /ramp|wheelchair|step[- ]?free|accessible (entry|entrance|access|toilet|route|seating|path)/i,
  hearing: /interpret|sign[- ]language|\bisl\b|caption|hearing|induction loop|cart\b/i,
  visual: /large[- ]print|braille|audio (programme|program|guide|description)|screen reader|visual(ly)? (support|impair)|tactile/i,
  quiet: /quiet|sensory|calm(ing)? room|rest room for|low[- ]stimulus/i,
};

const ON_SITE: ScheduleItem["kind"][] = ["setup", "teardown"];

const span = (i: ScheduleItem) => `'${i.title}' ${i.start}–${i.end}`;
const byStart = (a: ScheduleItem, b: ScheduleItem) => a.day - b.day || toMin(a.start) - toMin(b.start) || toMin(a.end) - toMin(b.end);

function taskText(t: Task) {
  return `${t.title} ${t.category} ${t.rationale}`;
}

function evaluate(id: CheckId, plan: PlanDraft, input: EventInput, today: string): Outcome {
  const { budget, schedule, checklist, playbook } = plan;
  const linesSum = budget.lines.reduce((s, l) => s + l.amount, 0);
  const allLines = budget.lines.map((l) => l.id);

  switch (id) {
    case "budget.sum": {
      const sum = linesSum + budget.contingency;
      if (Math.abs(sum - budget.total) <= 1) return null;
      return {
        evidence: `Lines ${inr(linesSum)} + contingency ${inr(budget.contingency)} = ${inr(sum)}, but the stated total is ${inr(budget.total)}`,
        affectedIds: allLines,
        suggestedFix: "Re-allocate so lines plus contingency equal the total exactly.",
      };
    }
    case "budget.over": {
      const spend = Math.max(budget.total, linesSum + budget.contingency);
      if (spend <= input.budget) return null;
      return {
        evidence: `Budget lines total ${inr(spend)} against ${inr(input.budget)} (${inr(spend - input.budget)} over)`,
        affectedIds: allLines,
        suggestedFix: `Cut ${inr(spend - input.budget)} from lower-priority lines, keeping contingency.`,
      };
    }
    case "budget.contingency": {
      if (input.budget <= 0) return null;
      const min = input.budget * 0.05;
      if (budget.contingency + 1 >= min) return null;
      const pct = ((budget.contingency / input.budget) * 100).toFixed(1);
      return {
        evidence: `Contingency ${inr(budget.contingency)} is ${pct}% of ${inr(input.budget)}; at least ${inr(Math.ceil(min / 100) * 100)} (5%) is needed`,
        affectedIds: allLines,
        suggestedFix: "Raise contingency to at least 5% of the budget.",
      };
    }
    case "budget.negative": {
      const neg = budget.lines.filter((l) => l.amount < 0);
      if (neg.length === 0 && budget.contingency >= 0) return null;
      const items = neg.map((l) => `${l.category} ${inr(l.amount)}`);
      if (budget.contingency < 0) items.push(`contingency ${inr(budget.contingency)}`);
      return { evidence: `Negative amounts: ${listSome(items)}`, affectedIds: neg.map((l) => l.id), suggestedFix: "Every line must be zero or more." };
    }
    case "budget.range": {
      if (!playbook) return "skip";
      const out: string[] = [];
      const ids: string[] = [];
      for (const l of budget.lines) {
        const cat = findCategory(playbook, l.category);
        if (!cat) continue;
        const lo = cat.perGuestMin * input.guests;
        const hi = cat.perGuestMax * input.guests;
        // ₹100 tolerance: allocations are rounded to ₹100
        if (l.amount < lo - 100 || l.amount > hi + 100) {
          out.push(`${l.category} ${inr(l.amount)} (${inr(l.amount / input.guests)}/guest) is outside ${inr(lo)}–${inr(hi)} (${inr(cat.perGuestMin)}–${inr(cat.perGuestMax)}/guest)`);
          ids.push(l.id);
        }
      }
      if (out.length === 0) return null;
      return { evidence: listSome(out), affectedIds: ids, suggestedFix: "Bring each line inside its planning range for this many guests." };
    }
    case "budget.food_realistic": {
      if (!playbook) return "skip";
      const catDef = playbook.budgetCategories.find((c) => isCatering(c.category, playbook));
      if (!catDef || catDef.perGuestMin <= 0) return "skip";
      const lines = budget.lines.filter((l) => isCatering(l.category, playbook));
      const amount = lines.reduce((s, l) => s + l.amount, 0);
      const perGuest = amount / input.guests;
      if (perGuest + 0.5 >= catDef.perGuestMin) return null;
      return {
        evidence: lines.length
          ? `Catering ${inr(amount)} is ${inr(perGuest)} per guest for ${input.guests} guests; the planning minimum is ${inr(catDef.perGuestMin)} per guest`
          : `No catering line for ${input.guests} guests; the planning minimum is ${inr(catDef.perGuestMin)} per guest`,
        affectedIds: lines.map((l) => l.id),
        suggestedFix: `Raise catering to at least ${inr(catDef.perGuestMin * input.guests)}.`,
      };
    }
    case "quantities.match": {
      if (!playbook?.minCostPerPortion) return "skip";
      const lines = budget.lines.filter((l) => isCatering(l.category, playbook));
      const amount = lines.reduce((s, l) => s + l.amount, 0);
      const need = plan.quantities.foodPortions * playbook.minCostPerPortion;
      if (amount + 1 >= need) return null;
      return {
        evidence: `Catering ${inr(amount)} covers ${Math.floor(amount / playbook.minCostPerPortion)} portions at ${inr(playbook.minCostPerPortion)} each; ${plan.quantities.foodPortions} portions need ${inr(need)}`,
        affectedIds: lines.map((l) => l.id),
        suggestedFix: `Raise catering by ${inr(need - amount)} or reduce portions.`,
      };
    }
    case "schedule.overlap": {
      const pairs: string[] = [];
      const ids = new Set<string>();
      const sorted = [...schedule].sort(byStart);
      for (let i = 0; i < sorted.length; i++) {
        for (let j = i + 1; j < sorted.length; j++) {
          const a = sorted[i];
          const b = sorted[j];
          if (b.day !== a.day) break;
          if (toMin(b.start) >= toMin(a.end)) continue;
          if (norm(a.space) !== norm(b.space)) continue;
          pairs.push(`${a.space}: ${span(a)} overlaps ${span(b)}`);
          ids.add(a.id).add(b.id);
        }
      }
      if (pairs.length === 0) return null;
      return { evidence: listSome(pairs), affectedIds: [...ids], suggestedFix: "Move one item of each pair to a free slot or another space." };
    }
    case "schedule.window": {
      const ws = toMin(input.startTime);
      const we = toMin(input.endTime);
      if (we <= ws) return "skip"; // overnight window cannot be expressed in HH:mm items
      const out = schedule.filter((i) => !ON_SITE.includes(i.kind) && (toMin(i.start) < ws || toMin(i.end) > we));
      if (out.length === 0) return null;
      return {
        evidence: `Outside ${input.startTime}–${input.endTime}: ${listSome(out.map(span))}`,
        affectedIds: out.map((i) => i.id),
        suggestedFix: `Fit these items between ${input.startTime} and ${input.endTime}.`,
      };
    }
    case "schedule.setup": {
      const day1 = schedule.filter((i) => i.day === 1).sort(byStart);
      const first = day1.find((i) => !ON_SITE.includes(i.kind));
      if (!first) return null;
      const ok = day1.some((i) => i.kind === "setup" && toMin(i.end) <= toMin(first.start));
      if (ok) return null;
      return {
        evidence: `No setup slot before the ${first.start} opening ('${first.title}')`,
        affectedIds: [first.id],
        suggestedFix: `Add a setup slot ending by ${first.start}.`,
      };
    }
    case "schedule.teardown": {
      const lastDay = Math.max(0, ...schedule.map((i) => i.day));
      const items = schedule.filter((i) => i.day === lastDay);
      const acts = items.filter((i) => !ON_SITE.includes(i.kind));
      if (acts.length === 0) return null;
      const lastEnd = Math.max(...acts.map((i) => toMin(i.end)));
      if (items.some((i) => i.kind === "teardown" && toMin(i.start) >= lastEnd)) return null;
      const last = acts.find((i) => toMin(i.end) === lastEnd)!;
      return {
        evidence: `No teardown after the last item ${span(last)} on day ${lastDay}`,
        affectedIds: [last.id],
        suggestedFix: `Add a teardown slot starting at or after ${last.end}.`,
      };
    }
    case "schedule.buffer": {
      const tight: string[] = [];
      const ids = new Set<string>();
      for (const group of groupBySpace(schedule)) {
        for (let k = 1; k < group.length; k++) {
          const gap = toMin(group[k].start) - toMin(group[k - 1].end);
          // setup may run right up to the opening, and teardown may start the moment the last item ends
          if (group[k - 1].kind === "setup" || group[k].kind === "teardown") continue;
          if (gap >= 0 && gap < 5) {
            tight.push(`${group[k].space}: ${span(group[k - 1])} → ${span(group[k])} (${gap} min gap)`);
            ids.add(group[k - 1].id).add(group[k].id);
          }
        }
      }
      if (tight.length === 0) return null;
      return { evidence: listSome(tight), affectedIds: [...ids], suggestedFix: "Leave at least 5 minutes (10 recommended) between items in a space." };
    }
    case "schedule.meal": {
      if (hoursPerDay(input) <= 4) return null;
      const days = Array.from({ length: input.days }, (_, d) => d + 1);
      const missing = days.filter((d) => !schedule.some((i) => i.day === d && (i.kind === "meal" || i.kind === "break")));
      if (missing.length === 0) return null;
      return {
        evidence: `${hoursPerDay(input).toFixed(1)} h event (${input.startTime}–${input.endTime}) with no meal or break on day ${missing.join(", ")}`,
        affectedIds: [],
        suggestedFix: "Add a meal or break at least every 4 hours.",
      };
    }
    case "schedule.duration": {
      const win = Math.max(0, toMin(input.endTime) - toMin(input.startTime)) || 24 * 60;
      const bad = schedule.filter((i) => {
        const d = toMin(i.end) - toMin(i.start);
        return d < 5 || (!ON_SITE.includes(i.kind) && d > win);
      });
      if (bad.length === 0) return null;
      return {
        evidence: listSome(bad.map((i) => `${span(i)} lasts ${toMin(i.end) - toMin(i.start)} min`)),
        affectedIds: bad.map((i) => i.id),
        suggestedFix: "Give each item between 5 minutes and the length of the event window.",
      };
    }
    case "checklist.cycle": {
      const cycles = findCycles(buildTaskGraph(checklist));
      if (cycles.length === 0) return null;
      const title = new Map(checklist.map((t) => [t.id, t.title]));
      return {
        evidence: listSome(cycles.map((c) => [...c, c[0]].map((id) => `'${title.get(id) ?? id}'`).join(" → "))),
        affectedIds: cycles.flat(),
        suggestedFix: "Remove one dependency in each loop.",
      };
    }
    case "checklist.past_due": {
      const late = checklist.filter((t) => t.dueDate && t.dueDate < today && t.status !== "done");
      if (late.length === 0) return null;
      return {
        evidence: `Due before today (${today}): ${listSome(late.map((t) => `'${t.title}' ${t.dueDate}`))}`,
        affectedIds: late.map((t) => t.id),
        suggestedFix: "Start these now, shorten them, or drop their dependencies.",
      };
    }
    case "checklist.coverage": {
      const texts = checklist.map(taskText);
      const covered = (label: string) => texts.some((tx) => labelsMatch(label, tx) || labelsMatch(tx, label));
      const cats = budget.lines.filter((l) => l.amount > 0).map((l) => l.category);
      const spaces = [...new Set(schedule.map((i) => i.space))].filter((s) => !/^(all|any|venue|-|n\/?a|tbd)?$/i.test(s.trim()));
      const missing = [
        ...cats.filter((c) => !covered(c)).map((c) => `budget category '${c}'`),
        ...spaces.filter((s) => !covered(s)).map((s) => `space '${s}'`),
      ];
      if (missing.length === 0) return null;
      const lineIds = budget.lines.filter((l) => !covered(l.category)).map((l) => l.id);
      const itemIds = schedule.filter((i) => spaces.includes(i.space) && !covered(i.space)).map((i) => i.id);
      return {
        evidence: `No task for ${listSome(missing)}`,
        affectedIds: [...lineIds, ...itemIds],
        suggestedFix: "Add a task with an owner for each of these.",
      };
    }
    case "checklist.owner": {
      const none = checklist.filter((t) => !t.ownerRole?.trim());
      if (none.length === 0) return null;
      return { evidence: `No owner: ${listSome(none.map((t) => `'${t.title}'`))}`, affectedIds: none.map((t) => t.id), suggestedFix: "Assign an owner role to every task." };
    }
    case "input.date_past": {
      if (input.date >= today) return null;
      return { evidence: `Event date ${input.date} is before today (${today})`, affectedIds: [], suggestedFix: "Choose a future date." };
    }
    case "input.capacity": {
      if (!input.venueCapacity || input.guests <= input.venueCapacity) return null;
      return {
        evidence: `${input.guests} guests for a venue that holds ${input.venueCapacity} (${input.guests - input.venueCapacity} over)`,
        affectedIds: [],
        suggestedFix: "Choose a larger venue, add an overflow space, or cap registrations.",
      };
    }
    case "a11y.wheelchair": {
      const n = input.accessibility.wheelchairUsers;
      if (n <= 0 || checklist.some((t) => ACCESS.wheelchair.test(taskText(t)))) return null;
      return {
        evidence: `${n} wheelchair user${n === 1 ? "" : "s"} expected, but no ramp or accessible-access task in ${checklist.length} tasks`,
        affectedIds: [],
        suggestedFix: "Add a task to check ramps, step-free routes, accessible toilets and reserved seating.",
      };
    }
    case "a11y.hearing": {
      if (!input.accessibility.hearingSupport) return null;
      const inTasks = checklist.some((t) => ACCESS.hearing.test(taskText(t)));
      const inBudget = budget.lines.some((l) => ACCESS.hearing.test(`${l.category} ${l.rationale}`));
      if (inTasks || inBudget) return null;
      return {
        evidence: "Hearing support requested, but no interpreter or captions task or budget line",
        affectedIds: [],
        suggestedFix: "Add a sign-language interpreter or live captions task with a budget line.",
      };
    }
    case "a11y.visual": {
      if (!input.accessibility.visualSupport || checklist.some((t) => ACCESS.visual.test(taskText(t)))) return null;
      return { evidence: "Visual support requested, but no large-print or audio programme task", affectedIds: [], suggestedFix: "Add a large-print and audio programme task." };
    }
    case "a11y.quiet": {
      if (!input.accessibility.quietRoom || checklist.some((t) => ACCESS.quiet.test(taskText(t)))) return null;
      return { evidence: "Quiet room requested, but no quiet-room task", affectedIds: [], suggestedFix: "Add a task to set up and staff a quiet room." };
    }
  }
}

function norm(s: string) {
  return s.trim().toLowerCase();
}

function groupBySpace(schedule: ScheduleItem[]): ScheduleItem[][] {
  const groups = new Map<string, ScheduleItem[]>();
  for (const i of schedule) {
    const k = `${i.day}|${norm(i.space)}`;
    const g = groups.get(k);
    if (g) g.push(i);
    else groups.set(k, [i]);
  }
  return [...groups.values()].map((g) => g.sort(byStart));
}

export const runChecks: RunChecks = (plan, input) => {
  const today = plan.today ?? todayIST();
  const round = plan.version;
  const checks: CheckResult[] = [];
  const objections: Objection[] = [];

  for (const id of Object.keys(CHECK_DEFS) as CheckId[]) {
    const def = CHECK_DEFS[id];
    let outcome: Outcome;
    try {
      outcome = evaluate(id, plan, input, today);
    } catch (err) {
      // a malformed draft must never crash the reviewer; record the check as skipped
      console.warn(`[engine] check ${id} threw`, err);
      outcome = "skip";
    }
    if (outcome === "skip") continue;
    checks.push({
      id,
      label: def.label,
      passed: outcome === null,
      step: def.step,
      severity: def.severity,
      ...(outcome ? { evidence: outcome.evidence } : {}),
    });
    if (outcome) {
      objections.push({
        id: `obj-r${round}-${id}`,
        round,
        checkId: id,
        severity: def.severity,
        step: def.step,
        title: def.title,
        evidence: outcome.evidence,
        affectedIds: outcome.affectedIds,
        suggestedFix: outcome.suggestedFix,
        source: "rule",
        status: "open",
      });
    }
  }
  return { checks, objections };
};

import type { Plan } from "@/lib/contracts";
import { addDays, daysBetween, toHm, toMin } from "./time";

// Plan health checks for the Operations Desk: feasibility, data quality, the assumptions the plan
// rests on, and a contingency sized from the plan's own risks. Pure functions, no model calls.

export type Level = "high" | "medium" | "low";

export interface Finding {
  id: string;
  level: Level;
  area: "schedule" | "tasks" | "budget" | "venue" | "people";
  message: string;
  fix: string;
}

const LEVEL_ORDER: Record<Level, number> = { high: 0, medium: 1, low: 2 };
const byLevel = <T extends { level: Level }>(xs: T[]) => [...xs].sort((a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level]);

/** Minutes of change-over the validator wants between setup and the first activity in a space. */
export const MIN_SETUP_GAP_MIN = 15;

/**
 * Event Plan Feasibility Validator: things that cannot physically or operationally happen as
 * written: clashes in one space, one person in two places, tasks due before what they depend on,
 * work due after the event, a venue too small, a budget that does not add up.
 */
export function feasibility(plan: Plan): Finding[] {
  const out: Finding[] = [];
  const items = [...plan.schedule].sort((a, b) => a.day - b.day || toMin(a.start) - toMin(b.start));
  const overlap = (a: (typeof items)[number], b: (typeof items)[number]) =>
    a.day === b.day && toMin(a.start) < toMin(b.end) && toMin(b.start) < toMin(a.end);

  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const a = items[i], b = items[j];
      if (!overlap(a, b)) continue;
      if (a.space === b.space) {
        out.push({ id: `clash-${a.id}-${b.id}`, level: "high", area: "schedule", message: `"${a.title}" and "${b.title}" overlap in ${a.space} (${a.start}–${a.end} and ${b.start}–${b.end}).`, fix: `Move one of them, or run "${b.title}" in another space.` });
      } else if (a.ownerRole === b.ownerRole) {
        out.push({ id: `owner-${a.id}-${b.id}`, level: "medium", area: "people", message: `${a.ownerRole} runs "${a.title}" (${a.space}) and "${b.title}" (${b.space}) at the same time.`, fix: `Name a deputy for one of them.` });
      }
    }
  }

  // setup needs a change-over before the first thing that happens in the same space
  for (const s of items.filter((x) => x.kind === "setup")) {
    const next = items.find((x) => x.day === s.day && x.space === s.space && x.kind !== "setup" && toMin(x.start) >= toMin(s.end));
    if (next) {
      const gap = toMin(next.start) - toMin(s.end);
      if (gap < MIN_SETUP_GAP_MIN) out.push({ id: `gap-${s.id}`, level: "medium", area: "schedule", message: `Setup in ${s.space} ends at ${s.end}, only ${gap} min before "${next.title}" at ${next.start}.`, fix: `Start setup at least ${MIN_SETUP_GAP_MIN - gap} min earlier, or confirm the crew can finish early.` });
    }
  }

  const open = toMin(plan.input.startTime), close = toMin(plan.input.endTime);
  for (const s of items) {
    const before = toMin(s.start) < open, after = toMin(s.end) > close;
    if (!before && !after) continue;
    const crew = s.kind === "setup" || s.kind === "teardown";
    out.push({
      id: `hours-${s.id}`,
      level: crew ? "low" : "medium",
      area: "venue",
      message: `"${s.title}" runs ${s.start}–${s.end}, outside event hours ${plan.input.startTime}–${plan.input.endTime}.`,
      fix: crew ? `Check the venue booking covers ${toHm(Math.min(toMin(s.start), open))}–${toHm(Math.max(toMin(s.end), close))}.` : `Fit it inside event hours or extend the venue booking.`,
    });
  }

  const tasks = new Map(plan.checklist.map((t) => [t.id, t]));
  for (const t of plan.checklist) {
    for (const d of t.dependsOn) {
      const dep = tasks.get(d);
      if (!dep) {
        out.push({ id: `dep-${t.id}-${d}`, level: "high", area: "tasks", message: `"${t.title}" depends on ${d}, which is not in the checklist.`, fix: `Add the missing task or remove the dependency.` });
      } else if (dep.dueDate && t.dueDate && daysBetween(addDays(dep.dueDate, t.durationDays), t.dueDate) < 0) {
        out.push({ id: `seq-${t.id}-${d}`, level: "high", area: "tasks", message: `"${t.title}" needs ${t.durationDays} day(s) after "${dep.title}" (due ${dep.dueDate}) but is due ${t.dueDate}.`, fix: `Move its due date to ${addDays(dep.dueDate, t.durationDays)} or finish "${dep.title}" sooner.` });
      }
    }
    if (t.dueDate && !t.eventDay && daysBetween(plan.input.date, t.dueDate) > 0) {
      out.push({ id: `late-${t.id}`, level: "high", area: "tasks", message: `"${t.title}" is due ${t.dueDate}, after the event on ${plan.input.date}.`, fix: `Bring it forward to before the event.` });
    }
  }

  const cap = plan.input.venueCapacity;
  if (cap && plan.input.guests > cap) {
    out.push({ id: "capacity", level: "high", area: "venue", message: `${plan.input.guests} guests for a venue that holds ${cap}.`, fix: `Cap registrations at ${cap}, stagger entry, or add space.` });
  }

  const lines = plan.budget.lines.reduce((s, l) => s + l.amount, 0);
  if (lines + plan.budget.contingency > plan.input.budget) {
    out.push({ id: "budget-over", level: "high", area: "budget", message: `Budget lines (${lines}) plus contingency (${plan.budget.contingency}) exceed the budget of ${plan.input.budget}.`, fix: `Trim the lowest-priority lines.` });
  }
  return byLevel(out);
}

export interface QualityIssue {
  id: string;
  level: Level;
  field: string;
  message: string;
}

/**
 * Event Data Quality Monitor: missing or inconsistent facts that would make the plan wrong
 * without anyone noticing. The score starts at 100 and loses 15, 8 or 3 per issue.
 */
export function dataQuality(plan: Plan): { score: number; issues: QualityIssue[] } {
  const issues: QualityIssue[] = [];
  const add = (id: string, level: Level, field: string, message: string) => issues.push({ id, level, field, message });
  const i = plan.input;

  if (!i.venueCapacity) add("cap", "medium", "Venue capacity", "Venue capacity is not confirmed, so crowd and seating checks use guesses.");
  if (!i.city) add("city", "low", "City", "No city, so the weather and local-rule checks cannot run.");
  if (i.accessibility.wheelchairUsers > i.guests) add("wheel", "high", "Accessibility", `${i.accessibility.wheelchairUsers} wheelchair users is more than ${i.guests} guests.`);
  if (plan.quantities.accessibleSeats < i.accessibility.wheelchairUsers) add("seats", "high", "Quantities", `${plan.quantities.accessibleSeats} accessible seats for ${i.accessibility.wheelchairUsers} wheelchair users.`);
  if (plan.quantities.volunteers === 0 && i.guests > 50) add("vol", "medium", "Quantities", "No volunteers planned for more than 50 guests.");

  for (const t of plan.checklist) {
    if (!t.dueDate) add(`due-${t.id}`, "medium", "Checklist", `"${t.title}" has no due date.`);
    if (!t.ownerRole.trim()) add(`own-${t.id}`, "high", "Checklist", `"${t.title}" has no owner.`);
  }
  for (const s of plan.schedule) if (!s.ownerRole.trim()) add(`sown-${s.id}`, "high", "Schedule", `"${s.title}" has no owner.`);
  for (const l of plan.budget.lines) if (l.amount <= 0) add(`amt-${l.id}`, "medium", "Budget", `"${l.category}" has no money against it.`);
  for (const r of plan.risks) if (!r.mitigation.trim()) add(`mit-${r.id}`, "medium", "Risks", `"${r.title}" has no mitigation.`);

  // guest counts written into task titles should agree with the input
  for (const t of plan.checklist) {
    const m = t.title.match(/\b(\d[\d,]*)\s+(?:guests|attendees|people)\b/i);
    if (m && Number(m[1].replace(/,/g, "")) !== i.guests) add(`count-${t.id}`, "medium", "Checklist", `"${t.title}" says ${m[1]} guests; the plan is for ${i.guests}.`);
  }

  const cost = { high: 15, medium: 8, low: 3 } as const;
  const score = Math.max(0, 100 - issues.reduce((s, x) => s + cost[x.level], 0));
  return { score, issues: byLevel(issues) };
}

export interface Assumption {
  id: string;
  text: string;
  source: "brief" | "estimate" | "attendance" | "weather";
  ask: string;
}

/**
 * AI Assumption Auditor: everything the plan takes for granted, with the question that would
 * confirm it. The organiser ticks them off as they are verified.
 */
export function assumptionAudit(plan: Plan): Assumption[] {
  const out: Assumption[] = plan.brief.assumptions.map((text, n) => ({ id: `b${n}`, text, source: "brief" as const, ask: "Confirm this with the person who owns it." }));
  out.push({ id: "turnout", text: `All ${plan.input.guests} registered guests arrive; no historical turnout data is used.`, source: "attendance", ask: "What share of registrations turned up at your last similar event?" });
  plan.quantities.notes.forEach((n, k) => {
    if (/estimate/i.test(n)) out.push({ id: `q${k}`, text: n.replace(/\s*\(planning estimate\)\s*$/i, ""), source: "estimate", ask: "Is this ratio right for your crowd and venue?" });
  });
  if (plan.input.venueType !== "indoor") out.push({ id: "wx", text: "The weather will allow an outdoor programme.", source: "weather", ask: "Re-check the forecast 3 days out and confirm the rain plan." });
  return out;
}

export interface ContingencyAdvice {
  currentPct: number;
  recommendedPct: number;
  recommended: number;
  parts: { label: string; pct: number }[];
}

/**
 * Dynamic contingency: reserve sized from the plan's risk profile instead of a flat percentage.
 * 3 % base, plus each risk's likelihood × severity / 25 × 4 %, plus 2 % for outdoor venues and
 * 1 % per extra day; clamped to 3–20 %.
 */
export function contingencyAdvice(plan: Plan): ContingencyAdvice {
  const parts: { label: string; pct: number }[] = [{ label: "Base reserve", pct: 3 }];
  for (const r of plan.risks) parts.push({ label: r.title, pct: Math.round(((r.likelihood * r.severity) / 25) * 4 * 10) / 10 });
  if (plan.input.venueType !== "indoor") parts.push({ label: "Outdoor or mixed venue", pct: 2 });
  if (plan.input.days > 1) parts.push({ label: `${plan.input.days - 1} extra day(s)`, pct: plan.input.days - 1 });
  const raw = parts.reduce((s, p) => s + p.pct, 0);
  const recommendedPct = Math.round(Math.min(20, Math.max(3, raw)) * 10) / 10;
  const total = plan.budget.total || plan.input.budget;
  return {
    currentPct: total ? Math.round((plan.budget.contingency / total) * 1000) / 10 : 0,
    recommendedPct,
    recommended: Math.round((total * recommendedPct) / 100),
    parts,
  };
}

/** Schedule helpers shared by impact analysis and option building. */
import type { BudgetLine, Plan, Playbook, ScheduleItem } from "@/lib/contracts";
import { fromMin, isCatering, labelsMatch, toMin } from "@/lib/engine/util";
import type { Incident } from "./types";

/** End of the last non-teardown item on a day, in minutes. */
export function lastEnd(items: ScheduleItem[], day: number): number {
  return Math.max(0, ...items.filter((s) => s.day === day && s.kind !== "teardown").map((s) => toMin(s.end)));
}

/** Minutes two items overlap on the same day. */
export function clash(a: ScheduleItem, b: ScheduleItem): number {
  if (a.day !== b.day) return 0;
  return Math.max(0, Math.min(toMin(a.end), toMin(b.end)) - Math.max(toMin(a.start), toMin(b.start)));
}

export function overlaps(a: ScheduleItem, b: ScheduleItem): boolean {
  return a.day === b.day && toMin(a.start) < toMin(b.end) && toMin(b.start) < toMin(a.end);
}

export const isMealOrBreak = (s: ScheduleItem) => s.kind === "meal" || s.kind === "break";
export const isProgramme = (s: ScheduleItem) => s.kind === "activity" || s.kind === "ceremony";

/** The incident's delay in whole minutes; 0 for a cancellation. */
export function delayOf(incident: Incident): number {
  return incident.kind === "delay" ? Math.max(0, Math.round(incident.minutes ?? 0)) : 0;
}

/** The item moved later by `minutes`, keeping its length. */
export function shiftedBy(item: ScheduleItem, minutes: number): ScheduleItem {
  return { ...item, start: fromMin(toMin(item.start) + minutes), end: fromMin(toMin(item.end) + minutes) };
}

/** Scheduler rules for re-timing only: mealEveryHours 24 so no new breaks appear mid-event. */
export function rulesFor(playbook: Playbook) {
  return { setupMinutes: playbook.setupMinutes, teardownMinutes: playbook.teardownMinutes, bufferMinutes: playbook.bufferMinutes, mealEveryHours: 24 };
}

/** The budget line an item's vendor belongs to: meals and breaks → catering, otherwise a label match. */
export function budgetLineFor(plan: Plan, item: ScheduleItem, playbook: Playbook): BudgetLine | undefined {
  if (isMealOrBreak(item)) {
    const food = plan.budget.lines.find((l) => isCatering(l.category, playbook));
    if (food) return food;
  }
  return plan.budget.lines.find((l) => labelsMatch(l.category, item.title) || labelsMatch(l.category, item.space));
}

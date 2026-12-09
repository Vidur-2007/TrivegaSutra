/**
 * Due dates by backward pass over the task graph (spec 02 §2.4), using graphology.
 * due(t) = min over dependents d of (due(d) − duration(d)); a task without dependents is due one day
 * before the event, or on the day for event-day tasks. Edges inside a cycle are ignored for dates
 * (the cycles are returned so the checklist.cycle check can object). Never earlier than today: a
 * date that would be in the past becomes today and the task's rationale says so.
 */
import { addDays, format, parseISO } from "date-fns";
import type { ComputeDueDates, DueDatesResult, EventInput, Task } from "@/lib/contracts";
import { buildTaskGraph, findCycles } from "./graph";
import { todayIST } from "./util";

const ymd = (d: Date) => format(d, "yyyy-MM-dd");
const days = (t: Task) => Math.max(0, Math.ceil(t.durationDays - 1e-9));

export const CLAMP_NOTE = "Due date moved to today: the dependency chain needed it earlier.";

export function computeDueDatesAt(input: EventInput, tasks: Task[], today: string): DueDatesResult {
  const g = buildTaskGraph(tasks);
  const cycles = findCycles(g);
  const comp = new Map<string, number>();
  cycles.forEach((c, i) => c.forEach((id) => comp.set(id, i)));
  const inCycleEdge = (a: string, b: string) => comp.has(a) && comp.get(a) === comp.get(b);
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const event = parseISO(input.date);

  // latest finish, as a day offset from the event date
  const due = new Map<string, number>();
  const visiting = new Set<string>();
  const dueOf = (id: string): number => {
    const known = due.get(id);
    if (known !== undefined) return known;
    visiting.add(id);
    const t = byId.get(id)!;
    const dependents = g.outNeighbors(id).filter((d) => !inCycleEdge(id, d) && !visiting.has(d));
    const value = dependents.length
      ? Math.min(...dependents.map((d) => dueOf(d) - days(byId.get(d)!)))
      : t.eventDay
        ? 0
        : -1;
    visiting.delete(id);
    due.set(id, value);
    return value;
  };

  const out = tasks.map((t) => {
    const offset = dueOf(t.id);
    const date = ymd(addDays(event, offset));
    if (date < today) {
      return {
        ...t,
        dueDate: today,
        rationale: t.rationale.includes(CLAMP_NOTE) ? t.rationale : `${t.rationale} ${CLAMP_NOTE} (${date})`.trim(),
      };
    }
    return { ...t, dueDate: date };
  });

  return { tasks: out, criticalPath: criticalPath(tasks, g, inCycleEdge), cycles };
}

export const computeDueDates: ComputeDueDates = (input, tasks) => computeDueDatesAt(input, tasks, todayIST());

/** Longest chain by total duration (ties: the chain that appears first in the checklist). */
function criticalPath(tasks: Task[], g: ReturnType<typeof buildTaskGraph>, inCycleEdge: (a: string, b: string) => boolean): string[] {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const order = new Map(tasks.map((t, i) => [t.id, i]));
  const dist = new Map<string, number>();
  const prev = new Map<string, string | undefined>();
  const visiting = new Set<string>();
  const longest = (id: string): number => {
    const known = dist.get(id);
    if (known !== undefined) return known;
    visiting.add(id);
    let best = 0;
    let from: string | undefined;
    const preds = g
      .inNeighbors(id)
      .filter((p) => !inCycleEdge(p, id) && !visiting.has(p))
      .sort((a, b) => order.get(a)! - order.get(b)!);
    for (const p of preds) {
      const d = longest(p);
      if (d > best) {
        best = d;
        from = p;
      }
    }
    visiting.delete(id);
    const value = best + Math.max(0, byId.get(id)!.durationDays);
    dist.set(id, value);
    prev.set(id, from);
    return value;
  };

  let end: string | undefined;
  let max = -1;
  for (const t of tasks) {
    const d = longest(t.id);
    if (d > max) {
      max = d;
      end = t.id;
    }
  }
  const path: string[] = [];
  for (let cur = end; cur !== undefined; cur = prev.get(cur)) path.unshift(cur);
  return path;
}

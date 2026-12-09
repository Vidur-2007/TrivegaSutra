/** Impact analysis: where an event-day incident reaches in the schedule and the task graph. */
import type { Plan, Playbook, ScheduleItem } from "@/lib/contracts";
import { labelsMatch, toMin } from "@/lib/engine/util";
import { budgetLineFor, clash, delayOf, isMealOrBreak, isProgramme, lastEnd, overlaps, shiftedBy } from "./shared";
import type { Impact, ImpactedItem, ImpactedTask, Incident } from "./types";

const itemRef = (s: ScheduleItem, reason: string, shiftMin?: number): ImpactedItem => ({
  id: s.id,
  title: s.title,
  space: s.space,
  ownerRole: s.ownerRole,
  reason,
  ...(shiftMin === undefined ? {} : { shiftMin }),
});

/**
 * Same-space followers. After a delay each one starts no earlier than the previous end plus the
 * buffer, and the cascade stops at the first item that does not need to move. After a cancellation
 * they are listed as free to move earlier. Returns the latest end the cascade pushes to.
 */
function sameSpaceCascade(plan: Plan, target: ScheduleItem, moved: ScheduleItem, incident: Incident, buffer: number) {
  const items: ImpactedItem[] = [];
  const followers = plan.schedule
    .filter((s) => s.id !== target.id && s.day === target.day && s.space === target.space && toMin(s.start) >= toMin(target.start))
    .sort((a, b) => toMin(a.start) - toMin(b.start));

  if (incident.kind === "cancel") {
    const freed = toMin(target.end) - toMin(target.start) + buffer;
    for (const f of followers) {
      const earlier = Math.min(toMin(f.start) - toMin(target.start), freed);
      items.push(itemRef(f, `Can move up to ${earlier} min earlier now that "${target.title}" is cancelled`));
    }
    return { items, pushedEnd: 0 };
  }

  let cursor = toMin(moved.end);
  let pushedEnd = 0;
  for (const f of followers) {
    const earliest = cursor + (f.kind === "teardown" ? 0 : buffer);
    const shift = Math.max(0, earliest - toMin(f.start));
    if (shift === 0) break;
    items.push(itemRef(f, `Starts ${shift} min later: "${target.title}" now ends at ${moved.end}`, shift));
    cursor = toMin(f.end) + shift;
    if (f.kind !== "teardown") pushedEnd = Math.max(pushedEnd, cursor);
  }
  return { items, pushedEnd };
}

/** Event-day tasks linked to the item (same owner, vendor or title), then everything that depends on them. */
function linkedTasks(plan: Plan, target: ScheduleItem, playbook: Playbook): ImpactedTask[] {
  const onTheDay = (t: Plan["checklist"][number]) => t.eventDay || t.dueDate === plan.input.date;
  const line = budgetLineFor(plan, target, playbook);
  const direct = plan.checklist.filter(
    (t) =>
      onTheDay(t) &&
      (t.ownerRole === target.ownerRole || (line && labelsMatch(t.category, line.category)) || labelsMatch(t.title, target.title)),
  );
  const tasks: ImpactedTask[] = direct.map((t) => ({
    id: t.id,
    title: t.title,
    ownerRole: t.ownerRole,
    reason: `Linked to "${target.title}" (${t.ownerRole === target.ownerRole ? "same owner" : "same vendor or activity"})`,
  }));

  const seen = new Set(direct.map((t) => t.id));
  const queue = [...seen];
  for (let id = queue.shift(); id !== undefined; id = queue.shift()) {
    const upstream = plan.checklist.find((x) => x.id === id)?.title ?? id;
    for (const t of plan.checklist) {
      if (!seen.has(t.id) && t.dependsOn.includes(id) && onTheDay(t)) {
        seen.add(t.id);
        queue.push(t.id);
        tasks.push({ id: t.id, title: t.title, ownerRole: t.ownerRole, reason: `Depends on "${upstream}"` });
      }
    }
  }
  return tasks;
}

/** Where the incident reaches: same-space followers, owner clashes, the close, related tasks and their dependents. */
export function analyseImpact(plan: Plan, incident: Incident, playbook: Playbook): Impact {
  const target = plan.schedule.find((s) => s.id === incident.itemId);
  if (!target) throw new Error(`Unknown schedule item ${incident.itemId}`);
  const isDelay = incident.kind === "delay";
  const moved = isDelay ? shiftedBy(target, delayOf(incident)) : target;

  const cascade = sameSpaceCascade(plan, target, moved, incident, playbook.bufferMinutes);
  const items = [...cascade.items];
  const conflicts = new Set<string>();

  if (isDelay) {
    // the owner of the delayed item may now be needed in two places
    for (const s of plan.schedule) {
      const newClash = s.id !== target.id && s.ownerRole === target.ownerRole && s.space !== target.space && overlaps(s, moved) && !overlaps(s, target);
      if (newClash) {
        conflicts.add(target.ownerRole);
        items.push(itemRef(s, `${s.ownerRole} is also needed for "${target.title}" until ${moved.end}`));
      }
    }
    // a delayed meal or break now clashes with programme items elsewhere: guests must choose
    if (isMealOrBreak(target)) {
      for (const s of plan.schedule) {
        if (isProgramme(s) && s.space !== target.space && clash(moved, s) > clash(target, s)) {
          items.push(itemRef(s, `Overlaps the delayed "${target.title}" by ${clash(moved, s)} min: guests must choose`));
        }
      }
    }
  }

  const tasks = linkedTasks(plan, target, playbook);
  const close = toMin(plan.input.endTime);
  const before = lastEnd(plan.schedule, target.day);
  const movedEnd = isDelay && target.kind !== "teardown" ? toMin(moved.end) : 0;
  const overrunMin = Math.max(0, Math.max(before, cascade.pushedEnd, movedEnd) - Math.max(before, close));
  const roles = [...new Set([target.ownerRole, ...items.map((i) => i.ownerRole), ...tasks.map((t) => t.ownerRole)])];
  return { incident, target, items, tasks, roles, overrunMin, conflicts: [...conflicts] };
}

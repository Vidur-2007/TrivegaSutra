/**
 * Fix linking (spec 03 §3.3): compares two drafts by id and returns the concrete change a revision
 * made for one objection, so `fix.applied` can turn the right card green.
 */
import type { BudgetLine, Change, Objection, Risk, ScheduleItem, StepKind, Task } from "@/lib/contracts";
import type { Draft } from "../state";
import { inr } from "../util";

/** Any item of a draft section. */
export type Item = ScheduleItem | BudgetLine | Task | Risk;
const sectionItems = (d: Draft, step: StepKind): Item[] =>
  step === "schedule" ? d.schedule : step === "budget" ? (d.budget?.lines ?? []) : step === "checklist" ? d.checklist : d.risks;

/** One-line text of a draft item for a change record: times for slots, amounts for lines, durations for tasks. */
function describe(it: Item | undefined): string | null {
  if (!it) return null;
  if ("start" in it) return `${it.title} ${it.start}–${it.end} (${it.space})`;
  if ("amount" in it) return `${it.category} ${inr(it.amount)}`;
  if ("durationDays" in it) return `${it.title} (${it.durationDays} d${it.dueDate ? `, due ${it.dueDate}` : ""})`;
  return it.title;
}

/** Names of the fields whose values differ between two versions of an item. */
function changedFields(before: Item | undefined, after: Item | undefined): string[] {
  const value = (x: Item | undefined, k: string): unknown => (x ? Reflect.get(x, k) : undefined);
  return Object.keys({ ...before, ...after }).filter((k) => JSON.stringify(value(before, k)) !== JSON.stringify(value(after, k)));
}

/**
 * The concrete change a revision made for one objection, computed by comparing drafts by id.
 * `modelChanged` holds the ids the model itself edited; a placement tool may also shift
 * neighbours, so the model's own edits are preferred when picking the change to show.
 */
export function changeFor(
  o: Objection,
  before: Draft,
  after: Draft,
  reason: string,
  modelChanged: Set<string> = new Set(),
  /** added items already linked to another objection in this revision */
  claimed: Set<string> = new Set(),
): Change | null {
  const b = new Map(sectionItems(before, o.step).map((x) => [x.id, x]));
  const a = new Map(sectionItems(after, o.step).map((x) => [x.id, x]));
  const differs = (id: string) => JSON.stringify(b.get(id)) !== JSON.stringify(a.get(id));
  const mk = (id: string): Change => {
    const was = describe(b.get(id));
    let now = describe(a.get(id));
    if (was !== null && was === now) {
      const fields = changedFields(b.get(id), a.get(id));
      now = `${now} — changed ${fields.join(", ")}`;
    }
    return { path: `${o.step}.${id}`, before: was, after: now, reason, objectionId: o.id };
  };
  const candidates = o.affectedIds.filter((id) => (b.has(id) || a.has(id)) && differs(id));
  const affected = candidates.find((id) => modelChanged.has(id)) ?? candidates[0];
  if (affected) return mk(affected);
  if (o.step === "budget" && before.budget && after.budget && before.budget.total !== after.budget.total) {
    return { path: "budget.total", before: inr(before.budget.total), after: inr(after.budget.total), reason, objectionId: o.id };
  }
  // a new item (e.g. a missing task) answers an objection whose items did not change; each new item answers one objection
  const added = [...a.keys()].find((id) => !b.has(id) && !claimed.has(id));
  if (added) {
    claimed.add(added);
    return mk(added);
  }
  return null;
}

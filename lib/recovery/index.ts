/**
 * Live event impact and recovery (no model calls).
 *
 * An incident on the event day (an item delayed or cancelled) is propagated through the plan:
 * same-space items that must move, owners double-booked, the end of the day, related tasks and
 * their dependents in the task graph. Then up to three recovery options are built in code, each
 * re-timed by the engine's scheduler, and validated by the engine's 24 rule checks plus hard
 * constraints (the Devil's Advocate's rule layer). The organiser approves one; the result is a
 * new plan version with a diff and a message per affected owner role.
 * Costs come only from playbook per-guest bands (planning estimates).
 */
import type { BudgetLine, Plan, Playbook, ScheduleItem, Severity } from "@/lib/contracts";
import { diffPlans, healthScore, placeSchedule, runChecks } from "@/lib/engine";
import { findCategory, fromMin, inr, isCatering, labelsMatch, toMin } from "@/lib/engine/util";

export type ItemStatus = "planned" | "in_progress" | "done" | "delayed" | "blocked" | "cancelled";

export type Incident = {
  /** schedule item id */
  itemId: string;
  kind: "delay" | "cancel";
  /** minutes, for a delay */
  minutes?: number;
  /** current time on the event day, HH:mm */
  now: string;
  note?: string;
};

export type ImpactedItem = { id: string; title: string; space: string; ownerRole: string; reason: string; shiftMin?: number };
export type ImpactedTask = { id: string; title: string; ownerRole: string; reason: string };

export type Impact = {
  incident: Incident;
  target: ScheduleItem;
  items: ImpactedItem[];
  tasks: ImpactedTask[];
  roles: string[];
  /** minutes the last activity of the day would run past the planned close, if nothing is done */
  overrunMin: number;
  /** owner roles booked in two places at once after the delay */
  conflicts: string[];
};

export type OptionKind = "shift" | "compress" | "backup" | "close_gap" | "free_time";
export type Verdict = "approved" | "caveats" | "rejected";

export type RecoveryOption = {
  id: OptionKind;
  title: string;
  summary: string;
  schedule: ScheduleItem[];
  budget: Plan["budget"];
  extraCost: number;
  /** minutes the day now ends later than planned (0 or more) */
  endDelayMin: number;
  itemsMoved: number;
  /** extra minutes the incident item overlaps programme items in other spaces (meals and breaks) */
  guestClashMin: number;
  healthBefore: number;
  healthAfter: number;
  newIssues: { checkId: string; severity: Severity; evidence: string }[];
  hardViolations: string[];
  verdict: Verdict;
  roles: string[];
  recommended: boolean;
  costNote?: string;
};

export type RecoveryResult = { impact: Impact; options: RecoveryOption[] };

const lastEnd = (items: ScheduleItem[], day: number) =>
  Math.max(0, ...items.filter((s) => s.day === day && s.kind !== "teardown").map((s) => toMin(s.end)));

/** minutes two items overlap on the same day */
export const clash = (a: ScheduleItem, b: ScheduleItem) =>
  a.day !== b.day ? 0 : Math.max(0, Math.min(toMin(a.end), toMin(b.end)) - Math.max(toMin(a.start), toMin(b.start)));

const overlaps = (a: ScheduleItem, b: ScheduleItem) => a.day === b.day && toMin(a.start) < toMin(b.end) && toMin(b.start) < toMin(a.end);

function rulesFor(playbook: Playbook) {
  return { setupMinutes: playbook.setupMinutes, teardownMinutes: playbook.teardownMinutes, bufferMinutes: playbook.bufferMinutes, mealEveryHours: 24 }; // re-time only: never insert new breaks mid-event
}

/** The budget line an item's vendor belongs to: meals and breaks → catering, otherwise a label match. */
export function budgetLineFor(plan: Plan, item: ScheduleItem, playbook: Playbook): BudgetLine | undefined {
  if (item.kind === "meal" || item.kind === "break") {
    const food = plan.budget.lines.find((l) => isCatering(l.category, playbook));
    if (food) return food;
  }
  return plan.budget.lines.find((l) => labelsMatch(l.category, item.title) || labelsMatch(l.category, item.space));
}

/** Where the incident reaches: same-space followers, owner clashes, the close, related tasks and their dependents. */
export function analyseImpact(plan: Plan, incident: Incident, playbook: Playbook): Impact {
  const target = plan.schedule.find((s) => s.id === incident.itemId);
  if (!target) throw new Error(`Unknown schedule item ${incident.itemId}`);
  const buffer = playbook.bufferMinutes;
  const d = incident.kind === "delay" ? Math.max(0, Math.round(incident.minutes ?? 0)) : 0;
  const items: ImpactedItem[] = [];
  const conflicts = new Set<string>();

  const moved: ScheduleItem = incident.kind === "delay" ? { ...target, start: fromMin(toMin(target.start) + d), end: fromMin(toMin(target.end) + d) } : target;

  // same-space cascade: each follower starts no earlier than the previous end + buffer
  const followers = plan.schedule
    .filter((s) => s.id !== target.id && s.day === target.day && s.space === target.space && toMin(s.start) >= toMin(target.start))
    .sort((a, b) => toMin(a.start) - toMin(b.start));
  let cursor = incident.kind === "delay" ? toMin(moved.end) : toMin(target.start);
  let pushedEnd = 0;
  for (const f of followers) {
    if (incident.kind === "cancel") {
      items.push({ id: f.id, title: f.title, space: f.space, ownerRole: f.ownerRole, reason: `Can move up to ${Math.min(toMin(f.start) - toMin(target.start), toMin(target.end) - toMin(target.start) + buffer)} min earlier now that "${target.title}" is cancelled` });
      continue;
    }
    const need = cursor + (f.kind === "teardown" ? 0 : buffer);
    const shift = Math.max(0, need - toMin(f.start));
    if (shift > 0) {
      items.push({ id: f.id, title: f.title, space: f.space, ownerRole: f.ownerRole, reason: `Starts ${shift} min later: "${target.title}" now ends at ${moved.end}`, shiftMin: shift });
      cursor = toMin(f.end) + shift;
      if (f.kind !== "teardown") pushedEnd = Math.max(pushedEnd, cursor);
    } else break;
  }

  // the owner of the delayed item may now be needed in two places
  if (incident.kind === "delay") {
    for (const s of plan.schedule) {
      if (s.id !== target.id && s.ownerRole === target.ownerRole && s.space !== target.space && overlaps(s, moved) && !overlaps(s, target)) {
        conflicts.add(target.ownerRole);
        items.push({ id: s.id, title: s.title, space: s.space, ownerRole: s.ownerRole, reason: `${s.ownerRole} is also needed for "${target.title}" until ${moved.end}` });
      }
    }
  }

  // a delayed meal or break now clashes with programme items elsewhere: guests must choose
  if (incident.kind === "delay" && (target.kind === "meal" || target.kind === "break")) {
    for (const s of plan.schedule) {
      if ((s.kind === "activity" || s.kind === "ceremony") && s.space !== target.space && clash(moved, s) > clash(target, s)) {
        items.push({ id: s.id, title: s.title, space: s.space, ownerRole: s.ownerRole, reason: `Overlaps the delayed "${target.title}" by ${clash(moved, s)} min: guests must choose` });
      }
    }
  }

  // tasks: same owner or same vendor category, event-day or due on the day, plus their dependents
  const line = budgetLineFor(plan, target, playbook);
  const direct = plan.checklist.filter(
    (t) => (t.eventDay || t.dueDate === plan.input.date) && (t.ownerRole === target.ownerRole || (line && labelsMatch(t.category, line.category)) || labelsMatch(t.title, target.title)),
  );
  const tasks: ImpactedTask[] = direct.map((t) => ({ id: t.id, title: t.title, ownerRole: t.ownerRole, reason: `Linked to "${target.title}" (${t.ownerRole === target.ownerRole ? "same owner" : "same vendor or activity"})` }));
  const seen = new Set(direct.map((t) => t.id));
  const queue = [...seen];
  while (queue.length) {
    const id = queue.shift()!;
    for (const t of plan.checklist) {
      if (!seen.has(t.id) && t.dependsOn.includes(id) && (t.eventDay || t.dueDate === plan.input.date)) {
        seen.add(t.id);
        queue.push(t.id);
        tasks.push({ id: t.id, title: t.title, ownerRole: t.ownerRole, reason: `Depends on "${plan.checklist.find((x) => x.id === id)?.title ?? id}"` });
      }
    }
  }

  const close = toMin(plan.input.endTime);
  const before = lastEnd(plan.schedule, target.day);
  const overrunMin = Math.max(0, Math.max(before, pushedEnd, incident.kind === "delay" && target.kind !== "teardown" ? toMin(moved.end) : 0) - Math.max(before, close));
  const roles = [...new Set([target.ownerRole, ...items.map((i) => i.ownerRole), ...tasks.map((t) => t.ownerRole)])];
  return { incident, target, items, tasks, roles, overrunMin, conflicts: [...conflicts] };
}

// ───────────── options ─────────────

/** Items already started or finished cannot move; the incident item is pinned to its new time. */
function pinned(schedule: ScheduleItem[], now: string, statuses: Record<string, ItemStatus>, pin?: ScheduleItem): ScheduleItem[] {
  const n = toMin(now);
  return schedule.map((s) => {
    if (pin && s.id === pin.id) return { ...pin, fixed: true };
    const st = statuses[s.id];
    const started = st === "done" || st === "in_progress" || toMin(s.start) < n;
    return started ? { ...s, fixed: true } : s;
  });
}

function replace(plan: Plan, schedule: ScheduleItem[], playbook: Playbook) {
  const placed = placeSchedule(plan.input, schedule, rulesFor(playbook));
  const original = new Map(plan.schedule.map((s) => [s.id, s]));
  // keep the caller's own `fixed` flags out of the result unless the plan had them
  return placed.map((s) => (original.get(s.id)?.fixed ? s : (({ fixed: _f, ...rest }) => rest)(s)));
}

function backupCost(plan: Plan, item: ScheduleItem, playbook: Playbook): { cost: number; note: string; category: string } | null {
  const line = budgetLineFor(plan, item, playbook);
  if (!line) return null;
  const band = findCategory(playbook, line.category);
  const perGuest = band?.perGuestMin ?? 0;
  if (perGuest <= 0) return null;
  // a replacement vendor at the playbook minimum, for the share of the day this item covers
  const share = item.kind === "meal" || item.kind === "break" ? 1 : Math.min(1, (toMin(item.end) - toMin(item.start)) / Math.max(60, toMin(plan.input.endTime) - toMin(plan.input.startTime)));
  const cost = Math.ceil((perGuest * plan.input.guests * share) / 100) * 100;
  return {
    cost,
    category: line.category,
    note: `${line.category} at the playbook minimum ${inr(perGuest)} per guest × ${plan.input.guests} guests${share < 1 ? ` × ${Math.round(share * 100)} % of the day` : ""} (planning estimate)`,
  };
}

function validate(plan: Plan, playbook: Playbook, opt: Omit<RecoveryOption, "healthBefore" | "healthAfter" | "newIssues" | "verdict" | "recommended" | "itemsMoved" | "endDelayMin" | "roles" | "guestClashMin">, targetId: string): RecoveryOption {
  const base = runChecks({ ...plan, playbook }, plan.input);
  const next = runChecks({ ...plan, schedule: opt.schedule, budget: opt.budget, playbook }, plan.input);
  const failedBefore = new Set(base.checks.filter((c) => !c.passed).map((c) => c.id));
  const newIssues = next.objections
    .filter((o) => !failedBefore.has(o.checkId))
    .map((o) => ({ checkId: o.checkId, severity: o.severity, evidence: o.evidence }));

  const before = new Map(plan.schedule.map((s) => [s.id, s]));
  const changed = opt.schedule.filter((s) => {
    const b = before.get(s.id);
    return s.id !== targetId && (!b || b.start !== s.start || b.end !== s.end);
  });
  const days = [...new Set(plan.schedule.map((s) => s.day))];
  const endDelayMin = Math.max(0, ...days.map((d) => lastEnd(opt.schedule, d) - lastEnd(plan.schedule, d)));
  const verdict: Verdict =
    opt.hardViolations.length > 0 || newIssues.some((i) => i.severity === "blocker") ? "rejected" : newIssues.some((i) => i.severity === "major") ? "caveats" : "approved";
  const roles = [...new Set([...changed.map((s) => s.ownerRole), ...opt.schedule.filter((s) => s.id === targetId).map((s) => s.ownerRole)])];
  const t0 = plan.schedule.find((s) => s.id === targetId);
  const t1 = opt.schedule.find((s) => s.id === targetId);
  const guestClash = (t: ScheduleItem | undefined, sched: ScheduleItem[]) =>
    !t || (t.kind !== "meal" && t.kind !== "break") ? 0 : sched.filter((s) => (s.kind === "activity" || s.kind === "ceremony") && s.space !== t.space).reduce((m, s) => m + clash(t, s), 0);
  const guestClashMin = Math.max(0, guestClash(t1, opt.schedule) - guestClash(t0, plan.schedule));
  return {
    guestClashMin,
    ...opt,
    healthBefore: healthScore(base.checks, base.objections),
    healthAfter: healthScore(next.checks, next.objections),
    newIssues,
    verdict,
    itemsMoved: changed.length,
    endDelayMin,
    roles,
    recommended: false,
  };
}

export function recoveryOptions(plan: Plan, incident: Incident, playbook: Playbook, statuses: Record<string, ItemStatus> = {}): RecoveryResult {
  const impact = analyseImpact(plan, incident, playbook);
  const t = impact.target;
  const d = incident.kind === "delay" ? Math.max(0, Math.round(incident.minutes ?? 0)) : 0;
  const close = toMin(plan.input.endTime);
  const drafts: Parameters<typeof validate>[2][] = [];
  const dur = toMin(t.end) - toMin(t.start);

  if (incident.kind === "delay") {
    // A: shift the item and let the scheduler cascade the rest
    const shifted = { ...t, start: fromMin(toMin(t.start) + d), end: fromMin(toMin(t.end) + d) };
    const sA = replace(plan, pinned(plan.schedule, incident.now, statuses, shifted), playbook);
    drafts.push({
      id: "shift",
      title: `Shift "${t.title}" by ${d} min`,
      summary: `Start at ${shifted.start}; later items in ${t.space} move only as far as needed. No extra cost.`,
      schedule: sA,
      budget: plan.budget,
      extraCost: 0,
      hardViolations: lastEnd(sA, t.day) > close + 60 ? [`The day would end ${lastEnd(sA, t.day) - close} min after the planned close (${plan.input.endTime})`] : [],
    });

    // B: compress: start late but end close to the original time (at least half the slot kept)
    const keep = Math.max(Math.ceil(dur / 2), dur - d);
    if (keep < dur) {
      const comp = { ...t, start: fromMin(toMin(t.start) + d), end: fromMin(toMin(t.start) + d + keep) };
      const sB = replace(plan, pinned(plan.schedule, incident.now, statuses, comp), playbook);
      drafts.push({
        id: "compress",
        title: t.kind === "meal" ? `Serve "${t.title}" in batches over ${keep} min` : `Shorten "${t.title}" to ${keep} min`,
        summary:
          t.kind === "meal"
            ? `Open the counters at ${comp.start} and serve in batches until ${comp.end}, so the afternoon keeps its times. Needs extra serving staff from the volunteers.`
            : `Start at ${comp.start} and finish at ${comp.end} (${dur - keep} min shorter), so later items barely move.`,
        schedule: sB,
        budget: plan.budget,
        extraCost: 0,
        hardViolations: [],
      });
    }
  } else {
    // A: close the gap: drop the item, pull same-space followers earlier (not past "now" or started items)
    const n = toMin(incident.now);
    const rest = plan.schedule.filter((s) => s.id !== t.id);
    const gap = dur + playbook.bufferMinutes;
    const sA = rest.map((s) => {
      const st = statuses[s.id];
      const movable = s.space === t.space && s.day === t.day && toMin(s.start) >= toMin(t.end) && !s.fixed && st !== "done" && st !== "in_progress";
      if (!movable) return s;
      const ns = Math.max(n, toMin(s.start) - gap, toMin(t.start));
      const shift = toMin(s.start) - ns;
      return { ...s, start: fromMin(ns), end: fromMin(toMin(s.end) - shift) };
    });
    drafts.push({
      id: "close_gap",
      title: `Cancel "${t.title}" and close the gap`,
      summary: `Later items in ${t.space} move up to ${gap} min earlier; the day can end earlier. No extra cost.`,
      schedule: replace(plan, pinned(sA, incident.now, statuses), playbook),
      budget: plan.budget,
      extraCost: 0,
      hardViolations: [],
    });
    // B: keep the slot as free time
    const free: ScheduleItem = { ...t, title: `Free time (was: ${t.title})`, kind: "break", rationale: `${t.title} was cancelled on the day; the slot is kept as free time.` };
    drafts.push({
      id: "free_time",
      title: `Keep the slot as free time`,
      summary: `"${t.title}" becomes a break from ${t.start} to ${t.end}; nothing else moves.`,
      schedule: plan.schedule.map((s) => (s.id === t.id ? free : s)),
      budget: plan.budget,
      extraCost: 0,
      hardViolations: [],
    });
  }

  // C: backup vendor at the playbook minimum, keeping the original times (paid from contingency)
  const bk = backupCost(plan, t, playbook);
  if (bk) {
    const contingency = plan.budget.contingency - bk.cost;
    // the backup is paid from contingency into the vendor's own line, so lines + contingency still equal the total
    const lines = plan.budget.lines.map((l) =>
      l.category === bk.category ? { ...l, amount: l.amount + bk.cost, rationale: `${l.rationale} Event day: +${inr(bk.cost)} backup for "${t.title}" (${bk.note}).` } : l,
    );
    drafts.push({
      id: "backup",
      title: `Bring in a backup for "${t.title}"`,
      summary: `Keep ${t.start}–${t.end} with a replacement ${bk.category.toLowerCase()} vendor, paid from contingency.`,
      schedule: plan.schedule,
      budget: { ...plan.budget, contingency, lines },
      extraCost: bk.cost,
      costNote: bk.note,
      hardViolations: contingency < 0 ? [`Backup costs ${inr(bk.cost)} but the contingency is only ${inr(plan.budget.contingency)}`] : [],
    });
  }

  const options = drafts.map((o) => validate(plan, playbook, o, t.id));
  const rank = (o: RecoveryOption) =>
    (o.verdict === "rejected" ? 1e9 : 0) + (o.verdict === "caveats" ? 1e6 : 0) + o.extraCost / 100 + o.endDelayMin * 50 + o.guestClashMin * 20 + o.itemsMoved * 10 + o.newIssues.length * 100;
  const best = [...options].sort((a, b) => rank(a) - rank(b))[0];
  if (best && best.verdict !== "rejected") best.recommended = true;
  return { impact, options };
}

// ───────────── apply ─────────────

export type Notice = { role: string; lines: string[] };

/** Apply an approved option: a new plan version, the diff, and one message per affected owner role. */
export function applyRecovery(plan: Plan, option: RecoveryOption, incident: Incident): { plan: Plan; diff: ReturnType<typeof diffPlans>; notices: Notice[] } {
  const next: Plan = { ...plan, version: plan.version + 1, schedule: option.schedule, budget: option.budget, createdAt: new Date().toISOString() };
  const diff = diffPlans(plan, next, []);
  const before = new Map(plan.schedule.map((s) => [s.id, s]));
  const byRole = new Map<string, string[]>();
  const add = (role: string, line: string) => byRole.set(role, [...(byRole.get(role) ?? []), line]);
  for (const s of option.schedule) {
    const b = before.get(s.id);
    if (!b) add(s.ownerRole, `New: ${s.title} ${s.start}–${s.end} (${s.space})`);
    else if (b.start !== s.start || b.end !== s.end || b.title !== s.title)
      add(s.ownerRole, `${b.title}: now ${s.start}–${s.end} (was ${b.start}–${b.end})${b.title !== s.title ? ` → ${s.title}` : ""}`);
  }
  const ids = new Set(option.schedule.map((s) => s.id));
  for (const b of plan.schedule) if (!ids.has(b.id)) add(b.ownerRole, `Cancelled: ${b.title} (${b.start}–${b.end})`);
  if (option.extraCost > 0) {
    const t = plan.schedule.find((s) => s.id === incident.itemId);
    if (t) add(t.ownerRole, `Backup approved: ${inr(option.extraCost)} from contingency`);
  }
  return { plan: next, diff, notices: [...byRole].map(([role, lines]) => ({ role, lines })) };
}

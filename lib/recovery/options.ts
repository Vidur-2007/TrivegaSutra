/**
 * Recovery options: built in code, re-timed by the engine's scheduler, and validated by the 24 rule
 * checks plus hard constraints. The best option that is not rejected is marked recommended.
 */
import type { Plan, Playbook, ScheduleItem } from "@/lib/contracts";
import { healthScore, placeSchedule, runChecks } from "@/lib/engine";
import { findCategory, fromMin, inr, toMin } from "@/lib/engine/util";
import { analyseImpact } from "./impact";
import { budgetLineFor, clash, delayOf, isMealOrBreak, isProgramme, lastEnd, rulesFor, shiftedBy } from "./shared";
import type { Incident, ItemStatus, OptionDraft, RecoveryOption, RecoveryResult, Verdict } from "./types";

/** A shifted day may run this long past the planned close before the option is rejected. */
const MAX_OVERRUN_MIN = 60;

/** Lower is better. Verdicts dominate; then cost (₹100 = 1 point) and disruption. */
const RANK = { rejected: 1e9, caveats: 1e6, rupeesPerPoint: 100, perEndDelayMin: 50, perGuestClashMin: 20, perItemMoved: 10, perNewIssue: 100 };

// ───────────── building blocks ─────────────

/** Items already started or finished cannot move; the incident item is pinned to its new time. */
function pinned(schedule: ScheduleItem[], now: string, statuses: Record<string, ItemStatus>, pin?: ScheduleItem): ScheduleItem[] {
  const nowMin = toMin(now);
  return schedule.map((s) => {
    if (pin && s.id === pin.id) return { ...pin, fixed: true };
    const st = statuses[s.id];
    const started = st === "done" || st === "in_progress" || toMin(s.start) < nowMin;
    return started ? { ...s, fixed: true } : s;
  });
}

/** Re-time with the scheduler, then drop the temporary `fixed` flags the plan did not already have. */
function retime(plan: Plan, schedule: ScheduleItem[], playbook: Playbook): ScheduleItem[] {
  const placed = placeSchedule(plan.input, schedule, rulesFor(playbook));
  const original = new Map(plan.schedule.map((s) => [s.id, s]));
  return placed.map((s) => {
    if (original.get(s.id)?.fixed) return s;
    const { fixed: _fixed, ...rest } = s;
    return rest;
  });
}

/** A replacement vendor at the playbook minimum per guest, for the share of the day the item covers. */
function backupCost(plan: Plan, item: ScheduleItem, playbook: Playbook): { cost: number; note: string; category: string } | null {
  const line = budgetLineFor(plan, item, playbook);
  if (!line) return null;
  const perGuest = findCategory(playbook, line.category)?.perGuestMin ?? 0;
  if (perGuest <= 0) return null;
  const dayLength = Math.max(60, toMin(plan.input.endTime) - toMin(plan.input.startTime));
  const share = isMealOrBreak(item) ? 1 : Math.min(1, (toMin(item.end) - toMin(item.start)) / dayLength);
  const guests = plan.input.guests;
  return {
    cost: Math.ceil((perGuest * guests * share) / 100) * 100,
    category: line.category,
    note: `${line.category} at the playbook minimum ${inr(perGuest)} per guest × ${guests} guests${share < 1 ? ` × ${Math.round(share * 100)} % of the day` : ""} (planning estimate)`,
  };
}

// ───────────── option builders ─────────────

/** Delay, A: shift the item and let the scheduler cascade the rest. */
function shiftOption(plan: Plan, t: ScheduleItem, delay: number, incident: Incident, statuses: Record<string, ItemStatus>, playbook: Playbook): OptionDraft {
  const shifted = shiftedBy(t, delay);
  const schedule = retime(plan, pinned(plan.schedule, incident.now, statuses, shifted), playbook);
  const close = toMin(plan.input.endTime);
  const end = lastEnd(schedule, t.day);
  return {
    id: "shift",
    title: `Shift "${t.title}" by ${delay} min`,
    summary: `Start at ${shifted.start}; later items in ${t.space} move only as far as needed. No extra cost.`,
    schedule,
    budget: plan.budget,
    extraCost: 0,
    hardViolations: end > close + MAX_OVERRUN_MIN ? [`The day would end ${end - close} min after the planned close (${plan.input.endTime})`] : [],
  };
}

/** Delay, B: start late but end close to the original time, keeping at least half the slot. */
function compressOption(plan: Plan, t: ScheduleItem, delay: number, incident: Incident, statuses: Record<string, ItemStatus>, playbook: Playbook): OptionDraft | null {
  const length = toMin(t.end) - toMin(t.start);
  const keep = Math.max(Math.ceil(length / 2), length - delay);
  if (keep >= length) return null;
  const start = toMin(t.start) + delay;
  const compressed = { ...t, start: fromMin(start), end: fromMin(start + keep) };
  const meal = t.kind === "meal";
  return {
    id: "compress",
    title: meal ? `Serve "${t.title}" in batches over ${keep} min` : `Shorten "${t.title}" to ${keep} min`,
    summary: meal
      ? `Open the counters at ${compressed.start} and serve in batches until ${compressed.end}, so the afternoon keeps its times. Needs extra serving staff from the volunteers.`
      : `Start at ${compressed.start} and finish at ${compressed.end} (${length - keep} min shorter), so later items barely move.`,
    schedule: retime(plan, pinned(plan.schedule, incident.now, statuses, compressed), playbook),
    budget: plan.budget,
    extraCost: 0,
    hardViolations: [],
  };
}

/** Cancel, A: drop the item and pull same-space followers earlier (not before "now" or started items). */
function closeGapOption(plan: Plan, t: ScheduleItem, incident: Incident, statuses: Record<string, ItemStatus>, playbook: Playbook): OptionDraft {
  const nowMin = toMin(incident.now);
  const gap = toMin(t.end) - toMin(t.start) + playbook.bufferMinutes;
  const rest = plan.schedule
    .filter((s) => s.id !== t.id)
    .map((s) => {
      const st = statuses[s.id];
      const movable = s.space === t.space && s.day === t.day && toMin(s.start) >= toMin(t.end) && !s.fixed && st !== "done" && st !== "in_progress";
      if (!movable) return s;
      const newStart = Math.max(nowMin, toMin(s.start) - gap, toMin(t.start));
      const shift = toMin(s.start) - newStart;
      return { ...s, start: fromMin(newStart), end: fromMin(toMin(s.end) - shift) };
    });
  return {
    id: "close_gap",
    title: `Cancel "${t.title}" and close the gap`,
    summary: `Later items in ${t.space} move up to ${gap} min earlier; the day can end earlier. No extra cost.`,
    schedule: retime(plan, pinned(rest, incident.now, statuses), playbook),
    budget: plan.budget,
    extraCost: 0,
    hardViolations: [],
  };
}

/** Cancel, B: keep the slot as free time; nothing else moves. */
function freeTimeOption(plan: Plan, t: ScheduleItem): OptionDraft {
  const free: ScheduleItem = { ...t, title: `Free time (was: ${t.title})`, kind: "break", rationale: `${t.title} was cancelled on the day; the slot is kept as free time.` };
  return {
    id: "free_time",
    title: `Keep the slot as free time`,
    summary: `"${t.title}" becomes a break from ${t.start} to ${t.end}; nothing else moves.`,
    schedule: plan.schedule.map((s) => (s.id === t.id ? free : s)),
    budget: plan.budget,
    extraCost: 0,
    hardViolations: [],
  };
}

/**
 * Either kind, C: a backup vendor at the playbook minimum, keeping the original times.
 * It is paid from contingency into the vendor's own line, so lines + contingency still equal the total.
 */
function backupOption(plan: Plan, t: ScheduleItem, playbook: Playbook): OptionDraft | null {
  const backup = backupCost(plan, t, playbook);
  if (!backup) return null;
  const contingency = plan.budget.contingency - backup.cost;
  const lines = plan.budget.lines.map((l) =>
    l.category === backup.category
      ? { ...l, amount: l.amount + backup.cost, rationale: `${l.rationale} Event day: +${inr(backup.cost)} backup for "${t.title}" (${backup.note}).` }
      : l,
  );
  return {
    id: "backup",
    title: `Bring in a backup for "${t.title}"`,
    summary: `Keep ${t.start}–${t.end} with a replacement ${backup.category.toLowerCase()} vendor, paid from contingency.`,
    schedule: plan.schedule,
    budget: { ...plan.budget, contingency, lines },
    extraCost: backup.cost,
    costNote: backup.note,
    hardViolations: contingency < 0 ? [`Backup costs ${inr(backup.cost)} but the contingency is only ${inr(plan.budget.contingency)}`] : [],
  };
}

// ───────────── validation and ranking ─────────────

/** Minutes a meal or break overlaps programme items in other spaces (guests must choose). */
function guestClash(item: ScheduleItem | undefined, schedule: ScheduleItem[]): number {
  if (!item || !isMealOrBreak(item)) return 0;
  return schedule.filter((s) => isProgramme(s) && s.space !== item.space).reduce((m, s) => m + clash(item, s), 0);
}

/** Scores a draft with the rule checks: new issues, health before and after, and a verdict. */
function validate(plan: Plan, playbook: Playbook, draft: OptionDraft, targetId: string): RecoveryOption {
  const base = runChecks({ ...plan, playbook }, plan.input);
  const next = runChecks({ ...plan, schedule: draft.schedule, budget: draft.budget, playbook }, plan.input);
  const failedBefore = new Set(base.checks.filter((c) => !c.passed).map((c) => c.id));
  const newIssues = next.objections
    .filter((o) => !failedBefore.has(o.checkId))
    .map((o) => ({ checkId: o.checkId, severity: o.severity, evidence: o.evidence }));

  const before = new Map(plan.schedule.map((s) => [s.id, s]));
  const changed = draft.schedule.filter((s) => {
    const b = before.get(s.id);
    return s.id !== targetId && (!b || b.start !== s.start || b.end !== s.end);
  });
  const days = [...new Set(plan.schedule.map((s) => s.day))];
  const endDelayMin = Math.max(0, ...days.map((d) => lastEnd(draft.schedule, d) - lastEnd(plan.schedule, d)));

  const verdict: Verdict =
    draft.hardViolations.length > 0 || newIssues.some((i) => i.severity === "blocker") ? "rejected"
    : newIssues.some((i) => i.severity === "major") ? "caveats"
    : "approved";
  const roles = [...new Set([...changed.map((s) => s.ownerRole), ...draft.schedule.filter((s) => s.id === targetId).map((s) => s.ownerRole)])];
  const targetBefore = plan.schedule.find((s) => s.id === targetId);
  const targetAfter = draft.schedule.find((s) => s.id === targetId);

  return {
    guestClashMin: Math.max(0, guestClash(targetAfter, draft.schedule) - guestClash(targetBefore, plan.schedule)),
    ...draft,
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

function rank(o: RecoveryOption): number {
  return (
    (o.verdict === "rejected" ? RANK.rejected : 0) +
    (o.verdict === "caveats" ? RANK.caveats : 0) +
    o.extraCost / RANK.rupeesPerPoint +
    o.endDelayMin * RANK.perEndDelayMin +
    o.guestClashMin * RANK.perGuestClashMin +
    o.itemsMoved * RANK.perItemMoved +
    o.newIssues.length * RANK.perNewIssue
  );
}

// ───────────── entry point ─────────────

export function recoveryOptions(plan: Plan, incident: Incident, playbook: Playbook, statuses: Record<string, ItemStatus> = {}): RecoveryResult {
  const impact = analyseImpact(plan, incident, playbook);
  const t = impact.target;
  const drafts: (OptionDraft | null)[] =
    incident.kind === "delay"
      ? [shiftOption(plan, t, delayOf(incident), incident, statuses, playbook), compressOption(plan, t, delayOf(incident), incident, statuses, playbook)]
      : [closeGapOption(plan, t, incident, statuses, playbook), freeTimeOption(plan, t)];
  drafts.push(backupOption(plan, t, playbook));

  const options = drafts.filter((d): d is OptionDraft => d !== null).map((d) => validate(plan, playbook, d, t.id));
  const best = [...options].sort((a, b) => rank(a) - rank(b))[0];
  if (best && best.verdict !== "rejected") best.recommended = true;
  return { impact, options };
}

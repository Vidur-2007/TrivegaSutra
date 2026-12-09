/** Applying an approved recovery: a new plan version, its diff, and a message per owner role. */
import type { Plan } from "@/lib/contracts";
import { diffPlans } from "@/lib/engine";
import { inr } from "@/lib/engine/util";
import type { Incident, Notice, RecoveryOption } from "./types";

export function applyRecovery(plan: Plan, option: RecoveryOption, incident: Incident): { plan: Plan; diff: ReturnType<typeof diffPlans>; notices: Notice[] } {
  const next: Plan = { ...plan, version: plan.version + 1, schedule: option.schedule, budget: option.budget, createdAt: new Date().toISOString() };
  const diff = diffPlans(plan, next, []);

  const byRole = new Map<string, string[]>();
  const tell = (role: string, line: string) => byRole.set(role, [...(byRole.get(role) ?? []), line]);

  const before = new Map(plan.schedule.map((s) => [s.id, s]));
  for (const s of option.schedule) {
    const b = before.get(s.id);
    if (!b) {
      tell(s.ownerRole, `New: ${s.title} ${s.start}–${s.end} (${s.space})`);
    } else if (b.start !== s.start || b.end !== s.end || b.title !== s.title) {
      const renamed = b.title !== s.title ? ` → ${s.title}` : "";
      tell(s.ownerRole, `${b.title}: now ${s.start}–${s.end} (was ${b.start}–${b.end})${renamed}`);
    }
  }

  const kept = new Set(option.schedule.map((s) => s.id));
  for (const b of plan.schedule) if (!kept.has(b.id)) tell(b.ownerRole, `Cancelled: ${b.title} (${b.start}–${b.end})`);

  if (option.extraCost > 0) {
    const target = plan.schedule.find((s) => s.id === incident.itemId);
    if (target) tell(target.ownerRole, `Backup approved: ${inr(option.extraCost)} from contingency`);
  }
  return { plan: next, diff, notices: [...byRole].map(([role, lines]) => ({ role, lines })) };
}

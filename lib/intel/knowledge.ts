/** What the plan knows: accessibility coverage, evidence behind quantities, and related entities. */
import type { Plan } from "@/lib/contracts";
import { inr, labelsMatch } from "@/lib/engine/util";

// ───────────── 15. accessibility intelligence ─────────────

/** Needs the form does not ask about; reported as unknown unless the plan mentions them. */
const UNASKED_NEEDS = ["Accessible emergency exits", "Dietary requirements", "Rest areas with seating"];

export function accessibilityIntel(plan: Plan) {
  const a = plan.input.accessibility;
  const text = [...plan.checklist.map((t) => t.title), ...plan.budget.lines.map((l) => l.category)].join(" ");
  const need = (label: string, stated: boolean, re: RegExp) => ({ need: label, stated, covered: re.test(text) });
  return {
    needs: [
      need("Wheelchair access (ramp, step-free route)", a.wheelchairUsers > 0, /ramp|wheelchair|step.free/i),
      need("Hearing support (interpreter, captions)", a.hearingSupport, /interpreter|sign language|caption/i),
      need("Visual support (large print, audio)", a.visualSupport, /large.print|braille|audio/i),
      need("Quiet room", a.quietRoom, /quiet|sensory/i),
      need("Accessible toilet", a.wheelchairUsers > 0, /accessible toilet|accessible washroom/i),
    ],
    unknown: UNASKED_NEEDS.filter((u) => !new RegExp(u.split(" ")[0], "i").test(text)),
  };
}

// ───────────── 17. evidence and confidence for quantities ─────────────

/** Food and water depend on turnout; the rest only on playbook ratios. */
const TURNOUT_DEPENDENT = 2;

export function quantityEvidence(plan: Plan) {
  const q = plan.quantities;
  const rows: [string, number][] = [
    ["Food portions", q.foodPortions],
    ["Water (L)", q.waterLitres],
    ["Chairs", q.chairs],
    ["Volunteers", q.volunteers],
    ["Accessible seats", q.accessibleSeats],
  ];
  return rows.map(([label, value], i) => {
    const turnout = i < TURNOUT_DEPENDENT;
    return {
      label,
      value,
      basis: q.notes[i] ?? "Playbook ratio × guests",
      assumption: turnout ? "Everyone invited attends; no RSVP data" : "Playbook ratios (planning estimates)",
      confidence: turnout ? "Medium" : "High",
      wrongIf: turnout ? "Turnout differs from the guest count, or the event runs longer" : "The venue layout differs from the playbook's typical one",
    };
  });
}

// ───────────── 19. memory graph ─────────────

/** Everything linked to a task or schedule item: owner, dependencies, budget, risks, same-space items. */
export function relatedEntities(plan: Plan, id: string): string[] {
  const out: string[] = [];
  const task = plan.checklist.find((x) => x.id === id);
  const item = plan.schedule.find((x) => x.id === id);

  if (task) {
    out.push(`Owner: ${task.ownerRole}`);
    for (const d of task.dependsOn) out.push(`Needs: ${plan.checklist.find((x) => x.id === d)?.title ?? d}`);
    for (const x of plan.checklist.filter((t) => t.dependsOn.includes(id))) out.push(`Needed by: ${x.title}`);
    for (const l of plan.budget.lines.filter((l) => labelsMatch(l.category, task.category))) out.push(`Budget: ${l.category} ${inr(l.amount)}`);
    for (const r of plan.risks.filter((r) => labelsMatch(r.category, task.category))) out.push(`Risk: ${r.title}`);
  }
  if (item) {
    out.push(`Owner: ${item.ownerRole}`, `Space: ${item.space}`);
    for (const x of plan.schedule.filter((s) => s.space === item.space && s.id !== id)) out.push(`Same space: ${x.title} ${x.start}–${x.end}`);
    for (const x of plan.checklist.filter((t) => t.ownerRole === item.ownerRole)) out.push(`Owner's task: ${x.title}`);
  }
  return out;
}

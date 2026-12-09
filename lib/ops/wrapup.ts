import type { Plan } from "@/lib/contracts";
import { assumptionAudit, dataQuality, feasibility } from "./plan-checks";
import { reminderQueue } from "./team";

// Keeping promises and passing the event on: sponsor deliverables, a decision log and the
// handover report a new organiser can pick up cold.

export interface SponsorDeal {
  sponsor: string;
  benefits: { id: string; text: string }[];
}

/** Reads lines like "Acme Bank: logo on main banner; 2 stage mentions; booth near gate". */
export function parseSponsors(text: string): SponsorDeal[] {
  return text
    .split(/\n+/)
    .map((l) => l.match(/^\s*([^:]{2,60}):\s*(.+)$/))
    .filter((m): m is RegExpMatchArray => !!m)
    .map((m, i) => ({
      sponsor: m[1].trim(),
      benefits: m[2].split(/[;,]/).map((b) => b.trim()).filter(Boolean).map((b, j) => ({ id: `${i}.${j}`, text: b })),
    }));
}

/** Sponsor Fulfilment Monitor: delivered share and what is still owed, per sponsor. */
export function sponsorStatus(deals: SponsorDeal[], delivered: Set<string>) {
  const rows = deals.map((d) => {
    const owed = d.benefits.filter((b) => !delivered.has(b.id));
    return { sponsor: d.sponsor, total: d.benefits.length, done: d.benefits.length - owed.length, owed };
  });
  const total = rows.reduce((s, r) => s + r.total, 0);
  const done = rows.reduce((s, r) => s + r.done, 0);
  return { rows, pct: total ? Math.round((done / total) * 100) : 100, owed: total - done };
}

export interface Decision {
  id: string;
  date: string;
  what: string;
  why: string;
  outcome: "pending" | "worked" | "did not work";
}

/** Event Decision History plus Recommendation Success Tracker: how the logged decisions turned out. */
export function decisionStats(log: Decision[]) {
  const judged = log.filter((d) => d.outcome !== "pending");
  const worked = judged.filter((d) => d.outcome === "worked").length;
  return { total: log.length, judged: judged.length, worked, hitRate: judged.length ? Math.round((worked / judged.length) * 100) : null };
}

/**
 * Organiser Handover Assistant: one Markdown document with the event's state, what is open,
 * who owns what, vendors, risks, assumptions to check and the decisions taken so far.
 */
export function handoverReport(plan: Plan, today: string, done: Set<string>, log: Decision[] = []): string {
  const i = plan.input;
  const open = reminderQueue(plan, today, done);
  const issues = feasibility(plan).filter((f) => f.level !== "low");
  const dq = dataQuality(plan);
  const owners = [...new Set(plan.checklist.map((t) => t.ownerRole))].sort();
  const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;
  return [
    `# Handover: ${i.title ?? i.eventType}`,
    `${i.date}, ${i.startTime}–${i.endTime}${i.city ? `, ${i.city}` : ""} · ${i.guests} guests · budget ${rupees(i.budget)}`,
    `Plan health ${plan.healthScore}/100 (${plan.status.replace(/_/g, " ")}) · data quality ${dq.score}/100 · written ${today}`,
    `\n## Open tasks, most urgent first`,
    ...(open.length ? open.slice(0, 10).map((r) => `- [ ] ${r.task.title}: ${r.task.ownerRole} (${r.why})`) : ["- Nothing open."]),
    `\n## Who owns what`,
    ...owners.map((o) => `- ${o}: ${plan.checklist.filter((t) => t.ownerRole === o && !done.has(t.id)).length} open task(s), ${plan.schedule.filter((s) => s.ownerRole === o).length} item(s) on the day`),
    `\n## Vendors and money`,
    ...plan.budget.lines.map((l) => `- ${l.category}: ${rupees(l.amount)}`),
    `- Contingency: ${rupees(plan.budget.contingency)}`,
    `\n## Unresolved risks`,
    ...plan.risks.map((r) => `- ${r.title} (severity ${r.severity}/5, likelihood ${r.likelihood}/5): ${r.mitigation}`),
    ...(issues.length ? [`\n## Plan problems to fix`, ...issues.map((f) => `- ${f.message} ${f.fix}`)] : []),
    `\n## Assumptions still to confirm`,
    ...assumptionAudit(plan).map((a) => `- ${a.text}`),
    ...(log.length ? [`\n## Decisions taken`, ...log.map((d) => `- ${d.date}: ${d.what}${d.why ? `, because ${d.why}` : ""} (${d.outcome})`)] : []),
  ].join("\n");
}

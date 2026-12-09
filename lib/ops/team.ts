import type { Plan, ScheduleItem, Task } from "@/lib/contracts";
import { daysBetween, toHm, toMin } from "./time";

// Team coordination for the Operations Desk: which reminders matter, who is blocking whom, what
// each department needs to know, and who must hear about a schedule change.

/** Every task that cannot start until `id` is done, directly or through other tasks. */
export function dependents(plan: Plan, id: string): Task[] {
  const out = new Map<string, Task>();
  const walk = (cur: string) => {
    for (const t of plan.checklist) {
      if (t.dependsOn.includes(cur) && !out.has(t.id)) {
        out.set(t.id, t);
        walk(t.id);
      }
    }
  };
  walk(id);
  return [...out.values()];
}

export interface Reminder {
  task: Task;
  daysLeft: number | null;
  blocks: number;
  critical: boolean;
  score: number;
  tier: "critical" | "blocking" | "soon" | "later";
  why: string;
}

/**
 * Smart Reminder Prioritisation and Approval Bottleneck Detector in one ranked list. A task
 * scores for being overdue or close (up to 40), for how many tasks wait on it (8 each, up to 32),
 * for sitting on the critical path (15) and for its priority (high 10, medium 5).
 */
export function reminderQueue(plan: Plan, today: string, done: Set<string>): Reminder[] {
  const crit = new Set(plan.criticalPath ?? []);
  const rows = plan.checklist
    .filter((t) => t.status !== "done" && !done.has(t.id))
    .map((task): Reminder => {
      const daysLeft = task.dueDate ? daysBetween(today, task.dueDate) : null;
      const blocks = dependents(plan, task.id).filter((d) => !done.has(d.id)).length;
      const critical = crit.has(task.id);
      const urgency = daysLeft === null ? 0 : daysLeft < 0 ? 40 : Math.max(0, 30 - daysLeft * 3);
      const score = urgency + Math.min(32, blocks * 8) + (critical ? 15 : 0) + (task.priority === "high" ? 10 : task.priority === "medium" ? 5 : 0);
      const tier = (daysLeft !== null && daysLeft < 0) || (critical && daysLeft !== null && daysLeft <= 3) ? "critical" : blocks >= 2 ? "blocking" : daysLeft !== null && daysLeft <= 7 ? "soon" : "later";
      const why = [
        daysLeft === null ? "no due date" : daysLeft < 0 ? `${-daysLeft} day(s) overdue` : daysLeft === 0 ? "due today" : `due in ${daysLeft} day(s)`,
        blocks ? `${blocks} task(s) wait on it` : "",
        critical ? "on the critical path" : "",
      ].filter(Boolean).join(" · ");
      return { task, daysLeft, blocks, critical, score, tier, why };
    });
  return rows.sort((a, b) => b.score - a.score);
}

export interface DeptBrief {
  role: string;
  items: ScheduleItem[];
  tasks: Task[];
  budget: { category: string; amount: number }[];
  risks: string[];
  text: string;
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, " ");

/** AI Department Briefing Generator, done in code: one briefing per owner role, ready to send. */
export function departmentBriefs(plan: Plan): DeptBrief[] {
  const roles = [...new Set([...plan.schedule.map((s) => s.ownerRole), ...plan.checklist.map((t) => t.ownerRole)])].filter(Boolean).sort();
  return roles.map((role) => {
    const items = plan.schedule.filter((s) => s.ownerRole === role).sort((a, b) => a.day - b.day || toMin(a.start) - toMin(b.start));
    const tasks = plan.checklist.filter((t) => t.ownerRole === role).sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""));
    const cats = new Set(tasks.map((t) => norm(t.category)));
    const budget = plan.budget.lines.filter((l) => cats.has(norm(l.category))).map((l) => ({ category: l.category, amount: l.amount }));
    const words = [...cats, ...items.map((s) => norm(s.title)), ...tasks.map((t) => norm(t.title))].join(" ");
    const risks = plan.risks.filter((r) => cats.has(norm(r.category)) || norm(r.title).split(" ").some((w) => w.length > 4 && words.includes(w))).map((r) => `${r.title}: ${r.mitigation}`);
    const title = plan.input.title ?? "the event";
    const text = [
      `Briefing for ${role}: ${title}, ${plan.input.date}`,
      items.length ? `\nOn the day:\n${items.map((s) => `- ${s.start}–${s.end} ${s.title} (${s.space})`).join("\n")}` : "",
      tasks.length ? `\nBefore the day:\n${tasks.map((t) => `- ${t.title}${t.dueDate ? ` (by ${t.dueDate})` : ""}`).join("\n")}` : "",
      budget.length ? `\nBudget you manage:\n${budget.map((b) => `- ${b.category}: ₹${b.amount.toLocaleString("en-IN")}`).join("\n")}` : "",
      risks.length ? `\nWatch for:\n${risks.map((r) => `- ${r}`).join("\n")}` : "",
    ].filter(Boolean).join("\n");
    return { role, items, tasks, budget, risks, text };
  });
}

export interface ChangeImpact {
  item: ScheduleItem;
  newStart: string;
  newEnd: string;
  clashes: { title: string; reason: string }[];
  notify: { who: string; why: string }[];
  guestsNotice: boolean;
}

/**
 * Change Impact Notification: move one schedule item and see the new clashes and exactly who has
 * to be told, instead of messaging everyone.
 */
export function changeImpact(plan: Plan, id: string, newStart: string): ChangeImpact | null {
  const item = plan.schedule.find((s) => s.id === id);
  if (!item) return null;
  const len = toMin(item.end) - toMin(item.start);
  const s0 = toMin(newStart), e0 = s0 + len;
  const others = plan.schedule.filter((s) => s.id !== id && s.day === item.day);
  const hit = (s: ScheduleItem) => s0 < toMin(s.end) && toMin(s.start) < e0;

  const clashes: ChangeImpact["clashes"] = [];
  for (const s of others.filter(hit)) {
    if (s.space === item.space) clashes.push({ title: s.title, reason: `same space (${s.space})` });
    else if (s.ownerRole === item.ownerRole) clashes.push({ title: s.title, reason: `same owner (${s.ownerRole})` });
  }

  const notify = new Map<string, string>();
  notify.set(item.ownerRole, "runs this item");
  const sameSpace = others.filter((s) => s.space === item.space).sort((a, b) => toMin(a.start) - toMin(b.start));
  const neighbours = [...sameSpace.filter((s) => toMin(s.end) <= Math.max(s0, toMin(item.start))).slice(-1), ...sameSpace.filter((s) => toMin(s.start) >= Math.min(e0, toMin(item.end))).slice(0, 1), ...sameSpace.filter(hit)];
  for (const s of neighbours) if (!notify.has(s.ownerRole)) notify.set(s.ownerRole, `"${s.title}" is next to it in ${s.space}`);
  if (item.kind === "meal" || item.kind === "break") for (const s of others.filter((x) => x.kind === "meal" || x.kind === "break")) if (!notify.has(s.ownerRole)) notify.set(s.ownerRole, "food service timing");
  const setupTask = plan.checklist.find((t) => t.eventDay);
  if (setupTask && (item.kind === "setup" || s0 < toMin(item.start)) && !notify.has(setupTask.ownerRole)) notify.set(setupTask.ownerRole, "event-day setup crew");

  return {
    item,
    newStart: toHm(s0),
    newEnd: toHm(e0),
    clashes,
    notify: [...notify].map(([who, why]) => ({ who, why })),
    guestsNotice: item.kind !== "setup" && item.kind !== "teardown",
  };
}

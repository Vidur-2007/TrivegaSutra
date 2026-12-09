/**
 * Plan version diff (spec 02 §2.7). Compares by item id: added, removed and changed fields
 * (times, amounts, owners, due dates), plus quantities and the input fields a what-if changes.
 * A change is linked to an objection when the objection's affectedIds include the item and it is
 * about the same step (the agents' fix.applied events use the same ids); fixed objections win.
 */
import type { Change, DiffPlans, Objection, StepKind } from "@/lib/contracts";
import { inr } from "./util";

type Section = "schedule" | "budget" | "checklist" | "risks" | "quantities" | "input";

const SCHEDULE_FIELDS = ["day", "start", "end", "space", "ownerRole", "title", "kind"] as const;
const TASK_FIELDS = ["dueDate", "ownerRole", "priority", "durationDays", "title", "status"] as const;
const RISK_FIELDS = ["severity", "likelihood", "mitigation", "title"] as const;
const QTY_FIELDS = ["foodPortions", "waterLitres", "chairs", "tables", "volunteers", "firstAidKits", "dustbins", "accessibleSeats"] as const;
const INPUT_FIELDS = ["guests", "budget", "date", "startTime", "endTime", "days", "venueType", "city"] as const;

const QTY_LABEL: Record<(typeof QTY_FIELDS)[number], string> = {
  foodPortions: "Food portions",
  waterLitres: "Water (L)",
  chairs: "Chairs",
  tables: "Tables",
  volunteers: "Volunteers",
  firstAidKits: "First-aid kits",
  dustbins: "Dustbins",
  accessibleSeats: "Accessible seats",
};

const STEP_OF: Record<Section, StepKind | undefined> = {
  schedule: "schedule",
  budget: "budget",
  checklist: "checklist",
  risks: "risks",
  quantities: "budget",
  input: undefined,
};

export const diffPlans: DiffPlans = (a, b, objections) => {
  const changes: Change[] = [];
  const link = linker(objections);
  const push = (section: Section, id: string | null, path: string, before: unknown, after: unknown, reason: string) => {
    const objectionId = id ? link(section, id) : undefined;
    changes.push({ path, before, after, reason, ...(objectionId ? { objectionId } : {}) });
  };

  // input (what-if)
  for (const f of INPUT_FIELDS) {
    const x = a.input[f];
    const y = b.input[f];
    if (x !== y) push("input", null, `input.${f}`, x ?? null, y ?? null, `${label(f)}: ${show(f, x)} → ${show(f, y)}`);
  }

  // schedule
  byId(a.schedule, b.schedule, {
    added: (it) => push("schedule", it.id, `schedule.${it.id}`, null, it, `Added '${it.title}' ${it.start}–${it.end} (${it.space})`),
    removed: (it) => push("schedule", it.id, `schedule.${it.id}`, it, null, `Removed '${it.title}'`),
    both: (x, y) => {
      for (const f of SCHEDULE_FIELDS) {
        if (x[f] !== y[f]) push("schedule", y.id, `schedule.${y.id}.${f}`, x[f], y[f], `'${y.title}' ${f === "ownerRole" ? "owner" : f}: ${x[f]} → ${y[f]}`);
      }
    },
  });

  // budget
  byId(a.budget.lines, b.budget.lines, {
    added: (l) => push("budget", l.id, `budget.lines.${l.id}`, null, l, `Added ${l.category} ${inr(l.amount)}`),
    removed: (l) => push("budget", l.id, `budget.lines.${l.id}`, l, null, `Removed ${l.category} (${inr(l.amount)})`),
    both: (x, y) => {
      if (x.amount !== y.amount) {
        push("budget", y.id, `budget.lines.${y.id}.amount`, x.amount, y.amount, `${y.category} ${inr(x.amount)} → ${inr(y.amount)} (${signed(y.amount - x.amount)})`);
      }
      if (x.category !== y.category) push("budget", y.id, `budget.lines.${y.id}.category`, x.category, y.category, `Category: ${x.category} → ${y.category}`);
    },
  });
  if (a.budget.contingency !== b.budget.contingency) {
    push("budget", "contingency", "budget.contingency", a.budget.contingency, b.budget.contingency, `Contingency ${inr(a.budget.contingency)} → ${inr(b.budget.contingency)} (${signed(b.budget.contingency - a.budget.contingency)})`);
  }
  if (a.budget.total !== b.budget.total) {
    push("budget", "total", "budget.total", a.budget.total, b.budget.total, `Total ${inr(a.budget.total)} → ${inr(b.budget.total)}`);
  }

  // checklist
  byId(a.checklist, b.checklist, {
    added: (t) => push("checklist", t.id, `checklist.${t.id}`, null, t, `Added task '${t.title}'${t.dueDate ? ` due ${t.dueDate}` : ""}`),
    removed: (t) => push("checklist", t.id, `checklist.${t.id}`, t, null, `Removed task '${t.title}'`),
    both: (x, y) => {
      for (const f of TASK_FIELDS) {
        if (x[f] !== y[f]) push("checklist", y.id, `checklist.${y.id}.${f}`, x[f] ?? null, y[f] ?? null, `'${y.title}' ${f === "dueDate" ? "due" : f === "ownerRole" ? "owner" : f}: ${x[f] ?? "—"} → ${y[f] ?? "—"}`);
      }
    },
  });

  // risks
  byId(a.risks, b.risks, {
    added: (r) => push("risks", r.id, `risks.${r.id}`, null, r, `New risk: ${r.title}`),
    removed: (r) => push("risks", r.id, `risks.${r.id}`, r, null, `Risk removed: ${r.title}`),
    both: (x, y) => {
      for (const f of RISK_FIELDS) if (x[f] !== y[f]) push("risks", y.id, `risks.${y.id}.${f}`, x[f], y[f], `Risk '${y.title}' ${f}: ${x[f]} → ${y[f]}`);
    },
  });

  // quantities
  for (const f of QTY_FIELDS) {
    const x = a.quantities[f];
    const y = b.quantities[f];
    if (x !== y) push("quantities", f, `quantities.${f}`, x, y, `${QTY_LABEL[f]} ${x} → ${y}`);
  }

  return { fromVersion: a.version, toVersion: b.version, changes };
};

function byId<T extends { id: string }>(
  before: T[],
  after: T[],
  on: { added: (x: T) => void; removed: (x: T) => void; both: (x: T, y: T) => void },
) {
  const prev = new Map(before.map((x) => [x.id, x]));
  const next = new Map(after.map((x) => [x.id, x]));
  for (const x of before) {
    const y = next.get(x.id);
    if (y) on.both(x, y);
    else on.removed(x);
  }
  for (const y of after) if (!prev.has(y.id)) on.added(y);
}

/** objection id for (section, item id): same step and the item is affected; fixed first, then earliest round. */
function linker(objections: Objection[]) {
  const ranked = [...objections].sort((x, y) => Number(y.status === "fixed") - Number(x.status === "fixed") || x.round - y.round);
  return (section: Section, id: string): string | undefined => {
    const step = STEP_OF[section];
    if (!step) return undefined;
    const hit = ranked.find((o) => o.step === step && o.affectedIds.includes(id));
    if (hit) return hit.id;
    // budget-wide objections (sum, over, contingency) cover contingency/total changes
    if (section === "budget" && (id === "contingency" || id === "total")) {
      return ranked.find((o) => o.step === "budget" && ["budget.sum", "budget.over", "budget.contingency"].includes(o.checkId))?.id;
    }
    return undefined;
  };
}

function signed(n: number) {
  return `${n >= 0 ? "+" : "−"}${inr(Math.abs(n))}`;
}

function label(f: string) {
  return f === "startTime" ? "Start time" : f === "endTime" ? "End time" : f === "venueType" ? "Venue" : f[0].toUpperCase() + f.slice(1);
}

function show(f: string, v: unknown) {
  if (v === undefined || v === null) return "—";
  return f === "budget" && typeof v === "number" ? inr(v) : String(v);
}


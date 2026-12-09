/**
 * Remaining STUBS (session B replaces them module by module; see STATUS.md).
 * Correct signatures, naive logic, never throws. Pure: no network, no LLM.
 */
import type {
  DiffPlans,
  ToCsv,
  ToIcs,
} from "@/lib/contracts";

const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const hoursBetween = (start: string, end: string) => Math.max(0, (toMin(end) - toMin(start)) / 60);

export const diffPlans: DiffPlans = (a, b) => ({ fromVersion: a.version, toVersion: b.version, changes: [] });

const csvCell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

export const toCsv: ToCsv = (plan) => {
  const rows = [
    ["Task", "Owner", "Priority", "Due date", "Status", "Category"],
    ...plan.checklist.map((t) => [t.title, t.ownerRole, t.priority, t.dueDate ?? "", t.status, t.category]),
  ];
  return "﻿" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
};

export const toIcs: ToIcs = (plan) => {
  const d = (s: string) => s.replace(/-/g, "");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//TRIVEGA SUTRA//stub//EN"];
  for (const t of plan.checklist) {
    if (!t.dueDate) continue;
    lines.push("BEGIN:VEVENT", `UID:${t.id}@trivega-sutra`, `DTSTART;VALUE=DATE:${d(t.dueDate)}`, `SUMMARY:${t.title}`, "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n") + "\r\n";
};

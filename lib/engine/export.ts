/**
 * Exports (spec 02 §2.8). STILL THE STEP-0 VERSION: English headers, no line folding.
 * Localized headers, ICS folding and the event VEVENT come in phase 2.
 */
import type { ToCsv, ToIcs } from "@/lib/contracts";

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

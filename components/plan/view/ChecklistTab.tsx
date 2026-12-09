"use client";

import { useMemo } from "react";
import { ArrowDown, ArrowUp, Minus } from "lucide-react";
import type { Plan, Task } from "@/lib/contracts";
import { Checkbox } from "@/components/ui/checkbox";
import { useLang, useT } from "@/lib/i18n";
import type { DictKey } from "@/lib/i18n/en";
import { daysBetween, formatDate } from "@/lib/client/format";
import { planText } from "@/lib/client/planText";
import { useChecklistTicks } from "@/lib/client/checklistStorage";

type Group = { key: DictKey; tasks: Task[] };

/** Groups by how far before the event a task is due: T-21+, T-14, T-7, T-1, event day. */
export function groupTasks(tasks: Task[], eventDate: string | undefined): Group[] {
  const order: DictKey[] = ["checklist.group.t21", "checklist.group.t14", "checklist.group.t7", "checklist.group.t1", "checklist.group.event", "checklist.group.none"];
  const by = new Map<DictKey, Task[]>(order.map((k) => [k, []]));
  for (const task of tasks) {
    let k: DictKey = "checklist.group.none";
    if (task.dueDate && eventDate) {
      const d = daysBetween(task.dueDate, eventDate);
      k = d <= 0 ? "checklist.group.event" : d <= 1 ? "checklist.group.t1" : d <= 7 ? "checklist.group.t7" : d <= 14 ? "checklist.group.t14" : "checklist.group.t21";
    }
    by.get(k)!.push(task);
  }
  return order
    .map((key) => ({ key, tasks: by.get(key)!.sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? "")) }))
    .filter((g) => g.tasks.length > 0);
}

const PRIORITY = {
  high: { icon: ArrowUp, cls: "text-devil-ink" },
  medium: { icon: Minus, cls: "text-amber-ink" },
  low: { icon: ArrowDown, cls: "text-muted-ink" },
} as const;

export function ChecklistTab({ tasks, plan, eventDate }: { tasks: Task[]; plan: Plan | null; eventDate?: string }) {
  const t = useT();
  const [lang] = useLang();
  const { ticks, toggle } = useChecklistTicks(plan?.id ?? null);
  const groups = useMemo(() => groupTasks(tasks, eventDate), [tasks, eventDate]);
  const titleOf = useMemo(() => new Map(tasks.map((x) => [x.id, x.title])), [tasks]);
  const done = tasks.filter((x) => ticks[x.id]).length;
  const pct = tasks.length ? Math.round((done / tasks.length) * 100) : 0;

  return (
    <div className="flex flex-col gap-5">
      <div>
        <div className="flex items-baseline justify-between text-sm text-ink">
          <span className="font-semibold">{t("checklist.progress", { done, total: tasks.length })}</span>
          <span className="font-mono">{pct}%</span>
        </div>
        <div className="mt-2 h-3 overflow-hidden rounded-full bg-paper-border" role="progressbar" aria-valuemin={0} aria-valuemax={tasks.length} aria-valuenow={done} aria-label={t("checklist.progress", { done, total: tasks.length })}>
          <div className="h-full rounded-full bg-approved transition-[width] duration-500" style={{ width: `${pct}%` }} />
        </div>
        {plan && <p className="mt-1 text-xs text-muted-ink">{t("checklist.saved")}</p>}
      </div>

      {groups.map((g) => (
        <section key={g.key} aria-label={t(g.key)}>
          <h4 className="micro mb-2 text-muted-ink">{t(g.key)}</h4>
          <ul className="flex flex-col gap-2">
            {g.tasks.map((task) => {
              const P = PRIORITY[task.priority];
              const id = `task-${task.id}`;
              const checked = Boolean(ticks[task.id]);
              return (
                <li key={task.id} className={`paper-card flex gap-3 rounded-2xl p-3 transition-opacity ${checked ? "opacity-70" : ""}`}>
                  <Checkbox id={id} checked={checked} onCheckedChange={(v) => toggle(task.id, v === true)} disabled={!plan} className="mt-1 size-6" aria-describedby={`${id}-meta`} />
                  <div className="min-w-0 flex-1">
                    <label htmlFor={id} className={`block cursor-pointer font-medium text-ink ${checked ? "line-through" : ""}`}>
                      {planText(plan, lang, `checklist.${task.id}.title`, task.title)}
                    </label>
                    <p id={`${id}-meta`} className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-ink">
                      <span>
                        {t("checklist.owner")}: {planText(plan, lang, `checklist.${task.id}.ownerRole`, task.ownerRole)}
                      </span>
                      <span className={`inline-flex items-center gap-0.5 font-semibold ${P.cls}`}>
                        <P.icon aria-hidden className="size-3" />
                        {t(`priority.${task.priority}`)}
                      </span>
                      {task.dueDate && <span className="font-mono">{t("checklist.due", { date: formatDate(task.dueDate, lang, { day: "numeric", month: "short" }) })}</span>}
                      {task.dependsOn.length > 0 && <span>{t("checklist.after", { list: task.dependsOn.map((d) => titleOf.get(d) ?? d).join(", ") })}</span>}
                    </p>
                    <details className="mt-1 text-xs">
                      <summary className="cursor-pointer font-semibold text-mastermind-ink">{t("plan.why")}</summary>
                      <p className="text-ink">{planText(plan, lang, `checklist.${task.id}.rationale`, task.rationale)}</p>
                    </details>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

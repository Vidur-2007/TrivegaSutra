import { describe, expect, it } from "vitest";
import type { PlanDraft, ScheduleItem, Task } from "@/lib/contracts";
import { runChecks } from "./checks";
import { healthScore } from "./health";
import { fromMin } from "./util";
import { cleanDraft, festInput } from "./__tests__/fixtures";

/** 40 items over 4 spaces (some overlapping) and 60 tasks with chained dependencies and a cycle. */
function bigDraft(): PlanDraft {
  const base = cleanDraft();
  const spaces = ["Main stage", "Seminar hall", "Food court", "Open ground"];
  const schedule: ScheduleItem[] = Array.from({ length: 40 }, (_, i) => {
    const start = 9 * 60 + Math.floor(i / 4) * 65 - (i % 7 === 0 ? 20 : 0);
    return {
      id: `s${i}`,
      day: 1,
      start: fromMin(start),
      end: fromMin(start + 60),
      title: `Item ${i}`,
      kind: i === 0 ? "setup" : i % 9 === 0 ? "break" : "activity",
      space: spaces[i % 4],
      ownerRole: i % 11 === 0 ? "" : "Coordinator",
      rationale: "perf",
    };
  });
  const checklist: Task[] = Array.from({ length: 60 }, (_, i) => ({
    id: `t${i}`,
    title: `Task ${i} for ${spaces[i % 4]} and catering`,
    category: base.budget.lines[i % base.budget.lines.length].category,
    ownerRole: i % 13 === 0 ? "" : "Lead",
    durationDays: 1 + (i % 3),
    dependsOn: i === 0 ? ["t59"] : [`t${i - 1}`, ...(i > 5 ? [`t${i - 5}`] : [])],
    priority: "medium",
    dueDate: i % 17 === 0 ? "2026-12-01" : "2026-12-20",
    status: "todo",
    rationale: "perf",
  }));
  return { ...base, schedule, checklist };
}

describe("engine performance", () => {
  it("runChecks + healthScore take under 50 ms for 40 schedule items and 60 tasks", () => {
    const draft = bigDraft();
    const input = festInput();
    runChecks(draft, input); // warm-up (JIT, Intl formatters)
    const times: number[] = [];
    let objections = 0;
    for (let k = 0; k < 5; k++) {
      const t0 = performance.now();
      const r = runChecks(draft, input);
      healthScore(r.checks, r.objections);
      times.push(performance.now() - t0);
      objections = r.objections.length;
    }
    const worst = Math.max(...times);
    expect(objections).toBeGreaterThan(3); // the draft really exercises the failing paths
    console.info(`runChecks + healthScore: worst ${worst.toFixed(2)} ms of 5 runs, ${objections} objections`);
    expect(worst).toBeLessThan(50);
  });
});

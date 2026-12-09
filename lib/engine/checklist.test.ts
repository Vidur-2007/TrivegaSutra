import { describe, expect, it } from "vitest";
import type { Task } from "@/lib/contracts";
import { CLAMP_NOTE, computeDueDates, computeDueDatesAt } from "./checklist";
import { runChecks } from "./checks";
import { cleanDraft, festInput } from "./__tests__/fixtures";

const t = (id: string, durationDays: number, dependsOn: string[] = [], eventDay = false): Task => ({
  id,
  title: id,
  category: "General",
  ownerRole: "Coordinator",
  durationDays,
  dependsOn,
  priority: "medium",
  status: "todo",
  rationale: "test",
  ...(eventDay ? { eventDay } : {}),
});

// event 2026-12-30.  A(3d) → B(2d) → C(1d, event day);  A → D(1d)
const dag = [t("A", 3), t("B", 2, ["A"]), t("C", 1, ["B"], true), t("D", 1, ["A"])];
const due = (r: ReturnType<typeof computeDueDatesAt>) => Object.fromEntries(r.tasks.map((x) => [x.id, x.dueDate]));

describe("computeDueDates", () => {
  it("computes latest-finish dates backwards from the event", () => {
    const r = computeDueDatesAt(festInput(), dag, "2026-12-09");
    expect(due(r)).toEqual({
      C: "2026-12-30", // event-day task without dependents
      B: "2026-12-29", // C must start by 30 − 1
      D: "2026-12-29", // no dependents → day before the event
      A: "2026-12-27", // min(B: 29 − 2, D: 29 − 1)
    });
    expect(r.cycles).toEqual([]);
    expect(r.tasks.map((x) => x.id)).toEqual(["A", "B", "C", "D"]);
  });

  it("finds the critical path (longest chain by duration)", () => {
    expect(computeDueDatesAt(festInput(), dag, "2026-12-09").criticalPath).toEqual(["A", "B", "C"]);
  });

  it("detects cycles without crashing and still dates every task", () => {
    const cyc = [t("X", 1, ["Y"]), t("Y", 1, ["X"]), t("Z", 1, ["X"])];
    const r = computeDueDatesAt(festInput(), cyc, "2026-12-09");
    expect(r.cycles).toHaveLength(1);
    expect([...r.cycles[0]].sort()).toEqual(["X", "Y"]);
    expect(r.tasks.every((x) => x.dueDate)).toBe(true);
    expect(due(r).Z).toBe("2026-12-29");
    expect(due(r).X).toBe("2026-12-28");
  });

  it("clamps dates in the past to today and says so", () => {
    const r = computeDueDatesAt(festInput(), dag, "2026-12-28");
    expect(due(r).A).toBe("2026-12-28");
    expect(r.tasks[0].rationale).toContain(CLAMP_NOTE);
    expect(r.tasks[0].rationale).toContain("2026-12-27");
    expect(due(r).B).toBe("2026-12-29");
  });

  it("ignores unknown dependencies and rounds fractional durations up", () => {
    const r = computeDueDatesAt(festInput(), [t("P", 0.5), t("Q", 0.5, ["P", "nope"])], "2026-12-09");
    expect(due(r)).toEqual({ Q: "2026-12-29", P: "2026-12-28" });
  });

  it("produces dates the past-due and cycle checks accept for the clean draft", () => {
    const draft = cleanDraft();
    const r = computeDueDatesAt(festInput(), draft.checklist, "2026-12-09");
    const failed = runChecks({ ...draft, checklist: r.tasks }, festInput()).objections.map((o) => o.checkId);
    expect(failed).toEqual([]);
  });

  it("uses today's date by default", () => {
    const r = computeDueDates({ ...festInput(), date: "2099-01-10" }, [t("A", 1)]);
    expect(r.tasks[0].dueDate).toBe("2099-01-09");
  });
});

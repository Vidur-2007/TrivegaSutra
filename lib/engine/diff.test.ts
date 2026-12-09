import { describe, expect, it } from "vitest";
import { DiffSchema, makeFixtureRun, type Objection, type Plan } from "@/lib/contracts";
import { diffPlans } from "./diff";

const base = (): Plan => structuredClone(makeFixtureRun(new Date("2026-12-09T06:00:00Z")).plan);

describe("diffPlans", () => {
  it("returns no changes for identical plans", () => {
    const p = base();
    const d = diffPlans(p, structuredClone(p), []);
    expect(d.changes).toEqual([]);
    expect(d.fromVersion).toBe(p.version);
  });

  it("reports added, removed and changed items with readable reasons", () => {
    const a = base();
    const b = structuredClone(a);
    b.version = a.version + 1;
    const [first, second] = b.schedule;
    first.start = "06:00";
    b.schedule = b.schedule.filter((x) => x.id !== second.id);
    b.schedule.push({ ...second, id: "new-slot", title: "Open mic" });
    b.budget.lines[0].amount += 12000;
    b.checklist[0].dueDate = "2026-12-20";
    b.quantities.volunteers = a.quantities.volunteers + 8;
    b.input.guests = 700;

    const d = diffPlans(a, b, []);
    expect(DiffSchema.safeParse(d).success).toBe(true);
    const paths = d.changes.map((c) => c.path);
    expect(paths).toEqual(
      expect.arrayContaining([
        `schedule.${first.id}.start`,
        `schedule.${second.id}`,
        "schedule.new-slot",
        `budget.lines.${a.budget.lines[0].id}.amount`,
        `checklist.${a.checklist[0].id}.dueDate`,
        "quantities.volunteers",
        "input.guests",
      ]),
    );
    const removed = d.changes.find((c) => c.path === `schedule.${second.id}`)!;
    expect(removed.after).toBeNull();
    expect(d.changes.find((c) => c.path === "schedule.new-slot")!.before).toBeNull();
    const amt = d.changes.find((c) => c.path.endsWith(".amount"))!;
    expect(amt.reason).toMatch(/\+₹12,000/);
    expect(d.changes.find((c) => c.path === "quantities.volunteers")!.reason).toBe(`Volunteers ${a.quantities.volunteers} → ${a.quantities.volunteers + 8}`);
    expect(d.changes.find((c) => c.path === "input.guests")!.reason).toBe("Guests: 500 → 700");
  });

  it("links a change to the objection that affected the item, fixed objections first", () => {
    const a = base();
    const b = structuredClone(a);
    const item = b.schedule[3];
    item.start = "05:00";
    const o = (id: string, status: Objection["status"], step: Objection["step"] = "schedule"): Objection => ({
      id, round: 1, checkId: "schedule.overlap", severity: "blocker", step, evidence: "x", affectedIds: [item.id], suggestedFix: "x", source: "rule", status,
    });
    const d = diffPlans(a, b, [o("open-one", "open"), o("wrong-step", "fixed", "budget"), o("fixed-one", "fixed")]);
    expect(d.changes.find((c) => c.path === `schedule.${item.id}.start`)!.objectionId).toBe("fixed-one");
  });
});

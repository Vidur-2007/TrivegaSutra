import { describe, expect, it } from "vitest";
import type { EventInput, Objection, PlanDraft } from "@/lib/contracts";
import { CHECK_DEFS, runChecks, type CheckId } from "./checks";
import { healthScore } from "./health";
import { cleanDraft, festInput } from "./__tests__/fixtures";

type Mutation = (d: PlanDraft, i: EventInput) => void;

const setLine = (d: PlanDraft, id: string, amount: number) => {
  d.budget.lines.find((l) => l.id === id)!.amount = amount;
};
const setItem = (d: PlanDraft, id: string, start: string, end: string) => {
  const it = d.schedule.find((s) => s.id === id)!;
  it.start = start;
  it.end = end;
};
const dropItem = (d: PlanDraft, ...ids: string[]) => {
  d.schedule = d.schedule.filter((s) => !ids.includes(s.id));
};
const dropTask = (d: PlanDraft, ...ids: string[]) => {
  d.checklist = d.checklist.filter((t) => !ids.includes(t.id));
};

const failing: Record<CheckId, Mutation> = {
  "budget.sum": (d) => {
    d.budget.contingency = 15000;
  },
  "budget.over": (d) => {
    setLine(d, "b3", 104000);
    d.budget.total = 214000;
  },
  "budget.contingency": (d) => {
    d.budget.contingency = 8000;
    setLine(d, "b3", 98000);
  },
  "budget.negative": (d) => setLine(d, "b4", -1000),
  "budget.range": (d) => setLine(d, "b4", 40000),
  "budget.food_realistic": (d) => setLine(d, "b3", 60000),
  "quantities.match": (d) => {
    d.quantities.foodPortions = 1300;
  },
  "schedule.overlap": (d) => setItem(d, "s7", "17:10", "18:40"),
  "schedule.window": (d) => setItem(d, "s3", "08:30", "12:30"),
  "schedule.setup": (d) => dropItem(d, "s1"),
  "schedule.teardown": (d) => dropItem(d, "s9"),
  "schedule.buffer": (d) => setItem(d, "s7", "17:10", "18:28"),
  "schedule.meal": (d) => dropItem(d, "s4", "s6"),
  "schedule.duration": (d) => setItem(d, "s2", "09:00", "09:03"),
  "checklist.cycle": (d) => {
    d.checklist[0].dependsOn = ["t2"];
    d.checklist[1].dependsOn = ["t1"];
  },
  "checklist.past_due": (d) => {
    d.checklist[0].dueDate = "2026-12-01";
  },
  "checklist.coverage": (d) => dropTask(d, "t7"),
  "checklist.owner": (d) => {
    d.checklist[3].ownerRole = " ";
  },
  "input.date_past": (_d, i) => {
    i.date = "2026-12-01";
  },
  "input.capacity": (_d, i) => {
    i.venueCapacity = 400;
  },
  "a11y.wheelchair": (d) => dropTask(d, "t9"),
  "a11y.hearing": (d) => dropTask(d, "t8"),
  "a11y.visual": (_d, i) => {
    i.accessibility.visualSupport = true;
  },
  "a11y.quiet": (_d, i) => {
    i.accessibility.quietRoom = true;
  },
};

describe("runChecks", () => {
  it("passes every check on a clean draft", () => {
    const { checks, objections } = runChecks(cleanDraft(), festInput());
    expect(objections).toEqual([]);
    expect(checks.map((c) => c.id).sort()).toEqual(Object.keys(CHECK_DEFS).sort());
    expect(checks.every((c) => c.passed)).toBe(true);
  });

  it.each(Object.keys(failing) as CheckId[])("%s fires on a crafted failing draft", (id) => {
    const draft = cleanDraft();
    const input = festInput();
    failing[id](draft, input);
    const { checks, objections } = runChecks(draft, input);
    const o = objections.find((x) => x.checkId === id);
    expect(o, `expected an objection for ${id}`).toBeDefined();
    expect(o).toMatchObject({ severity: CHECK_DEFS[id].severity, step: CHECK_DEFS[id].step, source: "rule", status: "open", round: 1 });
    expect(o!.evidence.length).toBeGreaterThan(10);
    expect(checks.find((c) => c.id === id)).toMatchObject({ passed: false, evidence: o!.evidence });
  });

  it("puts the real values into the evidence", () => {
    const d = cleanDraft();
    failing["schedule.overlap"](d, festInput());
    failing["budget.over"](d, festInput());
    const { objections } = runChecks(d, festInput());
    const overlap = objections.find((o) => o.checkId === "schedule.overlap")!;
    expect(overlap.evidence).toBe("Main stage: 'DJ night' 17:10–18:40 overlaps 'Prize distribution' 18:30–19:15");
    expect(overlap.affectedIds.sort()).toEqual(["s7", "s8"]);
    expect(objections.find((o) => o.checkId === "budget.over")!.evidence).toBe("Budget lines total ₹2,14,000 against ₹2,00,000 (₹14,000 over)");
  });

  it("reports the cycle path", () => {
    const d = cleanDraft();
    failing["checklist.cycle"](d, festInput());
    const o = runChecks(d, festInput()).objections.find((x) => x.checkId === "checklist.cycle")!;
    expect(o.affectedIds.sort()).toEqual(["t1", "t2"]);
    expect(o.evidence).toMatch(/→/);
  });

  it("skips playbook-range checks when no playbook is given", () => {
    const d = cleanDraft();
    delete d.playbook;
    const ids = runChecks(d, festInput()).checks.map((c) => c.id);
    expect(ids).not.toContain("budget.range");
    expect(ids).not.toContain("budget.food_realistic");
    expect(ids).not.toContain("quantities.match");
    expect(ids).toContain("budget.sum");
  });

  it("gives one objection per failed check with a stable id", () => {
    const d = cleanDraft();
    d.version = 2;
    setItem(d, "s7", "17:10", "18:40");
    setItem(d, "s3", "09:00", "12:30");
    d.schedule.push({ ...d.schedule[2], id: "s10", title: "Hackathon" });
    const overlaps = runChecks(d, festInput()).objections.filter((o) => o.checkId === "schedule.overlap");
    expect(overlaps).toHaveLength(1);
    expect(overlaps[0].id).toBe("obj-r2-schedule.overlap");
    expect(overlaps[0].affectedIds).toEqual(expect.arrayContaining(["s7", "s8", "s3", "s10"]));
  });

  it("never throws on a malformed draft", () => {
    const d = cleanDraft();
    d.schedule[0].start = "xx:yy";
    expect(() => runChecks(d, festInput())).not.toThrow();
  });
});

describe("healthScore", () => {
  const o = (severity: Objection["severity"], status: Objection["status"] = "open"): Objection => ({
    id: Math.random().toString(),
    round: 1,
    checkId: "x",
    severity,
    step: "budget",
    evidence: "",
    affectedIds: [],
    suggestedFix: "",
    source: "rule",
    status,
  });

  it("subtracts 25 / 10 / 3 for open objections only", () => {
    expect(healthScore([], [])).toBe(100);
    expect(healthScore([], [o("blocker"), o("major"), o("minor")])).toBe(62);
    expect(healthScore([], [o("blocker"), o("blocker"), o("major")])).toBe(40);
    expect(healthScore([], [o("blocker", "fixed"), o("major", "waived"), o("minor")])).toBe(97);
  });

  it("floors at 0", () => {
    expect(healthScore([], Array.from({ length: 5 }, () => o("blocker")))).toBe(0);
  });

  it("matches the round-1 score of a real failing draft", () => {
    const d = cleanDraft();
    failing["schedule.overlap"](d, festInput());
    failing["budget.over"](d, festInput());
    failing["schedule.setup"](d, festInput());
    const { checks, objections } = runChecks(d, festInput());
    expect(healthScore(checks, objections)).toBe(40);
  });
});

/** For checks that only apply when asked for, the passing case turns the need on and meets it. */
const passing: Partial<Record<CheckId, Mutation>> = {
  "input.capacity": (_d, i) => {
    i.venueCapacity = 600;
  },
  "a11y.visual": (d, i) => {
    i.accessibility.visualSupport = true;
    d.checklist.push({ ...d.checklist[0], id: "t20", title: "Print large-print programme and record an audio guide", category: "Accessibility" });
  },
  "a11y.quiet": (d, i) => {
    i.accessibility.quietRoom = true;
    d.checklist.push({ ...d.checklist[0], id: "t21", title: "Set up and staff a quiet room", category: "Accessibility" });
  },
};

describe("runChecks — every check also has a passing case", () => {
  it.each(Object.keys(CHECK_DEFS) as CheckId[])("%s passes on a draft that meets it", (id) => {
    const draft = cleanDraft();
    const input = festInput();
    passing[id]?.(draft, input);
    const { checks, objections } = runChecks(draft, input);
    expect(checks.find((c) => c.id === id)).toMatchObject({ passed: true });
    expect(objections.find((o) => o.checkId === id)).toBeUndefined();
  });
});

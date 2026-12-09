import { describe, expect, it } from "vitest";
import type { Plan } from "@/lib/contracts";
import { fixtureRun } from "@/lib/contracts/fixtures";
import * as O from "./index";

const plan = fixtureRun.plan;
const clone = (): Plan => structuredClone(plan);

describe("time helpers", () => {
  it("reads clock times in many spellings", () => {
    expect(O.parseClock("starts at 10 AM")).toBe(600);
    expect(O.parseClock("by 6.15 pm")).toBe(18 * 60 + 15);
    expect(O.parseClock("at 18:00 sharp")).toBe(1080);
    expect(O.parseClock("12 am")).toBe(0);
    expect(O.parseClock("noon")).toBe(720);
    expect(O.parseClock("no time here")).toBeNull();
    expect(O.allClocks("from 9 AM until 17:30")).toEqual([540, 1050]);
  });
  it("adds and counts days across months", () => {
    expect(O.addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(O.daysBetween("2026-12-20", "2026-12-30")).toBe(10);
    expect(O.toHm(O.toMin("07:05") + 70)).toBe("08:15");
  });
});

describe("feasibility", () => {
  it("finds the tight setup change-over and crew hours in the sample, and nothing high", () => {
    const f = O.feasibility(plan);
    expect(f.some((x) => x.id === "gap-s0" && x.level === "medium")).toBe(true);
    expect(f.some((x) => x.id === "hours-s11" && x.level === "low")).toBe(true);
    expect(f.filter((x) => x.level === "high")).toEqual([]);
  });
  it("flags clashes, impossible task order, late tasks, capacity and budget", () => {
    const p = clone();
    p.schedule.find((s) => s.id === "s5")!.start = "12:00"; // into the prelims on Main stage
    p.checklist.find((t) => t.id === "t2")!.dueDate = "2026-12-24"; // 7 days after t1 (12-22) is impossible
    p.checklist.find((t) => t.id === "t9")!.dueDate = "2027-01-02";
    p.checklist.find((t) => t.id === "t10")!.dependsOn = ["t99"];
    p.input.venueCapacity = 400;
    p.budget.contingency = 100000;
    const ids = O.feasibility(p).map((x) => x.id);
    expect(ids).toEqual(expect.arrayContaining(["clash-s3-s5", "seq-t2-t1", "late-t9", "dep-t10-t99", "capacity", "budget-over"]));
    expect(O.feasibility(p)[0].level).toBe("high");
  });
  it("flags one owner in two places", () => {
    const p = clone();
    p.schedule.find((s) => s.id === "s6")!.ownerRole = "Cultural secretary";
    expect(O.feasibility(p).some((x) => x.id === "owner-s5-s6")).toBe(true);
  });
});

describe("data quality, assumptions, contingency", () => {
  it("scores the sample and names the missing venue capacity", () => {
    const q = O.dataQuality(plan);
    expect(q.issues.map((i) => i.id)).toEqual(["cap"]);
    expect(q.score).toBe(92);
  });
  it("catches conflicting guest counts and missing owners", () => {
    const p = clone();
    p.checklist[1].title = "Apply for police NOC for 800 guests";
    p.checklist[2].ownerRole = "";
    const ids = O.dataQuality(p).issues.map((i) => i.id);
    expect(ids).toEqual(expect.arrayContaining(["count-t2", "own-t3"]));
  });
  it("lists brief, turnout, estimate and weather assumptions", () => {
    const a = O.assumptionAudit(plan);
    expect(new Set(a.map((x) => x.source))).toEqual(new Set(["brief", "attendance", "estimate", "weather"]));
    expect(a.filter((x) => x.source === "estimate")).toHaveLength(plan.quantities.notes.length);
    expect(a.find((x) => x.source === "estimate")!.text).not.toMatch(/planning estimate/);
  });
  it("sizes contingency from the risks", () => {
    const c = O.contingencyAdvice(plan);
    expect(c.currentPct).toBe(5);
    // 3 base + (9+8+6+8+4)/25*4 = 5.6 + 2 outdoor
    expect(c.recommendedPct).toBe(10.6);
    expect(c.recommended).toBe(21200);
    const calm = clone();
    calm.risks = [];
    calm.input.venueType = "indoor";
    expect(O.contingencyAdvice(calm).recommendedPct).toBe(3);
  });
});

describe("team", () => {
  it("ranks the approval that blocks everything first", () => {
    const q = O.reminderQueue(plan, "2026-12-20", new Set());
    expect(q[0].task.id).toBe("t1");
    expect(q[0].blocks).toBe(13);
    expect(q[0].tier).toBe("critical");
    expect(q.find((r) => r.task.id === "t14")!.blocks).toBe(0);
  });
  it("drops done tasks and reports overdue ones", () => {
    const q = O.reminderQueue(plan, "2026-12-23", new Set(["t1"]));
    expect(q.some((r) => r.task.id === "t1")).toBe(false);
    expect(O.reminderQueue(plan, "2026-12-23", new Set())[0].why).toMatch(/1 day\(s\) overdue/);
  });
  it("writes one briefing per role with their items, tasks and budget", () => {
    const b = O.departmentBriefs(plan);
    const hosp = b.find((x) => x.role === "Hospitality lead")!;
    expect(hosp.items.map((s) => s.id)).toEqual(["s4", "s7"]);
    expect(hosp.budget[0].category).toBe("Catering");
    expect(hosp.risks.some((r) => r.startsWith("Food safety"))).toBe(true);
    expect(hosp.text).toMatch(/13:00–14:00 Lunch/);
    expect(new Set(b.map((x) => x.role)).size).toBe(b.length);
  });
  it("shows clashes and who to tell when an item moves", () => {
    const quiet = O.changeImpact(plan, "s4", "13:30")!;
    expect(quiet.newEnd).toBe("14:30");
    expect(quiet.clashes).toEqual([]);
    expect(quiet.notify[0]).toEqual({ who: "Hospitality lead", why: "runs this item" });
    const loud = O.changeImpact(plan, "s5", "12:00")!;
    expect(loud.clashes.map((c) => c.title)).toContain("Cultural competitions: prelims");
    expect(O.changeImpact(plan, "nope", "10:00")).toBeNull();
  });
});

describe("paperwork", () => {
  const contract = `The vendor shall arrive at the venue by 7 AM and must provide 4 wireless microphones.
Cancellation within 7 days: the advance is non-refundable.
Generator fuel will be charged at actuals. The vendor is not liable for damage caused by weather.`;
  it("pulls obligations with times and quantities, and flags risky clauses", () => {
    const r = O.readContract(contract);
    expect(r.obligations[0]).toMatchObject({ time: "07:00", quantity: "4 wireless microphones" });
    expect(O.readContract("Lighting will be run by 2 technicians until 8 PM.").obligations[0].quantity).toBe("2 technicians");
    const kinds = r.risks.map((x) => x.kind);
    expect(kinds).toEqual(expect.arrayContaining(["Cancellation penalty", "Non-refundable advance", "Open-ended charges", "Liability excluded"]));
    expect(r.gaps).toContain("No refund terms.");
    expect(r.gaps.some((g) => /arrival/.test(g))).toBe(false);
    expect(O.readContract("")).toEqual({ obligations: [], risks: [], gaps: [] });
  });
  it("turns meeting notes into decisions, owned actions and questions", () => {
    const m = O.meetingToActions(
      `We decided to go with Caterer B.\nRavi will confirm the sound vendor by Friday.\nHospitality lead to share the menu by 2026-12-24.\nSomeone needs to book the ambulance.\nWho handles parking?`,
      ["Hospitality lead"],
    );
    expect(m.decisions).toEqual(["We decided to go with Caterer B."]);
    expect(m.actions).toEqual([
      { text: "Ravi will confirm the sound vendor by Friday.", owner: "Ravi", due: "Friday" },
      { text: "Hospitality lead to share the menu by 2026-12-24.", owner: "Hospitality lead", due: "2026-12-24" },
      { text: "Someone needs to book the ambulance.", owner: null, due: null },
    ]);
    expect(m.questions).toEqual(["Who handles parking?"]);
  });
  it("flags messages that disagree with the plan or each other", () => {
    const c = O.findConflicts(plan, `Event begins at 9 AM.\nSetup access begins at 10 AM.\nLunch is at 1 pm.\nLunch moved to 2 pm.\nThe fest starts at 10:00`);
    expect(c.map((x) => x.says)).toEqual(["10:00", "14:00", "14:00", "10:00"]);
    expect(c[0].plan).toMatch(/^Setup/);
    expect(c[2].plan).toMatch(/Another message says 13:00/);
    expect(c[3].plan).toBe("Event starts at 09:00");
  });
});

describe("wrap-up", () => {
  it("tracks sponsor deliverables", () => {
    const deals = O.parseSponsors("Acme Bank: logo on banner; 2 stage mentions\nnot a deal line\nByteCo: booth near gate");
    expect(deals.map((d) => d.benefits.length)).toEqual([2, 1]);
    const s = O.sponsorStatus(deals, new Set(["0.0"]));
    expect(s).toMatchObject({ pct: 33, owed: 2 });
    expect(s.rows[0].owed.map((b) => b.text)).toEqual(["2 stage mentions"]);
    expect(O.sponsorStatus([], new Set()).pct).toBe(100);
  });
  it("scores logged decisions", () => {
    const d = (outcome: O.Decision["outcome"]): O.Decision => ({ id: outcome, date: "2026-12-01", what: "x", why: "", outcome });
    expect(O.decisionStats([d("worked"), d("did not work"), d("pending")])).toEqual({ total: 3, judged: 2, worked: 1, hitRate: 50 });
    expect(O.decisionStats([]).hitRate).toBeNull();
  });
  it("writes a handover report with every section", () => {
    const md = O.handoverReport(plan, "2026-12-20", new Set(["t1"]), [{ id: "1", date: "2026-12-18", what: "Chose Caterer B", why: "on-time record", outcome: "pending" }]);
    for (const h of ["# Handover: Annual college fest", "## Open tasks", "## Who owns what", "## Vendors and money", "## Unresolved risks", "## Assumptions still to confirm", "## Decisions taken"]) expect(md).toContain(h);
    expect(md).toContain("Chose Caterer B, because on-time record (pending)");
    expect(md).not.toContain("Get the principal's approval");
  });
});

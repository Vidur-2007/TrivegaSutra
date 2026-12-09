import { describe, expect, it } from "vitest";
import { fixtureRun } from "@/lib/contracts/fixtures";
import type { Plan } from "@/lib/contracts";
import { addToHistory, HISTORY_MAX, planLabel } from "./history";
import { checkinCode, companionIcs, dayDrift, guestList, istToUtcStamp, learnFromHistory, normaliseCode, paretoFront, parseQuote, vendorEmail } from "./suiteTools";

const plan = fixtureRun.plan;
const cats = plan.budget.lines.map((l) => l.category);

describe("history", () => {
  it("puts the newest first, replaces older versions of the same plan and caps the list", () => {
    let list = addToHistory([], plan, 1);
    list = addToHistory(list, { ...plan, version: plan.version + 1 }, 2);
    expect(list).toHaveLength(1);
    expect(list[0].plan.version).toBe(plan.version + 1);
    for (let i = 0; i < HISTORY_MAX + 3; i++) list = addToHistory(list, { ...plan, id: `p${i}` }, 10 + i);
    expect(list).toHaveLength(HISTORY_MAX);
    expect(list[0].plan.id).toBe(`p${HISTORY_MAX + 2}`);
  });
  it("labels a plan by its title, or type, guests and date", () => {
    expect(planLabel({ ...plan, input: { ...plan.input, title: "Spring Fest" } })).toBe("Spring Fest");
    expect(planLabel({ ...plan, input: { ...plan.input, title: undefined } })).toContain(String(plan.input.guests));
  });
});

describe("paretoFront", () => {
  it("marks dominated plans with the plan that beats them", () => {
    const f = paretoFront([
      { id: "a", scores: [80, 60] },
      { id: "b", scores: [70, 90] },
      { id: "c", scores: [70, 50] },
    ]);
    expect(f).toEqual({ a: null, b: null, c: "a" });
  });
  it("keeps equal plans both on the front", () => {
    expect(paretoFront([{ id: "a", scores: [5, 5] }, { id: "b", scores: [5, 5] }])).toEqual({ a: null, b: null });
  });
});

describe("learnFromHistory", () => {
  it("averages by event type and finds objections raised in two or more plans", () => {
    const withObj = (id: string, perGuest: number): Plan => ({
      ...plan,
      id,
      budget: { ...plan.budget, perGuest },
      reviews: [{ ...plan.reviews[0], objections: [{ ...(plan.reviews.flatMap((r) => r.objections)[0] ?? ({} as never)), title: "Lunch queue too long" }] }],
    });
    const l = learnFromHistory([withObj("x", 100), withObj("y", 300)]);
    expect(l.count).toBe(2);
    expect(l.byType[0]).toMatchObject({ type: plan.input.eventType, events: 2, avgPerGuest: 200 });
    expect(l.recurring).toEqual([{ title: "Lunch queue too long", times: 2 }]);
    expect(l.topShares.length).toBeGreaterThan(0);
  });
  it("handles no plans", () => {
    expect(learnFromHistory([])).toMatchObject({ count: 0, byType: [], recurring: [] });
  });
});

describe("parseQuote", () => {
  it("multiplies a per-plate price by the guest count", () => {
    const q = parseQuote("Hi sir, veg lunch buffet ₹350 per plate for 500 guests. Advance 30%", cats);
    expect(q.amount).toBe(175000);
    expect(q.category?.toLowerCase()).toMatch(/cater|food/);
  });
  it("reads lakh, k and /- amounts and takes the largest rupee amount", () => {
    expect(parseQuote("Decoration total Rs. 1.2 lakh incl. flowers", cats).amount).toBe(120000);
    expect(parseQuote("Sound + DJ: 45k, mic extra 2,000/-", cats).amount).toBe(45000);
    expect(parseQuote("Total: 95,000/- only", cats).amount).toBe(95000);
  });
  it("says when there is no amount", () => {
    expect(parseQuote("Will call you tomorrow", cats)).toMatchObject({ amount: null });
  });
});

describe("companionIcs", () => {
  it("converts IST to UTC", () => {
    expect(istToUtcStamp("2026-03-14", 1, "10:00")).toBe("20260314T043000Z");
    expect(istToUtcStamp("2026-03-14", 2, "02:00")).toBe("20260314T203000Z");
  });
  it("writes one event with a reminder per programme item in the space", () => {
    const space = plan.schedule.find((s) => s.kind !== "setup" && s.kind !== "teardown")!.space;
    const ics = companionIcs(plan, space, 10);
    const n = plan.schedule.filter((s) => s.space === space && s.kind !== "setup" && s.kind !== "teardown").length;
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(n);
    expect(ics.match(/TRIGGER:-PT10M/g)).toHaveLength(n);
    expect(ics.split("\r\n").every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
  });
});

describe("check-in codes", () => {
  it("are stable, distinct and readable", () => {
    const a = checkinCode("plan1", "Asha Rao");
    expect(a).toMatch(/^TV-[2-9A-HJ-NP-Z]{6}$/);
    expect(checkinCode("plan1", " asha rao ")).toBe(a);
    expect(checkinCode("plan2", "Asha Rao")).not.toBe(a);
    const g = guestList("plan1", "Asha Rao\n\nRavi\nRavi\n");
    expect(g.map((x) => x.name)).toEqual(["Asha Rao", "Ravi"]);
    expect(new Set(guestList("p", Array.from({ length: 300 }, (_, i) => `Guest ${i}`).join("\n")).map((x) => x.code)).size).toBe(300);
  });
  it("normalises typed codes", () => {
    expect(normaliseCode(" tv-ab12cd ")).toBe("TV-AB12CD");
    expect(normaliseCode("ab12cd")).toBe("TV-AB12CD");
  });
});

describe("vendorEmail", () => {
  it("builds a mailto draft with the event details", () => {
    const e = vendorEmail(plan, plan.budget.lines[0]);
    expect(e.subject).toContain(plan.budget.lines[0].category);
    expect(e.body).toContain(String(plan.input.guests));
    expect(e.href.startsWith("mailto:?subject=")).toBe(true);
  });
});

describe("dayDrift", () => {
  it("measures drift and projects the finish from the latest recorded start", () => {
    const day = plan.schedule.filter((s) => s.day === 1);
    const [first, second] = [...day].sort((a, b) => a.start.localeCompare(b.start));
    const [h, m] = second.start.split(":").map(Number);
    const late = `${String(h).padStart(2, "0")}:${String(m + 20 >= 60 ? m - 40 : m + 20).padStart(2, "0")}`;
    const d = dayDrift(day, { [first.id]: first.start, [second.id]: m + 20 >= 60 ? `${String(h + 1).padStart(2, "0")}:${String(m - 40).padStart(2, "0")}` : late });
    expect(d.recorded).toBe(2);
    expect(d.currentDrift).toBe(20);
    expect(d.late).toBe(1);
    expect(d.projectedEnd).not.toBe(d.plannedEnd);
  });
});

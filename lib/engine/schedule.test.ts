import { describe, expect, it } from "vitest";
import { ScheduleItemSchema, type ScheduleItem, type ScheduleRules } from "@/lib/contracts";
import { runChecks } from "./checks";
import { placeSchedule } from "./schedule";
import { toMin } from "./util";
import { cleanDraft, festInput } from "./__tests__/fixtures";

const rules: ScheduleRules = { setupMinutes: 90, teardownMinutes: 60, bufferMinutes: 10, mealEveryHours: 4 };

const scheduleFailures = (schedule: ScheduleItem[], input = festInput()) =>
  runChecks({ ...cleanDraft(), schedule }, input)
    .objections.filter((o) => o.step === "schedule")
    .map((o) => o.checkId);

const get = (xs: ScheduleItem[], id: string) => xs.find((x) => x.id === id)!;

describe("placeSchedule", () => {
  it("leaves a clean schedule unchanged", () => {
    const before = cleanDraft().schedule;
    const after = placeSchedule(festInput(), before, rules);
    expect(after.map((x) => [x.id, x.start, x.end])).toEqual(before.map((x) => [x.id, x.start, x.end]));
  });

  it("removes overlaps and keeps a buffer, so every schedule check passes", () => {
    const s = cleanDraft().schedule;
    get(s, "s7").end = "18:40"; // DJ night overlaps prize distribution
    get(s, "s3").start = "09:00"; // no change of space, fine
    expect(scheduleFailures(s)).toContain("schedule.overlap");
    const out = placeSchedule(festInput(), s, rules);
    expect(scheduleFailures(out)).toEqual([]);
    for (const x of out) expect(ScheduleItemSchema.safeParse(x).success).toBe(true);
    expect(out.map((x) => x.id).sort()).toEqual(s.map((x) => x.id).sort());
  });

  it("inserts setup before the opening and teardown after the last item", () => {
    const s = cleanDraft().schedule.filter((x) => x.kind !== "setup" && x.kind !== "teardown");
    expect(scheduleFailures(s)).toEqual(expect.arrayContaining(["schedule.setup", "schedule.teardown"]));
    const out = placeSchedule(festInput(), s, rules);
    const setup = out.find((x) => x.kind === "setup")!;
    const tear = out.find((x) => x.kind === "teardown")!;
    expect(setup).toMatchObject({ start: "07:30", end: "09:00", space: "Main stage" });
    expect(tear).toMatchObject({ start: "19:15", end: "20:15", space: "Main stage" });
    expect(setup.rationale).toMatch(/scheduler/);
    expect(scheduleFailures(out)).toEqual([]);
  });

  it("keeps fixed items fixed and fits flexible ones around them", () => {
    const s = cleanDraft().schedule;
    get(s, "s8").fixed = true; // prize distribution at 18:30 was requested
    get(s, "s7").end = "18:40";
    const out = placeSchedule(festInput(), s, rules);
    expect(get(out, "s8")).toMatchObject({ start: "18:30", end: "19:15" });
    expect(toMin(get(out, "s7").end)).toBeLessThanOrEqual(toMin("18:20"));
    expect(scheduleFailures(out)).toEqual([]);
  });

  it("moves a flexible item past a fixed one when it cannot fit before it", () => {
    const s = cleanDraft().schedule;
    get(s, "s2").fixed = true; // inauguration 09:00–09:45
    const talk: ScheduleItem = { ...get(s, "s2"), id: "x1", fixed: false, title: "Keynote", start: "09:30", end: "10:30" };
    const out = placeSchedule(festInput(), [...s, talk], rules);
    expect(get(out, "x1")).toMatchObject({ start: "09:55", end: "10:55" });
  });

  it("adds a meal or break every 4 hours on long days", () => {
    const s = cleanDraft().schedule.filter((x) => x.kind !== "meal" && x.kind !== "break");
    expect(scheduleFailures(s)).toContain("schedule.meal");
    const out = placeSchedule(festInput(), s, rules);
    const pauses = out.filter((x) => x.kind === "meal" || x.kind === "break");
    expect(pauses.length).toBeGreaterThanOrEqual(2);
    // no stretch longer than 4 h between opening, pauses and close
    const marks = [toMin("09:00"), ...pauses.flatMap((p) => [toMin(p.start), toMin(p.end)]), toMin("20:00")].sort((a, b) => a - b);
    for (let i = 0; i + 1 < marks.length; i += 2) expect(marks[i + 1] - marks[i]).toBeLessThanOrEqual(240);
    expect(scheduleFailures(out)).toEqual([]);
  });

  it("packs and shrinks an overfull space into the window", () => {
    const base = cleanDraft().schedule[1];
    const many: ScheduleItem[] = Array.from({ length: 8 }, (_, i) => ({ ...base, id: `m${i}`, title: `Round ${i}`, kind: "activity", start: "10:00", end: "12:00" }));
    const out = placeSchedule({ ...festInput(), startTime: "10:00", endTime: "18:00" }, many, rules);
    const acts = out.filter((x) => x.kind === "activity");
    expect(Math.max(...acts.map((x) => toMin(x.end)))).toBeLessThanOrEqual(toMin("18:00"));
    const failed = scheduleFailures(out, { ...festInput(), startTime: "10:00", endTime: "18:00" });
    expect(failed).not.toContain("schedule.overlap");
    expect(failed).not.toContain("schedule.window");
  });

  it("handles multi-day events: setup on day 1, teardown on the last day", () => {
    const s = cleanDraft().schedule.filter((x) => x.kind !== "setup" && x.kind !== "teardown");
    const day2 = s.map((x) => ({ ...x, id: `${x.id}-d2`, day: 2 }));
    const out = placeSchedule({ ...festInput(), days: 2 }, [...s, ...day2], rules);
    expect(out.filter((x) => x.kind === "setup").map((x) => x.day)).toEqual([1]);
    expect(out.filter((x) => x.kind === "teardown").map((x) => x.day)).toEqual([2]);
  });
});

describe("placeSchedule — overflow keeps intended times (session C report)", () => {
  const mk = (id: string, title: string, start: string, end: string): ScheduleItem => ({
    id, day: 1, start, end, title, kind: "activity", space: "Main stage", ownerRole: "x", rationale: "x",
  });

  it("pulls only the tail earlier when the last item would cross the closing time", () => {
    const input = { ...festInput(), endTime: "19:30" };
    const out = placeSchedule(input, [mk("a", "Inauguration", "09:00", "09:30"), mk("b", "DJ night", "17:30", "19:00"), mk("c", "Prize distribution", "19:00", "19:30")], rules);
    expect(get(out, "a")).toMatchObject({ start: "09:00", end: "09:30" });
    expect(get(out, "c")).toMatchObject({ start: "19:00", end: "19:30" });
    expect(get(out, "b")).toMatchObject({ start: "17:20", end: "18:50" });
    expect(scheduleFailures(out, input).filter((c) => c !== "schedule.meal")).toEqual([]);
  });

  it("keeps late items late when a break is inserted on a long day", () => {
    const out = placeSchedule(festInput(), [mk("a", "Inauguration", "09:00", "09:30"), mk("b", "DJ night", "17:30", "19:00"), mk("c", "Prize distribution", "19:00", "19:30")], rules);
    expect(get(out, "b").start).toBe("17:30");
    expect(get(out, "c").start).toBe("19:10");
    expect(out.some((x) => x.id.startsWith("auto-break"))).toBe(true);
  });
});

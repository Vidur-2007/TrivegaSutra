import { describe, expect, it } from "vitest";
import { makeCollegeFestInput, type Task } from "@/lib/contracts";
import { dueDates } from "./nodes/workhorse";

const task = (id: string, extra: Partial<Task> = {}): Task => ({
  id,
  title: id,
  category: "General",
  ownerRole: "Lead",
  durationDays: 2,
  dependsOn: [],
  priority: "high",
  status: "todo",
  rationale: "",
  ...extra,
});

describe("dueDates (engine + event-day rule)", () => {
  it("puts prep work for an event-day task on the day before the event at the latest", () => {
    const input = { ...makeCollegeFestInput(new Date("2026-12-09T06:00:00Z")), date: "2027-01-20" };
    const tasks = [
      task("t-sound", { title: "Book sound vendor", durationDays: 3 }),
      task("t-run", { title: "Run the sound check", durationDays: 0, dependsOn: ["t-sound"], eventDay: true }),
      task("t-desk", { title: "Registration desk", durationDays: 0, eventDay: true }),
    ];
    const r = dueDates(input, tasks);
    const by = new Map(r.tasks.map((t) => [t.id, t]));
    expect(by.get("t-sound")!.dueDate).toBe("2027-01-19");
    expect(by.get("t-run")!.dueDate).toBe("2027-01-20");
    expect(by.get("t-desk")!.dueDate).toBe("2027-01-20");
    expect(by.get("t-run")!.durationDays).toBe(0);
  });
});

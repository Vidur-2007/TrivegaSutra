/**
 * TEST-ONLY data for the engine. The real playbooks are written by session C in lib/knowledge;
 * this small college-fest playbook exists so the engine can be tested before they land.
 */
import type { EventInput, Playbook, PlanDraft } from "@/lib/contracts";

export const TODAY = "2026-12-09";

export const testPlaybook: Playbook = {
  id: "test.college_fest",
  eventType: "college_fest",
  title: "College fest (test playbook)",
  setupMinutes: 90,
  teardownMinutes: 60,
  bufferMinutes: 10,
  mealsByDuration: [
    { minHours: 0, meals: 0 },
    { minHours: 3, meals: 1 },
    { minHours: 7, meals: 2 },
  ],
  scheduleBlocks: [],
  budgetCategories: [
    { category: "Venue & stage", perGuestMin: 40, perGuestTypical: 60, perGuestMax: 100, priority: 4, note: "planning rule of thumb" },
    { category: "Sound & lights", perGuestMin: 40, perGuestTypical: 70, perGuestMax: 120, priority: 4, note: "planning rule of thumb" },
    { category: "Catering", perGuestMin: 150, perGuestTypical: 180, perGuestMax: 260, priority: 5, note: "planning rule of thumb" },
    { category: "Decor", perGuestMin: 10, perGuestTypical: 25, perGuestMax: 50, priority: 2, note: "planning rule of thumb" },
    { category: "Security & first aid", perGuestMin: 8, perGuestTypical: 15, perGuestMax: 30, priority: 5, note: "planning rule of thumb" },
    { category: "Prizes", perGuestMin: 10, perGuestTypical: 30, perGuestMax: 60, priority: 3, note: "planning rule of thumb" },
    { category: "Marketing", perGuestMin: 4, perGuestTypical: 10, perGuestMax: 20, priority: 2, note: "planning rule of thumb" },
    { category: "Accessibility", perGuestMin: 2, perGuestTypical: 6, perGuestMax: 15, priority: 4, note: "planning rule of thumb" },
  ],
  contingencyPct: 0.08,
  cateringCategory: "Catering",
  minCostPerPortion: 80,
  guestsPerVolunteer: 25,
  seatedRatio: 0.6,
  seatsPerTable: 8,
  waterLitresPerPersonPerHour: 0.25,
  wastageBuffer: 0.1,
  tasks: [],
  risks: [],
  permissions: [],
  notes: ["planning rule of thumb (test data)"],
};

export const festInput = (): EventInput => ({
  eventType: "college_fest",
  title: "Annual college fest",
  date: "2026-12-30",
  startTime: "09:00",
  endTime: "20:00",
  days: 1,
  budget: 200000,
  guests: 500,
  city: "Hyderabad",
  venueType: "outdoor",
  accessibility: { wheelchairUsers: 4, hearingSupport: true, visualSupport: false, quietRoom: false },
  language: "en",
});

const task = (id: string, title: string, category: string, dueDate = "2026-12-20", dependsOn: string[] = []) => ({
  id,
  title,
  category,
  ownerRole: "Fest coordinator",
  durationDays: 2,
  dependsOn,
  priority: "high" as const,
  dueDate,
  status: "todo" as const,
  rationale: "test",
});

const item = (id: string, kind: PlanDraft["schedule"][number]["kind"], title: string, start: string, end: string, space: string) => ({
  id,
  day: 1,
  start,
  end,
  title,
  kind,
  space,
  ownerRole: "Stage manager",
  rationale: "test",
});

/** A draft that passes every rule check for festInput() with testPlaybook. */
export const cleanDraft = (): PlanDraft => ({
  version: 1,
  today: TODAY,
  playbook: testPlaybook,
  schedule: [
    item("s1", "setup", "Stage and sound setup", "07:30", "09:00", "Main stage"),
    item("s2", "ceremony", "Inauguration", "09:00", "09:45", "Main stage"),
    item("s3", "activity", "Technical events", "09:55", "12:30", "Seminar hall"),
    item("s4", "meal", "Lunch", "12:30", "13:30", "Food court"),
    item("s5", "activity", "Cultural events", "13:40", "17:00", "Main stage"),
    item("s6", "break", "Tea break", "16:00", "16:20", "Food court"),
    item("s7", "activity", "DJ night", "17:10", "18:20", "Main stage"),
    item("s8", "ceremony", "Prize distribution", "18:30", "19:15", "Main stage"),
    item("s9", "teardown", "Teardown", "20:00", "21:00", "Main stage"),
  ],
  budget: {
    total: 200000,
    contingency: 16000,
    perGuest: 400,
    lines: [
      { id: "b1", category: "Venue & stage", amount: 30000, priority: 4, rationale: "test" },
      { id: "b2", category: "Sound & lights", amount: 35000, priority: 4, rationale: "test" },
      { id: "b3", category: "Catering", amount: 90000, priority: 5, rationale: "test" },
      { id: "b4", category: "Decor", amount: 10000, priority: 2, rationale: "test" },
      { id: "b5", category: "Security & first aid", amount: 7500, priority: 5, rationale: "test" },
      { id: "b6", category: "Prizes", amount: 7500, priority: 3, rationale: "test" },
      { id: "b7", category: "Marketing", amount: 2000, priority: 2, rationale: "test" },
      { id: "b8", category: "Accessibility", amount: 2000, priority: 4, rationale: "Ramps and reserved seating" },
    ],
  },
  checklist: [
    task("t1", "Book venue and main stage", "Venue & stage"),
    task("t2", "Hire sound and lights", "Sound & lights"),
    task("t3", "Confirm catering for 1,100 portions", "Catering"),
    task("t4", "Order decor", "Decor"),
    task("t5", "Arrange security and first aid", "Security & first aid"),
    task("t6", "Buy prizes", "Prizes"),
    task("t7", "Publish posters", "Marketing"),
    task("t8", "Book sign-language interpreter", "Accessibility"),
    task("t9", "Check ramps and wheelchair access", "Accessibility"),
    task("t10", "Book seminar hall projector", "Venue & stage"),
    task("t11", "Set up food court counters", "Catering"),
  ],
  risks: [],
  quantities: {
    foodPortions: 1100,
    waterLitres: 1375,
    chairs: 309,
    tables: 39,
    volunteers: 20,
    firstAidKits: 2,
    dustbins: 10,
    accessibleSeats: 9,
    notes: [],
  },
});

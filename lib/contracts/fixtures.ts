/**
 * Fixtures (master spec §8): the college-fest hero input and one complete, realistic
 * StreamEvent[] run — 2 rounds, 3 real objections in round 1, all fixed in round 2, approved.
 *
 * Used by A's mock mode (NEXT_PUBLIC_USE_MOCKS=true) and by the Step-0 agent stub.
 * Every number here is consistent with the engine rules in spec 02:
 *  - quantities follow §2.1 (500 guests, 2 meals, 11 h, 4 wheelchair users)
 *  - health follows §2.6: round 1 = 100 − 25 (overlap) − 25 (over budget) − 10 (no setup) = 40;
 *    round 2 = 100 − 3 (one minor note) = 97
 *  - due dates follow §2.4 (latest finish backwards from the event date)
 * Dates are relative to `today`, so the fixture never goes stale.
 */
import { addDays, format } from "date-fns";
import type {
  Budget,
  BriefStep,
  Change,
  CheckResult,
  Diff,
  EmittedEvent,
  EventInput,
  MastermindBrief,
  Objection,
  Plan,
  Quantities,
  Review,
  Risk,
  RunMetrics,
  ScheduleItem,
  Severity,
  StepKind,
  StreamEvent,
  Task,
} from "./schemas";

const ymd = (d: Date) => format(d, "yyyy-MM-dd");

// ───────────────────────────── inputs ─────────────────────────────

export function makeCollegeFestInput(today: Date = new Date()): EventInput {
  return {
    eventType: "college_fest",
    title: "Annual college fest",
    date: ymd(addDays(today, 21)),
    startTime: "09:00",
    endTime: "20:00",
    days: 1,
    budget: 200000,
    guests: 500,
    city: "Hyderabad",
    venueType: "outdoor",
    preferences: "Technical and cultural events, battle of the bands, DJ night, prize distribution",
    accessibility: {
      wheelchairUsers: 4,
      hearingSupport: true,
      visualSupport: false,
      quietRoom: false,
    },
    language: "en",
  };
}

/** The three sample chips (spec 01 §3.1), dated relative to today. */
export function makeSampleInputs(today: Date = new Date()): Record<"college_fest" | "workshop" | "birthday", EventInput> {
  return {
    college_fest: makeCollegeFestInput(today),
    workshop: {
      eventType: "workshop",
      title: "Hands-on data workshop",
      date: ymd(addDays(today, 14)),
      startTime: "10:00",
      endTime: "16:00",
      days: 1,
      budget: 25000,
      guests: 60,
      city: "Hyderabad",
      venueType: "indoor",
      preferences: "Laptops needed, lunch and two tea breaks",
      accessibility: { wheelchairUsers: 1, hearingSupport: false, visualSupport: false, quietRoom: false },
      language: "en",
    },
    birthday: {
      eventType: "birthday",
      title: "Birthday party",
      date: ymd(addDays(today, 10)),
      startTime: "18:00",
      endTime: "22:00",
      days: 1,
      budget: 15000,
      guests: 30,
      city: "Hyderabad",
      venueType: "indoor",
      preferences: "Cake, dinner buffet, music and games for kids",
      accessibility: { wheelchairUsers: 0, hearingSupport: false, visualSupport: false, quietRoom: true },
      language: "en",
    },
  };
}

// ───────────────────────────── shared pieces ─────────────────────────────

const CHECKS: { id: string; label: string; step: StepKind; severity: Severity }[] = [
  { id: "budget.sum", label: "Budget lines and contingency add up to the total", step: "budget", severity: "blocker" },
  { id: "budget.over", label: "Total within the stated budget", step: "budget", severity: "blocker" },
  { id: "budget.contingency", label: "Contingency at least 5%", step: "budget", severity: "major" },
  { id: "budget.negative", label: "No negative budget lines", step: "budget", severity: "blocker" },
  { id: "budget.range", label: "Each line within its playbook per-guest range", step: "budget", severity: "major" },
  { id: "budget.food_realistic", label: "Catering per guest is realistic", step: "budget", severity: "major" },
  { id: "schedule.overlap", label: "No overlapping items in the same space", step: "schedule", severity: "blocker" },
  { id: "schedule.window", label: "Items inside the event window", step: "schedule", severity: "major" },
  { id: "schedule.setup", label: "Setup slot before the first activity", step: "schedule", severity: "major" },
  { id: "schedule.teardown", label: "Teardown after the last activity", step: "schedule", severity: "minor" },
  { id: "schedule.buffer", label: "At least 5 minutes between items in a space", step: "schedule", severity: "minor" },
  { id: "schedule.meal", label: "A meal or break every 4 hours", step: "schedule", severity: "major" },
  { id: "schedule.duration", label: "Item durations are realistic", step: "schedule", severity: "major" },
  { id: "checklist.cycle", label: "No dependency cycles in the checklist", step: "checklist", severity: "blocker" },
  { id: "checklist.past_due", label: "No task due in the past", step: "checklist", severity: "major" },
  { id: "checklist.coverage", label: "Every budget category and space has a task", step: "checklist", severity: "major" },
  { id: "checklist.owner", label: "Every task has an owner", step: "checklist", severity: "minor" },
  { id: "input.date_past", label: "Event date is in the future", step: "risks", severity: "blocker" },
  { id: "input.capacity", label: "Guests within venue capacity", step: "risks", severity: "major" },
  { id: "a11y.wheelchair", label: "Ramp and accessible-access task for wheelchair users", step: "checklist", severity: "major" },
  { id: "a11y.hearing", label: "Interpreter or captions for hearing support", step: "checklist", severity: "major" },
  { id: "a11y.visual", label: "Large-print or audio programme for visual support", step: "checklist", severity: "major" },
  { id: "a11y.quiet", label: "Quiet room when requested", step: "checklist", severity: "minor" },
  { id: "quantities.match", label: "Catering covers the food portions", step: "budget", severity: "major" },
];

function checkResults(failed: Record<string, string>): CheckResult[] {
  return CHECKS.map((c) => ({
    ...c,
    passed: !(c.id in failed),
    ...(c.id in failed ? { evidence: failed[c.id] } : {}),
  }));
}

const brief: MastermindBrief = {
  summary:
    "One-day outdoor college fest in Hyderabad for 500 guests on a ₹2,00,000 budget (₹400 per guest), 09:00–20:00, with access for 4 wheelchair users and hearing support.",
  objectives: [
    "Run a full day of technical and cultural events around one main stage",
    "Feed 500 guests lunch and evening snacks within budget",
    "Make every main-stage moment accessible: ramps, reserved seats, interpreter and captions",
    "Finish prize distribution and the DJ night before 20:00",
  ],
  constraints: [
    "Total budget ₹2,00,000 with at least 5% contingency",
    "₹400 per guest",
    "Event window 09:00–20:00, one day",
    "Outdoor venue: shade and power backup needed",
    "4 wheelchair users: ramps and 9 accessible seats",
    "Hearing support: sign-language interpreter or live captions on the main stage",
  ],
  assumptions: [
    "Two meals: lunch and evening snacks",
    "Campus grounds with a main stage, seminar block, open grounds and food court",
    "The college provides the venue at no charge",
    "The forecast is not available 21 days ahead; the plan keeps shade booked",
  ],
  playbookIds: ["college_fest", "guide.accessible-events", "guide.crowd-safety", "guide.outdoor-weather"],
  steps: [
    {
      id: "st-schedule",
      kind: "schedule",
      goal: "Build the day: setup, events, meals, ceremonies and teardown across spaces",
      constraints: ["09:00–20:00 window", "No overlaps in a space", "Setup before opening, teardown after close", "Meal or break every 4 hours"],
      dependsOn: [],
    },
    {
      id: "st-budget",
      kind: "budget",
      goal: "Split ₹2,00,000 across categories with a contingency",
      constraints: ["Total ≤ ₹2,00,000", "Contingency ≥ 5%", "Catering covers 1,100 portions", "Budget for ramps and captions"],
      dependsOn: ["st-schedule"],
    },
    {
      id: "st-checklist",
      kind: "checklist",
      goal: "Turn the plan into owned tasks with dependencies",
      constraints: ["Every budget category and space has a task", "Tasks for ramps, reserved seats and captions", "Due dates computed by the engine"],
      dependsOn: ["st-schedule", "st-budget"],
    },
    {
      id: "st-risks",
      kind: "risks",
      goal: "List safety, permission, weather and accessibility risks with mitigations",
      constraints: ["500 guests outdoors", "Police and fire NOC for the stage", "Noise before 22:00"],
      dependsOn: [],
    },
  ],
};

const quantities: Quantities = {
  foodPortions: 1100,
  waterLitres: 1375,
  chairs: 309,
  tables: 39,
  volunteers: 20,
  firstAidKits: 2,
  dustbins: 10,
  accessibleSeats: 9,
  notes: [
    "Food portions 1,100 = 500 guests × 2 meals × 1.10 wastage buffer (planning estimate)",
    "Water 1,375 L = 500 guests × 0.25 L per person per hour × 11 h (planning estimate)",
    "Chairs 309 = 500 × 0.6 seated ratio + 9 accessible seats (planning estimate)",
    "Tables 39 = 309 chairs ÷ 8 per table, rounded up (planning estimate)",
    "Volunteers 20 = 500 guests ÷ 25 guests per volunteer (planning estimate)",
    "First-aid kits 2 = 500 guests ÷ 250, rounded up (planning estimate)",
    "Dustbins 10 = 500 guests ÷ 50 (planning estimate)",
    "Accessible seats 9 = 4 wheelchair users + 1% of 500 guests, rounded up (planning estimate)",
  ],
};

const scheduleV1: ScheduleItem[] = [
  { id: "s1", day: 1, start: "09:00", end: "09:45", title: "Inauguration and lamp lighting", kind: "ceremony", space: "Main stage", ownerRole: "Faculty coordinator", rationale: "Opens the fest while the crowd is fresh." },
  { id: "s2", day: 1, start: "09:45", end: "12:30", title: "Technical events and coding rounds", kind: "activity", space: "Seminar block", ownerRole: "Technical lead", rationale: "Indoor block keeps laptops out of the sun." },
  { id: "s3", day: 1, start: "10:00", end: "13:00", title: "Cultural competitions: prelims", kind: "activity", space: "Main stage", ownerRole: "Cultural secretary", rationale: "Prelims in the cooler morning; finals feed into the evening." },
  { id: "s4", day: 1, start: "13:00", end: "14:00", title: "Lunch", kind: "meal", space: "Food court", ownerRole: "Hospitality lead", rationale: "Meal after 4 hours of events." },
  { id: "s5", day: 1, start: "14:00", end: "16:30", title: "Battle of the bands", kind: "activity", space: "Main stage", ownerRole: "Cultural secretary", rationale: "Biggest draw after lunch keeps guests on site." },
  { id: "s6", day: 1, start: "14:00", end: "17:00", title: "Gaming zone and food stalls", kind: "activity", space: "Open grounds", ownerRole: "Stalls coordinator", rationale: "Parallel option for guests not at the stage." },
  { id: "s7", day: 1, start: "16:30", end: "17:00", title: "Tea and snacks", kind: "break", space: "Food court", ownerRole: "Hospitality lead", rationale: "Break before the evening programme." },
  { id: "s8", day: 1, start: "17:00", end: "17:20", title: "Chief guest address", kind: "ceremony", space: "Main stage", ownerRole: "Faculty coordinator", rationale: "Short address before the evening programme." },
  { id: "s9", day: 1, start: "17:30", end: "19:00", title: "DJ night", kind: "activity", space: "Main stage", ownerRole: "Cultural secretary", rationale: "Closing high-energy slot, ends well before 22:00." },
  { id: "s10", day: 1, start: "18:30", end: "19:00", title: "Prize distribution", kind: "ceremony", space: "Main stage", ownerRole: "Faculty coordinator", rationale: "Winners announced at the end of the day." },
  { id: "s11", day: 1, start: "19:15", end: "20:00", title: "Teardown: stage, sound and seating", kind: "teardown", space: "Main stage", ownerRole: "Logistics lead", rationale: "Vendor clears the stage after the last slot." },
];

const scheduleV2: ScheduleItem[] = [
  { id: "s0", day: 1, start: "07:50", end: "08:50", title: "Setup: stage, sound, shamiana and ramps", kind: "setup", space: "Main stage", ownerRole: "Logistics lead", rationale: "60-minute setup ending 10 minutes before the 09:00 opening; ramps checked before guests arrive." },
  ...scheduleV1.slice(0, 8),
  { id: "s10", day: 1, start: "17:30", end: "18:00", title: "Prize distribution", kind: "ceremony", space: "Main stage", ownerRole: "Faculty coordinator", rationale: "Moved before the DJ night so the stage is free and guests are still seated." },
  { id: "s9", day: 1, start: "18:10", end: "19:40", title: "DJ night", kind: "activity", space: "Main stage", ownerRole: "Cultural secretary", rationale: "Starts after prize distribution with a 10-minute buffer; ends before 20:00." },
  { id: "s11", day: 1, start: "19:50", end: "20:35", title: "Teardown: stage, sound and seating", kind: "teardown", space: "Main stage", ownerRole: "Logistics lead", rationale: "45-minute teardown after the last slot." },
];

const budgetV1: Budget = {
  total: 214000,
  contingency: 11000,
  perGuest: 428,
  lines: [
    { id: "b1", category: "Catering", amount: 75000, priority: 5, rationale: "1,100 portions of lunch and evening snacks." },
    { id: "b2", category: "Stage, sound and lighting", amount: 45000, priority: 5, rationale: "Main stage with sound, lights and generator backup." },
    { id: "b3", category: "Venue and seating", amount: 30000, priority: 4, rationale: "Shamiana, 309 chairs and 39 tables." },
    { id: "b4", category: "Decor and branding", amount: 14000, priority: 2, rationale: "Stage backdrop, banners and entrance decor." },
    { id: "b5", category: "Prizes and certificates", amount: 18000, priority: 3, rationale: "Prizes for winners across events and certificates." },
    { id: "b6", category: "Security and first aid", amount: 9000, priority: 4, rationale: "2 first-aid kits, 10 dustbins and gate security." },
    { id: "b7", category: "Accessibility", amount: 7000, priority: 4, rationale: "Ramps, reserved seating and a sign-language interpreter with captions." },
    { id: "b8", category: "Printing and publicity", amount: 5000, priority: 2, rationale: "Posters and social media promotion." },
  ],
};

const budgetV2: Budget = {
  total: 200000,
  contingency: 10000,
  perGuest: 400,
  lines: [
    { ...budgetV1.lines[0], amount: 73000, rationale: "1,100 portions at about ₹66 each; trimmed least because food is priority 5." },
    { ...budgetV1.lines[1], amount: 42000 },
    { ...budgetV1.lines[2], amount: 28000 },
    { ...budgetV1.lines[3], amount: 11000, rationale: "Low priority: trimmed most to fit the budget." },
    { ...budgetV1.lines[4], amount: 15000 },
    budgetV1.lines[5],
    budgetV1.lines[6],
    budgetV1.lines[7],
  ],
};

function makeChecklist(eventDate: Date, includeSetupTask: boolean): Task[] {
  const due = (daysBefore: number) => ymd(addDays(eventDate, -daysBefore));
  const tasks: Task[] = [
    { id: "t1", title: "Get the principal's approval and book Main stage, Seminar block, Open grounds and Food court", category: "Permissions", ownerRole: "Faculty coordinator", durationDays: 3, dependsOn: [], priority: "high", dueDate: due(8), status: "todo", rationale: "Every booking depends on college approval." },
    { id: "t2", title: "Apply for police and fire NOC for an outdoor event of 500 guests", category: "Permissions", ownerRole: "Faculty coordinator", durationDays: 7, dependsOn: ["t1"], priority: "high", dueDate: due(1), status: "todo", rationale: "Large outdoor gatherings with a stage usually need local permission; allow a week." },
    { id: "t3", title: "Book stage, sound and lighting vendor with generator backup", category: "Stage, sound and lighting", ownerRole: "Logistics lead", durationDays: 2, dependsOn: ["t1"], priority: "high", dueDate: due(4), status: "todo", rationale: "Captions and sound check depend on the stage vendor." },
    { id: "t4", title: "Confirm caterer for 1,100 portions (lunch and evening snacks)", category: "Catering", ownerRole: "Hospitality lead", durationDays: 2, dependsOn: ["t1"], priority: "high", dueDate: due(1), status: "todo", rationale: "Portions from the quantities engine." },
    { id: "t5", title: "Book shamiana, 309 chairs and 39 tables", category: "Venue and seating", ownerRole: "Logistics lead", durationDays: 2, dependsOn: ["t1"], priority: "medium", dueDate: due(3), status: "todo", rationale: "Seating counts from the quantities engine." },
    { id: "t6", title: "Arrange ramps and 9 reserved front seats for wheelchair users", category: "Accessibility", ownerRole: "Accessibility lead", durationDays: 2, dependsOn: ["t5"], priority: "high", dueDate: due(1), status: "todo", rationale: "4 wheelchair users stated in the request." },
    { id: "t7", title: "Book a sign-language interpreter and live captions for the Main stage", category: "Accessibility", ownerRole: "Accessibility lead", durationDays: 3, dependsOn: ["t3"], priority: "high", dueDate: due(1), status: "todo", rationale: "Hearing support requested; captions need the stage screen." },
    { id: "t8", title: "Recruit and brief 20 volunteers", category: "Volunteers", ownerRole: "Volunteer lead", durationDays: 4, dependsOn: ["t1"], priority: "medium", dueDate: due(2), status: "todo", rationale: "1 volunteer per 25 guests." },
    { id: "t9", title: "Order prizes and print certificates", category: "Prizes and certificates", ownerRole: "Events lead", durationDays: 3, dependsOn: ["t1"], priority: "medium", dueDate: due(1), status: "todo", rationale: "Needed for prize distribution." },
    { id: "t10", title: "Posters and social media publicity", category: "Printing and publicity", ownerRole: "Publicity lead", durationDays: 5, dependsOn: ["t1"], priority: "medium", dueDate: due(1), status: "todo", rationale: "Drives registrations across colleges." },
    { id: "t11", title: "Order stage backdrop, banners and entrance decor", category: "Decor and branding", ownerRole: "Publicity lead", durationDays: 3, dependsOn: ["t1"], priority: "low", dueDate: due(1), status: "todo", rationale: "Covers the decor budget line." },
    { id: "t12", title: "Arrange 2 first-aid kits, 10 dustbins and gate security", category: "Security and first aid", ownerRole: "Volunteer lead", durationDays: 1, dependsOn: ["t8"], priority: "medium", dueDate: due(1), status: "todo", rationale: "Counts from the quantities engine." },
    { id: "t13", title: "Sound check and stage rehearsal", category: "Stage, sound and lighting", ownerRole: "Events lead", durationDays: 1, dependsOn: ["t3"], priority: "high", dueDate: due(1), status: "todo", rationale: "Avoids delays in the first slot." },
  ];
  if (includeSetupTask) {
    tasks.push({ id: "t14", title: "Event-day setup 07:50–08:50: stage, sound, seating and ramps", category: "Venue and seating", ownerRole: "Logistics lead", durationDays: 0, dependsOn: ["t3", "t5"], priority: "high", dueDate: due(0), status: "todo", rationale: "Matches the new setup slot in the schedule.", eventDay: true });
  }
  return tasks;
}

const risks: Risk[] = [
  { id: "r1", title: "Crowd build-up at the main gate during the 09:00 inauguration", category: "Crowd safety", severity: 3, likelihood: 3, mitigation: "Open two entry lanes from 08:30 with 4 volunteers; keep the ramp lane separate.", source: "llm" },
  { id: "r2", title: "Police or fire NOC arrives late for the outdoor stage", category: "Permissions", severity: 4, likelihood: 2, mitigation: "Start the application 8 days ahead (task t2) with the college approval letter attached.", source: "llm" },
  { id: "r3", title: "Power failure during the evening programme", category: "Operations", severity: 3, likelihood: 2, mitigation: "Generator backup written into the stage vendor booking (task t3).", source: "llm" },
  { id: "r4", title: "Food safety for 1,100 portions", category: "Food safety", severity: 4, likelihood: 2, mitigation: "Use an FSSAI-registered caterer and serve food soon after cooking.", source: "llm" },
  { id: "r5", title: "Weather forecast not available yet", category: "Weather", severity: 2, likelihood: 2, mitigation: "The date is beyond the forecast range; recheck the forecast a week before and keep the shamiana booked.", source: "weather" },
];

// ───────────────────────────── run builder ─────────────────────────────

export type FixtureRun = {
  input: EventInput;
  events: StreamEvent[];
  plan: Plan;
};

export function makeFixtureRun(today: Date = new Date()): FixtureRun {
  const input = makeCollegeFestInput(today);
  const eventDate = addDays(today, 21);
  const checklistV1 = makeChecklist(eventDate, false);
  const checklistV2 = makeChecklist(eventDate, true);
  const runId = "run_fixture_college_fest";
  const base = today.getTime();

  const obj1: Objection = {
    id: "obj-r1-schedule-overlap",
    round: 1,
    checkId: "schedule.overlap",
    severity: "blocker",
    step: "schedule",
    title: "Two items overlap on the Main stage",
    evidence: "Main stage: 'DJ night' 17:30–19:00 overlaps 'Prize distribution' 18:30–19:00 (30 min).",
    affectedIds: ["s9", "s10"],
    suggestedFix: "Move prize distribution before the DJ night, or shorten the DJ set.",
    source: "rule",
    status: "open",
  };
  const obj2: Objection = {
    id: "obj-r1-budget-over",
    round: 1,
    checkId: "budget.over",
    severity: "blocker",
    step: "budget",
    title: "Budget is over the limit",
    evidence: "Budget lines ₹2,03,000 + contingency ₹11,000 = ₹2,14,000 against the ₹2,00,000 budget (over by ₹14,000).",
    affectedIds: budgetV1.lines.map((l) => l.id),
    suggestedFix: "Re-allocate within ₹2,00,000 with a 5% contingency; trim low-priority lines (decor, prizes) first.",
    source: "rule",
    status: "open",
  };
  const obj3: Objection = {
    id: "obj-r1-schedule-setup",
    round: 1,
    checkId: "schedule.setup",
    severity: "major",
    step: "schedule",
    title: "No setup slot before opening",
    evidence: "No setup slot before the 09:00 opening: the first item, 'Inauguration and lamp lighting', starts at 09:00 on the Main stage.",
    affectedIds: ["s1"],
    suggestedFix: "Add a 60-minute setup slot that ends at least 10 minutes before 09:00.",
    source: "rule",
    status: "open",
  };
  const obj4: Objection = {
    id: "obj-r2-help-desk",
    round: 2,
    checkId: "llm.missing_item",
    severity: "minor",
    step: "checklist",
    title: "No help desk",
    evidence: "None of the 12 schedule items or 14 tasks mentions a help desk or lost-and-found, for 500 guests across 4 spaces.",
    affectedIds: [],
    suggestedFix: "Add a help desk at the entrance staffed by 2 of the 20 volunteers.",
    source: "llm",
    status: "open",
  };

  const fixOverlapA: Change = {
    path: "schedule.s10",
    before: { start: "18:30", end: "19:00" },
    after: { start: "17:30", end: "18:00" },
    reason: "Prize distribution moved before the DJ night; schedule.place removed the overlap.",
    objectionId: obj1.id,
  };
  const fixOverlapB: Change = {
    path: "schedule.s9",
    before: { start: "17:30", end: "19:00" },
    after: { start: "18:10", end: "19:40" },
    reason: "DJ night now starts after prize distribution with a 10-minute buffer.",
    objectionId: obj1.id,
  };
  const fixSetup: Change = {
    path: "schedule.s0",
    before: null,
    after: { start: "07:50", end: "08:50", title: "Setup: stage, sound, shamiana and ramps" },
    reason: "Added a 60-minute setup slot ending 10 minutes before the 09:00 opening.",
    objectionId: obj3.id,
  };
  const fixBudget: Change = {
    path: "budget.total",
    before: 214000,
    after: 200000,
    reason: "budget.allocate re-split the lines to ₹1,90,000 plus a ₹10,000 contingency (5%).",
    objectionId: obj2.id,
  };

  const diff: Diff = {
    fromVersion: 1,
    toVersion: 2,
    changes: [
      fixOverlapA,
      fixOverlapB,
      { path: "schedule.s11", before: { start: "19:15", end: "20:00" }, after: { start: "19:50", end: "20:35" }, reason: "Teardown follows the DJ night's new end time.", objectionId: obj1.id },
      fixSetup,
      fixBudget,
      { path: "budget.contingency", before: 11000, after: 10000, reason: "Contingency set to 5% of ₹2,00,000.", objectionId: obj2.id },
      ...budgetV1.lines.flatMap((l, i) => {
        const after = budgetV2.lines[i].amount;
        return l.amount === after
          ? []
          : [{ path: `budget.lines.${l.id}.amount`, before: l.amount, after, reason: `${l.category} re-allocated by priority (${l.priority}/5).`, objectionId: obj2.id }];
      }),
      { path: "checklist.t14", before: null, after: { title: checklistV2[13].title, dueDate: checklistV2[13].dueDate }, reason: "Task added for the new setup slot.", objectionId: obj3.id },
    ],
  };

  const review1: Review = {
    round: 1,
    passed: false,
    healthScore: 40,
    objections: [obj1, obj2, obj3],
    checks: checkResults({
      "schedule.overlap": obj1.evidence,
      "budget.over": obj2.evidence,
      "schedule.setup": obj3.evidence,
    }),
    summary: "Three problems: a stage overlap, ₹14,000 over budget and no setup slot.",
  };
  const review2: Review = {
    round: 2,
    passed: true,
    healthScore: 97,
    objections: [obj4],
    checks: checkResults({}),
    summary: "All rule checks pass. One minor note: add a help desk.",
  };

  const metrics: RunMetrics = {
    totalMs: 38420,
    llmCalls: 9,
    toolCalls: 9,
    rounds: 2,
    modelsUsed: ["fixture:gemini-smart", "fixture:groq-worker"],
    fallbacks: 0,
    cacheHits: 0,
  };

  const plan: Plan = {
    id: "plan_fixture_college_fest",
    version: 2,
    input,
    brief,
    schedule: scheduleV2,
    budget: budgetV2,
    checklist: checklistV2,
    risks,
    quantities,
    reviews: [
      { ...review1, objections: review1.objections.map((o) => ({ ...o, status: "fixed" as const })) },
      review2,
    ],
    healthScore: 97,
    status: "approved",
    language: "en",
    createdAt: new Date(base + metrics.totalMs).toISOString(),
    diff,
    criticalPath: ["t1", "t2"],
    metrics,
  };

  // ── the event stream ──
  const events: StreamEvent[] = [];
  const at = (offsetMs: number, e: EmittedEvent) => {
    events.push({ ...e, seq: events.length, ts: base + offsetMs } as StreamEvent);
  };
  const step = (s: BriefStep) => ({ step: s });
  const eventDateStr = input.date;

  // Mastermind
  at(0, { type: "run.started", agent: "system", data: { runId, mode: "plan" } });
  at(120, { type: "agent.started", agent: "mastermind", data: { task: "Read the request and break it into steps" } });
  at(300, { type: "tool.called", agent: "mastermind", data: { tool: "knowledge.search", args: { query: "college fest outdoor 500 guests wheelchair hearing support" } } });
  at(520, {
    type: "retrieval.hits",
    agent: "mastermind",
    data: {
      query: "college fest outdoor 500 guests wheelchair hearing support",
      hits: [
        { id: "college_fest", title: "College fest playbook", score: 0.91 },
        { id: "guide.accessible-events", title: "Accessible events checklist", score: 0.84 },
        { id: "guide.crowd-safety", title: "Crowd safety basics for large gatherings", score: 0.77 },
        { id: "guide.outdoor-weather", title: "Outdoor events and weather", score: 0.71 },
      ],
    },
  });
  at(540, { type: "tool.result", agent: "mastermind", data: { tool: "knowledge.search", ok: true, summary: "4 hits · college fest playbook", ms: 214 } });
  at(600, { type: "tool.called", agent: "mastermind", data: { tool: "quantities.compute", args: { guests: 500, meals: 2, hours: 11, wheelchairUsers: 4 } } });
  at(604, { type: "tool.result", agent: "mastermind", data: { tool: "quantities.compute", ok: true, summary: "1,100 portions · 20 volunteers · 9 accessible seats", ms: 3 } });
  at(620, { type: "draft.section", agent: "mastermind", data: { section: "quantities", version: 1, value: quantities } });
  at(3900, { type: "agent.message", agent: "mastermind", data: { text: "College fest, 500 guests, ₹400 per guest, outdoors for one day." } });
  at(4100, { type: "agent.message", agent: "mastermind", data: { text: "Four wheelchair users and hearing support go into every step." } });
  for (const [i, s] of brief.steps.entries()) {
    at(4300 + i * 150, { type: "step.assigned", agent: "mastermind", data: step(s) });
  }
  at(5000, { type: "agent.message", agent: "mastermind", data: { text: "Workhorse: schedule and risks first, then budget and checklist." } });

  // Workhorse — draft v1
  at(5200, { type: "agent.started", agent: "workhorse", data: { task: "Draft schedule and risks" } });
  at(5400, { type: "agent.message", agent: "workhorse", data: { text: "Drafting the day: 11 slots across 4 spaces." } });
  at(11200, { type: "draft.section", agent: "workhorse", data: { section: "schedule", version: 1, value: scheduleV1 } });
  at(11900, { type: "draft.section", agent: "workhorse", data: { section: "risks", version: 1, value: risks.filter((r) => r.source !== "weather") } });
  at(12100, { type: "agent.started", agent: "workhorse", data: { task: "Draft budget and checklist" } });
  at(17400, { type: "draft.section", agent: "workhorse", data: { section: "budget", version: 1, value: budgetV1 } });
  at(18300, { type: "tool.called", agent: "workhorse", data: { tool: "checklist.dueDates", args: { tasks: checklistV1.length, eventDate: eventDateStr } } });
  at(18306, { type: "tool.result", agent: "workhorse", data: { tool: "checklist.dueDates", ok: true, summary: "13 tasks · critical path t1 → t2 · no cycles", ms: 4 } });
  at(18320, { type: "draft.section", agent: "workhorse", data: { section: "checklist", version: 1, value: checklistV1 } });
  at(18500, { type: "agent.message", agent: "workhorse", data: { text: "First draft done. Handing it to the Devil's Advocate." } });

  // Devil's Advocate — round 1
  at(18700, { type: "agent.started", agent: "devils_advocate", data: { task: "Review draft v1" } });
  at(18750, { type: "tool.called", agent: "devils_advocate", data: { tool: "rules.check", args: { version: 1 } } });
  at(18757, { type: "tool.result", agent: "devils_advocate", data: { tool: "rules.check", ok: true, summary: "24 checks · 3 failed", ms: 6 } });
  at(18800, { type: "tool.called", agent: "devils_advocate", data: { tool: "weather.risk", args: { city: "Hyderabad", date: eventDateStr } } });
  at(19210, { type: "tool.result", agent: "devils_advocate", data: { tool: "weather.risk", ok: true, summary: "Date is beyond the forecast range; no forecast yet", ms: 408 } });
  at(19300, { type: "agent.message", agent: "devils_advocate", data: { text: "Reviewing on a different model so I don't share the Workhorse's blind spots." } });
  at(24100, { type: "objection.raised", agent: "devils_advocate", data: { objection: obj1 } });
  at(24300, { type: "objection.raised", agent: "devils_advocate", data: { objection: obj2 } });
  at(24500, { type: "objection.raised", agent: "devils_advocate", data: { objection: obj3 } });
  at(24600, { type: "review.completed", agent: "devils_advocate", data: { review: review1 } });
  at(24620, { type: "plan.version", agent: "devils_advocate", data: { version: 1, healthScore: 40 } });
  at(24800, { type: "agent.message", agent: "devils_advocate", data: { text: "Three problems found. Sending schedule and budget back." } });

  // Workhorse — revision (round 2)
  at(25000, { type: "agent.started", agent: "workhorse", data: { task: "Fix schedule and budget (round 2)" } });
  at(28900, { type: "tool.called", agent: "workhorse", data: { tool: "schedule.place", args: { items: 11, setupMinutes: 60, teardownMinutes: 45, bufferMinutes: 10 } } });
  at(28909, { type: "tool.result", agent: "workhorse", data: { tool: "schedule.place", ok: true, summary: "12 slots · 0 overlaps · setup inserted", ms: 9 } });
  at(29000, { type: "fix.applied", agent: "workhorse", data: { objectionId: obj1.id, change: fixOverlapA } });
  at(29100, { type: "fix.applied", agent: "workhorse", data: { objectionId: obj1.id, change: fixOverlapB } });
  at(29200, { type: "fix.applied", agent: "workhorse", data: { objectionId: obj3.id, change: fixSetup } });
  at(29250, { type: "draft.section", agent: "workhorse", data: { section: "schedule", version: 2, value: scheduleV2 } });
  at(31800, { type: "tool.called", agent: "workhorse", data: { tool: "budget.allocate", args: { total: 200000, lines: 8, contingencyPct: 0.05 } } });
  at(31821, { type: "tool.result", agent: "workhorse", data: { tool: "budget.allocate", ok: true, summary: "8 lines · ₹1,90,000 + ₹10,000 contingency · feasible", ms: 21 } });
  at(31900, { type: "fix.applied", agent: "workhorse", data: { objectionId: obj2.id, change: fixBudget } });
  at(31950, { type: "draft.section", agent: "workhorse", data: { section: "budget", version: 2, value: budgetV2 } });
  at(32000, { type: "tool.called", agent: "workhorse", data: { tool: "checklist.dueDates", args: { tasks: checklistV2.length, eventDate: eventDateStr } } });
  at(32005, { type: "tool.result", agent: "workhorse", data: { tool: "checklist.dueDates", ok: true, summary: "14 tasks · critical path t1 → t2 · no cycles", ms: 4 } });
  at(32020, { type: "draft.section", agent: "workhorse", data: { section: "checklist", version: 2, value: checklistV2 } });
  at(32200, { type: "agent.message", agent: "workhorse", data: { text: "All three fixed. Setup now 07:50–08:50." } });

  // Devil's Advocate — round 2
  at(32400, { type: "agent.started", agent: "devils_advocate", data: { task: "Review draft v2" } });
  at(32450, { type: "tool.called", agent: "devils_advocate", data: { tool: "rules.check", args: { version: 2 } } });
  at(32456, { type: "tool.result", agent: "devils_advocate", data: { tool: "rules.check", ok: true, summary: "24 checks · all passed", ms: 6 } });
  at(37600, { type: "objection.raised", agent: "devils_advocate", data: { objection: obj4 } });
  at(37700, { type: "review.completed", agent: "devils_advocate", data: { review: review2 } });
  at(37720, { type: "plan.version", agent: "devils_advocate", data: { version: 2, healthScore: 97, diff } });
  at(37900, { type: "agent.message", agent: "devils_advocate", data: { text: "Approved. One minor note: add a help desk." } });

  // Route-owned terminal event (see RunContext in engine.ts)
  at(metrics.totalMs, { type: "run.completed", agent: "system", data: { plan, metrics } });

  return { input, events, plan };
}

/** Built once at module load, relative to the current date. */
export const fixtureRun: FixtureRun = makeFixtureRun();
export const fixtureInput: EventInput = fixtureRun.input;
export const fixtureEvents: StreamEvent[] = fixtureRun.events;
export const fixturePlan: Plan = fixtureRun.plan;

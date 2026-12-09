/**
 * TRIVEGA SUTRA — shared contract (master spec §8, spec 02 §2).
 * Written in Step 0. Sessions A, B and C never edit this file; request changes
 * under "Contract requests" in your STATUS.md.
 *
 * Every schema has an inferred type of the same name without the `Schema` suffix.
 */
import { z } from "zod";

// ───────────────────────────── primitives ─────────────────────────────

export const LanguageSchema = z.enum(["en", "hi", "te"]);
export type Language = z.infer<typeof LanguageSchema>;

export const EventTypeSchema = z.enum([
  "college_fest",
  "workshop",
  "birthday",
  "conference",
  "wedding",
  "corporate",
  "custom",
]);
export type EventType = z.infer<typeof EventTypeSchema>;

export const VenueTypeSchema = z.enum(["indoor", "outdoor", "mixed"]);
export type VenueType = z.infer<typeof VenueTypeSchema>;

/** YYYY-MM-DD */
export const DateStringSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD");
/** HH:mm, 24 h */
export const TimeStringSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Expected HH:mm (24 h)");

export const StepKindSchema = z.enum(["schedule", "budget", "checklist", "risks"]);
export type StepKind = z.infer<typeof StepKindSchema>;

export const SeveritySchema = z.enum(["blocker", "major", "minor"]);
export type Severity = z.infer<typeof SeveritySchema>;

export const AgentSchema = z.enum(["mastermind", "workhorse", "devils_advocate", "translator", "system"]);
export type Agent = z.infer<typeof AgentSchema>;

/** Input caps shared by the form (A), the routes (B) and the guard (C). Spec 02 §1. */
export const LIMITS = {
  preferencesMax: 500,
  freeTextMax: 1000,
  guestsMax: 20_000,
  budgetMax: 10_00_00_000,
  daysMax: 3,
} as const;

// ───────────────────────────── input ─────────────────────────────

export const AccessibilitySchema = z.object({
  wheelchairUsers: z.number().int().min(0).max(LIMITS.guestsMax).default(0),
  hearingSupport: z.boolean().default(false),
  visualSupport: z.boolean().default(false),
  quietRoom: z.boolean().default(false),
  notes: z.string().max(LIMITS.preferencesMax).optional(),
});
export type Accessibility = z.infer<typeof AccessibilitySchema>;

export const EventInputSchema = z.object({
  eventType: EventTypeSchema,
  customType: z.string().max(80).optional(),
  title: z.string().max(120).optional(),
  date: DateStringSchema,
  startTime: TimeStringSchema,
  endTime: TimeStringSchema,
  days: z.number().int().min(1).max(LIMITS.daysMax).default(1),
  /** whole rupees */
  budget: z.number().int().min(0).max(LIMITS.budgetMax),
  guests: z.number().int().min(1).max(LIMITS.guestsMax),
  city: z.string().max(80).optional(),
  venueType: VenueTypeSchema,
  /** optional, additive: stated venue capacity, used by check `input.capacity` */
  venueCapacity: z.number().int().min(1).optional(),
  preferences: z.string().max(LIMITS.preferencesMax).optional(),
  accessibility: AccessibilitySchema.default({
    wheelchairUsers: 0,
    hearingSupport: false,
    visualSupport: false,
    quietRoom: false,
  }),
  language: LanguageSchema.default("en"),
});
/** Parsed (output) type: defaults applied. */
export type EventInput = z.infer<typeof EventInputSchema>;
/** What a form may submit before defaults are applied. */
export type EventInputDraft = z.input<typeof EventInputSchema>;

// ───────────────────────────── mastermind ─────────────────────────────

export const BriefStepSchema = z.object({
  id: z.string(),
  kind: StepKindSchema,
  goal: z.string(),
  constraints: z.array(z.string()),
  dependsOn: z.array(z.string()),
});
export type BriefStep = z.infer<typeof BriefStepSchema>;

export const MastermindBriefSchema = z.object({
  summary: z.string(),
  objectives: z.array(z.string()),
  constraints: z.array(z.string()),
  assumptions: z.array(z.string()),
  playbookIds: z.array(z.string()),
  steps: z.array(BriefStepSchema),
});
export type MastermindBrief = z.infer<typeof MastermindBriefSchema>;

// ───────────────────────────── plan sections ─────────────────────────────

export const ScheduleItemKindSchema = z.enum(["setup", "activity", "meal", "break", "ceremony", "teardown"]);
export type ScheduleItemKind = z.infer<typeof ScheduleItemKindSchema>;

export const ScheduleItemSchema = z.object({
  id: z.string(),
  /** 1-based day of the event */
  day: z.number().int().min(1).max(LIMITS.daysMax),
  start: TimeStringSchema,
  end: TimeStringSchema,
  title: z.string(),
  kind: ScheduleItemKindSchema,
  space: z.string(),
  ownerRole: z.string(),
  notes: z.string().optional(),
  rationale: z.string(),
  /** optional, additive: a requested fixed time that placeSchedule must not move */
  fixed: z.boolean().optional(),
});
export type ScheduleItem = z.infer<typeof ScheduleItemSchema>;

export const BudgetLineSchema = z.object({
  id: z.string(),
  category: z.string(),
  /** whole rupees */
  amount: z.number().int(),
  minAmount: z.number().int().optional(),
  maxAmount: z.number().int().optional(),
  priority: z.number().int().min(1).max(5),
  rationale: z.string(),
});
export type BudgetLine = z.infer<typeof BudgetLineSchema>;

export const BudgetSchema = z.object({
  /** lines + contingency, whole rupees */
  total: z.number().int(),
  contingency: z.number().int(),
  lines: z.array(BudgetLineSchema),
  /** total ÷ guests */
  perGuest: z.number(),
});
export type Budget = z.infer<typeof BudgetSchema>;

export const TaskStatusSchema = z.enum(["todo", "doing", "done"]);
export const TaskPrioritySchema = z.enum(["high", "medium", "low"]);

export const TaskSchema = z.object({
  id: z.string(),
  title: z.string(),
  category: z.string(),
  ownerRole: z.string(),
  durationDays: z.number().min(0),
  dependsOn: z.array(z.string()),
  priority: TaskPrioritySchema,
  /** computed by the engine (computeDueDates), never by a model */
  dueDate: DateStringSchema.optional(),
  status: TaskStatusSchema,
  rationale: z.string(),
  /** optional, additive: task happens on the event day itself (spec 02 §2.4) */
  eventDay: z.boolean().optional(),
});
export type Task = z.infer<typeof TaskSchema>;

export const RiskSourceSchema = z.enum(["rule", "llm", "weather"]);

export const RiskSchema = z.object({
  id: z.string(),
  title: z.string(),
  category: z.string(),
  severity: z.number().int().min(1).max(5),
  likelihood: z.number().int().min(1).max(5),
  mitigation: z.string(),
  source: RiskSourceSchema,
});
export type Risk = z.infer<typeof RiskSchema>;

export const QuantitiesSchema = z.object({
  foodPortions: z.number().int().min(0),
  waterLitres: z.number().int().min(0),
  chairs: z.number().int().min(0),
  tables: z.number().int().min(0),
  volunteers: z.number().int().min(0),
  firstAidKits: z.number().int().min(0),
  dustbins: z.number().int().min(0),
  accessibleSeats: z.number().int().min(0),
  /** the rule used for each quantity ("planning estimate") */
  notes: z.array(z.string()),
});
export type Quantities = z.infer<typeof QuantitiesSchema>;

// ───────────────────────────── review ─────────────────────────────

export const ObjectionSchema = z.object({
  id: z.string(),
  round: z.number().int().min(1),
  /** rule check id (e.g. `schedule.overlap`) or `llm.<topic>` */
  checkId: z.string(),
  severity: SeveritySchema,
  step: StepKindSchema,
  /** optional, additive: short card title */
  title: z.string().optional(),
  /** contains the actual numbers or times */
  evidence: z.string(),
  affectedIds: z.array(z.string()),
  suggestedFix: z.string(),
  source: z.enum(["rule", "llm"]),
  status: z.enum(["open", "fixed", "waived"]),
});
export type Objection = z.infer<typeof ObjectionSchema>;

export const CheckResultSchema = z.object({
  id: z.string(),
  /** English; translated later */
  label: z.string(),
  passed: z.boolean(),
  step: StepKindSchema.optional(),
  severity: SeveritySchema.optional(),
  /** real values when failed */
  evidence: z.string().optional(),
});
export type CheckResult = z.infer<typeof CheckResultSchema>;

export const ReviewSchema = z.object({
  round: z.number().int().min(1),
  /** no blocker and no major objection open */
  passed: z.boolean(),
  healthScore: z.number().int().min(0).max(100),
  objections: z.array(ObjectionSchema),
  checks: z.array(CheckResultSchema),
  /** optional, additive: one-line verdict */
  summary: z.string().optional(),
});
export type Review = z.infer<typeof ReviewSchema>;

// ───────────────────────────── diff ─────────────────────────────

export const ChangeSchema = z.object({
  /** e.g. `schedule.s9.start`, `budget.lines.b1.amount`, `checklist.t13` */
  path: z.string(),
  before: z.unknown(),
  after: z.unknown(),
  reason: z.string(),
  objectionId: z.string().optional(),
});
export type Change = z.infer<typeof ChangeSchema>;

export const DiffSchema = z.object({
  fromVersion: z.number().int(),
  toVersion: z.number().int(),
  changes: z.array(ChangeSchema),
});
export type Diff = z.infer<typeof DiffSchema>;

// ───────────────────────────── replan ─────────────────────────────

export const ReplanChangeSchema = z.object({
  kind: z.enum(["guests", "budget", "date", "vendor_cancel", "custom"]),
  /** guests/budget: number; date: YYYY-MM-DD; vendor_cancel: budget category; custom: text */
  value: z.union([z.number(), z.string()]),
  note: z.string().max(LIMITS.preferencesMax).optional(),
});
export type ReplanChange = z.infer<typeof ReplanChangeSchema>;

// ───────────────────────────── plan ─────────────────────────────

export const PlanStatusSchema = z.enum(["approved", "approved_with_caveats", "infeasible"]);
export type PlanStatus = z.infer<typeof PlanStatusSchema>;

/** An alternative offered for an infeasible plan; `change` lets the UI trigger a replan. */
export const PlanOptionSchema = z.object({
  label: z.string(),
  change: ReplanChangeSchema.optional(),
});
export type PlanOption = z.infer<typeof PlanOptionSchema>;

export const RunMetricsSchema = z.object({
  totalMs: z.number().min(0),
  llmCalls: z.number().int().min(0),
  toolCalls: z.number().int().min(0),
  rounds: z.number().int().min(0),
  modelsUsed: z.array(z.string()),
  fallbacks: z.number().int().min(0),
  cacheHits: z.number().int().min(0),
});
export type RunMetrics = z.infer<typeof RunMetricsSchema>;

/** Translated human-readable text keyed by field path, e.g. `schedule.s1.title`. */
export const PlanTranslationSchema = z.record(z.string(), z.string());
export type PlanTranslation = z.infer<typeof PlanTranslationSchema>;

export const PlanSchema = z.object({
  id: z.string(),
  version: z.number().int().min(1),
  input: EventInputSchema,
  brief: MastermindBriefSchema,
  schedule: z.array(ScheduleItemSchema),
  budget: BudgetSchema,
  checklist: z.array(TaskSchema),
  risks: z.array(RiskSchema),
  quantities: QuantitiesSchema,
  reviews: z.array(ReviewSchema),
  healthScore: z.number().int().min(0).max(100),
  status: PlanStatusSchema,
  options: z.array(PlanOptionSchema).optional(),
  language: LanguageSchema,
  translations: z.partialRecord(LanguageSchema, PlanTranslationSchema).optional(),
  /** ISO 8601 */
  createdAt: z.string(),
  /** optional, additive: v1 → this version */
  diff: DiffSchema.optional(),
  /** optional, additive: from computeDueDates */
  criticalPath: z.array(z.string()).optional(),
  /** optional, additive: the agents put run metrics here; the route copies them into run.completed */
  metrics: RunMetricsSchema.optional(),
});
export type Plan = z.infer<typeof PlanSchema>;

export const ReplanRequestSchema = z.object({
  plan: PlanSchema,
  change: ReplanChangeSchema,
});
export type ReplanRequest = z.infer<typeof ReplanRequestSchema>;

export const ParseRequestSchema = z.object({
  text: z.string().min(1).max(LIMITS.freeTextMax),
  language: LanguageSchema,
});
export type ParseRequest = z.infer<typeof ParseRequestSchema>;

export const ParseResultSchema = z.object({
  input: EventInputSchema.partial(),
  missing: z.array(z.string()),
});
export type ParseResult = z.infer<typeof ParseResultSchema>;

export const TranslateRequestSchema = z.object({
  plan: PlanSchema,
  language: LanguageSchema,
});
export type TranslateRequest = z.infer<typeof TranslateRequestSchema>;

// ───────────────────────────── engine I/O (spec 02 §2) ─────────────────────────────

/** A per-guest cost band for one budget category (₹, planning estimate). */
export const PlaybookBudgetCategorySchema = z.object({
  category: z.string(),
  perGuestMin: z.number().min(0),
  perGuestTypical: z.number().min(0),
  perGuestMax: z.number().min(0),
  priority: z.number().int().min(1).max(5).optional(),
  note: z.string(),
});
export type PlaybookBudgetCategory = z.infer<typeof PlaybookBudgetCategorySchema>;

export const PlaybookScheduleBlockSchema = z.object({
  title: z.string(),
  kind: ScheduleItemKindSchema,
  durationMin: z.number().int().min(1),
  space: z.string().optional(),
  ownerRole: z.string().optional(),
});
export type PlaybookScheduleBlock = z.infer<typeof PlaybookScheduleBlockSchema>;

export const PlaybookTaskSchema = TaskSchema.pick({
  id: true,
  title: true,
  category: true,
  ownerRole: true,
  durationDays: true,
  dependsOn: true,
  priority: true,
  eventDay: true,
});
export type PlaybookTask = z.infer<typeof PlaybookTaskSchema>;

export const PlaybookRiskSchema = RiskSchema.pick({
  title: true,
  category: true,
  severity: true,
  likelihood: true,
  mitigation: true,
});
export type PlaybookRisk = z.infer<typeof PlaybookRiskSchema>;

/**
 * Event playbook (data written by C in lib/knowledge/playbooks/*.json, read by B's engine).
 * Every number is a planning rule of thumb, never an official standard.
 */
export const PlaybookSchema = z.object({
  id: z.string(),
  eventType: z.union([EventTypeSchema, z.literal("generic")]),
  title: z.string(),
  description: z.string().optional(),
  setupMinutes: z.number().int().min(0).default(60),
  teardownMinutes: z.number().int().min(0).default(45),
  bufferMinutes: z.number().int().min(0).default(10),
  /** number of meals for an event at least `minHours` long; pick the largest matching row */
  mealsByDuration: z.array(z.object({ minHours: z.number().min(0), meals: z.number().int().min(0) })),
  scheduleBlocks: z.array(PlaybookScheduleBlockSchema),
  budgetCategories: z.array(PlaybookBudgetCategorySchema),
  /** e.g. 0.05 for 5 % */
  contingencyPct: z.number().min(0).max(1),
  /** which budget category is catering (food checks) */
  cateringCategory: z.string().optional(),
  /** ₹ per food portion, used by check `quantities.match` */
  minCostPerPortion: z.number().min(0).optional(),
  guestsPerVolunteer: z.number().min(1),
  seatedRatio: z.number().min(0).max(1),
  seatsPerTable: z.number().int().min(1),
  waterLitresPerPersonPerHour: z.number().min(0),
  /** e.g. 0.1 for 10 % */
  wastageBuffer: z.number().min(0).default(0.1),
  tasks: z.array(PlaybookTaskSchema),
  risks: z.array(PlaybookRiskSchema),
  permissions: z.array(z.string()),
  /** source notes, e.g. "planning rule of thumb" */
  notes: z.array(z.string()),
});
export type Playbook = z.infer<typeof PlaybookSchema>;

/** The Workhorse's budget proposal, input to allocateBudget. */
export const BudgetProposalSchema = z.object({
  lines: z.array(
    z.object({
      id: z.string(),
      category: z.string(),
      priority: z.number().int().min(1).max(5),
      amount: z.number().int().optional(),
      minAmount: z.number().int().optional(),
      maxAmount: z.number().int().optional(),
      rationale: z.string(),
    }),
  ),
  /** override for contingency share; the engine uses max(5 %, playbook, this) */
  contingencyPct: z.number().min(0).max(1).optional(),
});
export type BudgetProposal = z.infer<typeof BudgetProposalSchema>;

/** Rules for placeSchedule, usually derived from the playbook. */
export const ScheduleRulesSchema = z.object({
  setupMinutes: z.number().int().min(0).default(60),
  teardownMinutes: z.number().int().min(0).default(45),
  bufferMinutes: z.number().int().min(0).default(10),
  /** a meal or break at least every N hours for long events */
  mealEveryHours: z.number().min(1).default(4),
});
export type ScheduleRules = z.infer<typeof ScheduleRulesSchema>;

/** A plan under construction, input to runChecks. */
export const PlanDraftSchema = z.object({
  version: z.number().int().min(1),
  schedule: z.array(ScheduleItemSchema),
  budget: BudgetSchema,
  checklist: z.array(TaskSchema),
  risks: z.array(RiskSchema),
  quantities: QuantitiesSchema,
  brief: MastermindBriefSchema.optional(),
  /** checks that need playbook ranges are skipped when absent */
  playbook: PlaybookSchema.optional(),
  /** YYYY-MM-DD; defaults to the real today; set in tests */
  today: DateStringSchema.optional(),
});
export type PlanDraft = z.infer<typeof PlanDraftSchema>;

// ───────────────────────────── stream events (NDJSON) ─────────────────────────────

export const DraftSectionDataSchema = z.discriminatedUnion("section", [
  z.object({ section: z.literal("schedule"), version: z.number().int(), value: z.array(ScheduleItemSchema) }),
  z.object({ section: z.literal("budget"), version: z.number().int(), value: BudgetSchema }),
  z.object({ section: z.literal("checklist"), version: z.number().int(), value: z.array(TaskSchema) }),
  z.object({ section: z.literal("risks"), version: z.number().int(), value: z.array(RiskSchema) }),
  z.object({ section: z.literal("quantities"), version: z.number().int(), value: QuantitiesSchema }),
]);
export type DraftSectionData = z.infer<typeof DraftSectionDataSchema>;

const base = {
  seq: z.number().int().min(0),
  /** epoch milliseconds */
  ts: z.number(),
  agent: AgentSchema.optional(),
};

export const StreamEventSchema = z.discriminatedUnion("type", [
  z.object({
    ...base,
    type: z.literal("run.started"),
    // 'replay' is additive: spec 02/03 tag recorded runs with it so the UI shows the Replay badge.
    data: z.object({ runId: z.string(), mode: z.enum(["plan", "replan", "replay"]) }),
  }),
  z.object({ ...base, type: z.literal("agent.started"), data: z.object({ task: z.string() }) }),
  z.object({ ...base, type: z.literal("agent.message"), data: z.object({ text: z.string() }) }),
  z.object({ ...base, type: z.literal("step.assigned"), data: z.object({ step: BriefStepSchema }) }),
  z.object({ ...base, type: z.literal("tool.called"), data: z.object({ tool: z.string(), args: z.unknown() }) }),
  z.object({
    ...base,
    type: z.literal("tool.result"),
    data: z.object({ tool: z.string(), ok: z.boolean(), summary: z.string(), ms: z.number().min(0) }),
  }),
  z.object({
    ...base,
    type: z.literal("retrieval.hits"),
    data: z.object({
      query: z.string(),
      hits: z.array(z.object({ id: z.string(), title: z.string(), score: z.number() })),
    }),
  }),
  z.object({ ...base, type: z.literal("draft.section"), data: DraftSectionDataSchema }),
  z.object({ ...base, type: z.literal("review.completed"), data: z.object({ review: ReviewSchema }) }),
  z.object({ ...base, type: z.literal("objection.raised"), data: z.object({ objection: ObjectionSchema }) }),
  z.object({
    ...base,
    type: z.literal("fix.applied"),
    data: z.object({ objectionId: z.string(), change: ChangeSchema }),
  }),
  z.object({
    ...base,
    type: z.literal("plan.version"),
    data: z.object({
      version: z.number().int(),
      healthScore: z.number().int().min(0).max(100),
      diff: DiffSchema.optional(),
    }),
  }),
  z.object({
    ...base,
    type: z.literal("run.completed"),
    data: z.object({ plan: PlanSchema, metrics: RunMetricsSchema }),
  }),
  z.object({
    ...base,
    type: z.literal("run.failed"),
    data: z.object({ code: z.string(), message: z.string(), recoverable: z.boolean() }),
  }),
]);
export type StreamEvent = z.infer<typeof StreamEventSchema>;
export type StreamEventType = StreamEvent["type"];

/** Omit that distributes over the union, so each event keeps its own `data` type. */
export type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

/** What agents pass to ctx.emit: the route assigns `seq` and `ts`. */
export type EmittedEvent = DistributiveOmit<StreamEvent, "seq" | "ts">;

/** Narrow a StreamEvent by its type. */
export type StreamEventOf<T extends StreamEventType> = Extract<StreamEvent, { type: T }>;

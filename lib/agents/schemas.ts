/**
 * Model-facing output schemas (what each prompt asks for). They are deliberately plain:
 * no optional fields (Groq strict mode makes optionals nullable), no min/max/regex (provider
 * JSON-schema support differs). Stricter rules run as semantic checks in structured(), and
 * code maps these outputs onto the shared contract types.
 */
import { z } from "zod";

const StepKind = z.enum(["schedule", "budget", "checklist", "risks"]);
const Severity = z.enum(["blocker", "major", "minor"]);

/** "fixes" lists which objection ids a revision addresses (empty in draft mode). */
const Fixes = z
  .array(z.object({ objectionId: z.string(), what: z.string().describe("one short sentence: what you changed") }))
  .describe("revision mode only: one entry per objection you fixed; empty array in draft mode");

export const MastermindOut = z.object({
  summary: z.string().describe("one or two sentences describing the event plan"),
  objectives: z.array(z.string()),
  constraints: z.array(z.string()),
  assumptions: z.array(z.string()),
  steps: z.array(
    z.object({
      kind: StepKind,
      goal: z.string(),
      constraints: z.array(z.string()),
    }),
  ),
  messages: z.array(z.string()).describe("2 to 4 short lines for the live feed, under 15 words each"),
});
export type MastermindOut = z.infer<typeof MastermindOut>;

export const ScheduleOut = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      day: z.number().int(),
      start: z.string().describe("HH:mm, 24 h"),
      end: z.string().describe("HH:mm, 24 h"),
      title: z.string(),
      kind: z.enum(["setup", "activity", "meal", "break", "ceremony", "teardown"]),
      space: z.string(),
      ownerRole: z.string(),
      notes: z.string(),
      rationale: z.string(),
      fixed: z.boolean().describe("true only for a time the user explicitly requested"),
    }),
  ),
  fixes: Fixes,
  message: z.string().describe("one short line for the live feed"),
});
export type ScheduleOut = z.infer<typeof ScheduleOut>;

export const RisksOut = z.object({
  risks: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      category: z.string(),
      severity: z.number().int().describe("1 (low) to 5 (high)"),
      likelihood: z.number().int().describe("1 (low) to 5 (high)"),
      mitigation: z.string(),
    }),
  ),
  fixes: Fixes,
  message: z.string(),
});
export type RisksOut = z.infer<typeof RisksOut>;

/** Draft mode: the model writes explicit amounts; code sums them. */
export const BudgetDraftOut = z.object({
  lines: z.array(
    z.object({
      id: z.string(),
      category: z.string(),
      amount: z.number().int().describe("whole rupees"),
      priority: z.number().int().describe("1 (nice to have) to 5 (essential)"),
      rationale: z.string(),
    }),
  ),
  contingency: z.number().int().describe("whole rupees kept aside for surprises"),
  fixes: Fixes,
  message: z.string(),
});
export type BudgetDraftOut = z.infer<typeof BudgetDraftOut>;

/** Revision mode: the model sets priorities and bounds; the engine's LP optimiser sets amounts. */
export const BudgetRevisionOut = z.object({
  lines: z.array(
    z.object({
      id: z.string(),
      category: z.string(),
      priority: z.number().int().describe("1 (nice to have) to 5 (essential)"),
      minAmount: z.number().int().describe("whole rupees; 0 means no lower bound of your own"),
      maxAmount: z.number().int().describe("whole rupees; 0 means no upper bound of your own"),
      rationale: z.string(),
    }),
  ),
  contingencyPct: z.number().describe("share kept as contingency, e.g. 0.05; 0 means use the default"),
  fixes: Fixes,
  message: z.string(),
});
export type BudgetRevisionOut = z.infer<typeof BudgetRevisionOut>;

export const ChecklistOut = z.object({
  tasks: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      category: z.string(),
      ownerRole: z.string(),
      durationDays: z.number().describe("working days the task takes; 0 for event-day tasks"),
      dependsOn: z.array(z.string()).describe("ids of tasks that must finish first"),
      priority: z.enum(["high", "medium", "low"]),
      eventDay: z.boolean(),
      rationale: z.string(),
    }),
  ),
  fixes: Fixes,
  message: z.string(),
});
export type ChecklistOut = z.infer<typeof ChecklistOut>;

export const ReviewOut = z.object({
  summary: z.string().describe("one-line verdict, under 20 words"),
  objections: z.array(
    z.object({
      topic: z.string().describe("snake_case topic, e.g. crowd_safety, permissions, food_safety"),
      severity: Severity,
      step: StepKind,
      title: z.string().describe("short card title, under 8 words"),
      evidence: z.string().describe("quotes the exact items, times or amounts"),
      affectedIds: z.array(z.string()),
      suggestedFix: z.string(),
    }),
  ),
});
export type ReviewOut = z.infer<typeof ReviewOut>;

export const TranslateOut = z.object({
  items: z.array(z.object({ id: z.string(), text: z.string() })),
});
export type TranslateOut = z.infer<typeof TranslateOut>;

export const GuardOut = z.object({
  verdict: z.enum(["ok", "nonsense", "injection"]),
  reason: z.string().describe("one short sentence for the user"),
});
export type GuardOut = z.infer<typeof GuardOut>;

export const ReplanOut = z.object({
  steps: z.array(StepKind).describe("steps to redo; copy defaultSteps unless the change is custom"),
  summary: z.string().describe("the plan summary rewritten for the new facts"),
  instructions: z.array(z.object({ step: StepKind, what: z.string().describe("one actionable sentence naming the items or numbers") })),
  message: z.string().describe("one live-feed message, under 40 words"),
});
export type ReplanOut = z.infer<typeof ReplanOut>;

/** Free-text parse. No optional fields (Groq strict mode): "" / 0 / false / "unknown" mean "not said". */
export const ParseOut = z.object({
  eventType: z.enum(["college_fest", "workshop", "birthday", "conference", "wedding", "corporate", "custom", "unknown"]),
  customType: z.string(),
  title: z.string(),
  date: z.string().describe("YYYY-MM-DD or empty"),
  startTime: z.string().describe("HH:mm 24 h or empty"),
  endTime: z.string().describe("HH:mm 24 h or empty"),
  days: z.number(),
  budget: z.number().describe("whole rupees, 0 if not said"),
  guests: z.number(),
  city: z.string(),
  venueType: z.enum(["indoor", "outdoor", "mixed", "unknown"]),
  venueCapacity: z.number(),
  preferences: z.string(),
  accessibility: z.object({
    wheelchairUsers: z.number(),
    hearingSupport: z.boolean(),
    visualSupport: z.boolean(),
    quietRoom: z.boolean(),
    notes: z.string(),
  }),
});
export type ParseOut = z.infer<typeof ParseOut>;

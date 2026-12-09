/** Types for the live event impact and recovery engine. */
import type { Plan, ScheduleItem, Severity } from "@/lib/contracts";

export type ItemStatus = "planned" | "in_progress" | "done" | "delayed" | "blocked" | "cancelled";

export type Incident = {
  /** schedule item id */
  itemId: string;
  kind: "delay" | "cancel";
  /** minutes, for a delay */
  minutes?: number;
  /** current time on the event day, HH:mm */
  now: string;
  note?: string;
};

export type ImpactedItem = { id: string; title: string; space: string; ownerRole: string; reason: string; shiftMin?: number };
export type ImpactedTask = { id: string; title: string; ownerRole: string; reason: string };

export type Impact = {
  incident: Incident;
  target: ScheduleItem;
  items: ImpactedItem[];
  tasks: ImpactedTask[];
  roles: string[];
  /** minutes the last activity of the day would run past the planned close, if nothing is done */
  overrunMin: number;
  /** owner roles booked in two places at once after the delay */
  conflicts: string[];
};

export type OptionKind = "shift" | "compress" | "backup" | "close_gap" | "free_time";
export type Verdict = "approved" | "caveats" | "rejected";

/** A recovery option as built, before the rule checks score it. */
export type OptionDraft = {
  id: OptionKind;
  title: string;
  summary: string;
  schedule: ScheduleItem[];
  budget: Plan["budget"];
  extraCost: number;
  costNote?: string;
  /** constraints the option breaks outright (it is then rejected) */
  hardViolations: string[];
};

/** A draft plus what validation found. */
export type RecoveryOption = OptionDraft & {
  /** minutes the day now ends later than planned (0 or more) */
  endDelayMin: number;
  itemsMoved: number;
  /** extra minutes the incident item overlaps programme items in other spaces (meals and breaks) */
  guestClashMin: number;
  healthBefore: number;
  healthAfter: number;
  newIssues: { checkId: string; severity: Severity; evidence: string }[];
  verdict: Verdict;
  roles: string[];
  recommended: boolean;
};

export type RecoveryResult = { impact: Impact; options: RecoveryOption[] };

export type Notice = { role: string; lines: string[] };

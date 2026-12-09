import { create } from "zustand";
import type {
  BriefStep,
  Budget,
  Change,
  Objection,
  Plan,
  Quantities,
  Review,
  Risk,
  RunMetrics,
  ScheduleItem,
  StreamEvent,
  Task,
} from "@/lib/contracts";
import type { DictKey } from "@/lib/i18n/en";
import type { AgentKey } from "./tokens";

export type { AgentKey };
export type AgentState = "idle" | "active" | "done";
export type RunStatus = "idle" | "running" | "completed" | "failed" | "cancelled";
/** live: real API · mock: NEXT_PUBLIC_USE_MOCKS · fallback: API unreachable, recorded demo shown */
export type RunSource = "live" | "mock" | "fallback";

export type Narration = { key: DictKey; params?: Record<string, string | number>; n: number };
export type TrackedObjection = Objection & { fixes: Change[]; fixedRound?: number };

export type RunState = {
  status: RunStatus;
  mode: "plan" | "replan" | "replay" | null;
  source: RunSource | null;
  runId: string | null;
  lastSeq: number;
  events: StreamEvent[];
  agents: Record<AgentKey, AgentState>;
  activeAgent: AgentKey | null;
  steps: BriefStep[];
  draft: {
    version: number;
    schedule?: ScheduleItem[];
    budget?: Budget;
    checklist?: Task[];
    risks?: Risk[];
    quantities?: Quantities;
  };
  objections: TrackedObjection[];
  reviews: Review[];
  /** health score per plan version, in order */
  health: { version: number; score: number }[];
  /** the review round currently running or last completed (0 before the first review) */
  round: number;
  /** the Devil's Advocate sent work back and the Workhorse has not finished fixing */
  sendingBack: boolean;
  plan: Plan | null;
  metrics: RunMetrics | null;
  error: { code: string; message: string; recoverable: boolean } | null;
  startedAt: number | null;
  finishedAt: number | null;
  narration: Narration | null;
};

export const initialRunState: RunState = {
  status: "idle",
  mode: null,
  source: null,
  runId: null,
  lastSeq: -1,
  events: [],
  agents: { mastermind: "idle", workhorse: "idle", devils_advocate: "idle" },
  activeAgent: null,
  steps: [],
  draft: { version: 0 },
  objections: [],
  reviews: [],
  health: [],
  round: 0,
  sendingBack: false,
  plan: null,
  metrics: null,
  error: null,
  startedAt: null,
  finishedAt: null,
  narration: null,
};

const AGENTS: AgentKey[] = ["mastermind", "workhorse", "devils_advocate"];
const isAgentKey = (a: unknown): a is AgentKey => AGENTS.includes(a as AgentKey);
const severityRank = { blocker: 0, major: 1, minor: 2 } as const;

function narrate(s: RunState, key: DictKey, params?: Narration["params"]): Narration {
  return { key, params, n: (s.narration?.n ?? 0) + 1 };
}

/** Pure reducer: folds one stream event into the run state. Ignores duplicate/out-of-order seq. */
export function reduceRun(s: RunState, e: StreamEvent): RunState {
  if (e.seq <= s.lastSeq) return s;
  const next: RunState = { ...s, lastSeq: e.seq, events: [...s.events, e] };

  switch (e.type) {
    case "run.started":
      return { ...next, status: "running", mode: e.data.mode, runId: e.data.runId, narration: narrate(s, "live.started") };

    case "agent.started": {
      if (!isAgentKey(e.agent)) return next;
      const agents = { ...next.agents };
      for (const a of AGENTS) if (agents[a] === "active") agents[a] = "done";
      agents[e.agent] = "active";
      let round = next.round;
      let key: DictKey = "live.mastermind";
      if (e.agent === "devils_advocate") {
        round = next.reviews.length + 1;
        key = "live.devil";
      } else if (e.agent === "workhorse") {
        key = next.sendingBack ? "live.workhorseFix" : "live.workhorse";
      }
      return { ...next, agents, activeAgent: e.agent, round, narration: narrate(s, key) };
    }

    case "step.assigned":
      return next.steps.some((x) => x.id === e.data.step.id) ? next : { ...next, steps: [...next.steps, e.data.step] };

    case "draft.section": {
      const d = e.data;
      return { ...next, draft: { ...next.draft, version: Math.max(next.draft.version, d.version), [d.section]: d.value } };
    }

    case "objection.raised": {
      const o = e.data.objection;
      const existing = next.objections.find((x) => x.id === o.id);
      const objections = existing
        ? next.objections.map((x) => (x.id === o.id ? { ...x, ...o, fixes: x.fixes } : x))
        : [...next.objections, { ...o, fixes: [] }];
      return { ...next, objections };
    }

    case "fix.applied": {
      const objections = next.objections.map((o) =>
        o.id === e.data.objectionId ? { ...o, status: "fixed" as const, fixedRound: next.round + 1, fixes: [...o.fixes, e.data.change] } : o,
      );
      return { ...next, objections };
    }

    case "review.completed": {
      const r = e.data.review;
      const reviews = [...next.reviews.filter((x) => x.round !== r.round), r].sort((a, b) => a.round - b.round);
      const sentBack = r.objections.filter((o) => o.status === "open" && o.severity !== "minor").length;
      return {
        ...next,
        reviews,
        round: r.round,
        sendingBack: !r.passed && sentBack > 0,
        narration: narrate(s, !r.passed && sentBack > 0 ? "live.objections" : "live.clean", { n: sentBack }),
      };
    }

    case "plan.version": {
      const health = [...next.health.filter((h) => h.version !== e.data.version), { version: e.data.version, score: e.data.healthScore }];
      return { ...next, health };
    }

    case "run.completed": {
      const plan = e.data.plan;
      const key: DictKey = plan.status === "approved" ? "live.approved" : plan.status === "approved_with_caveats" ? "live.caveats" : "live.infeasible";
      // Objection statuses from the final plan's reviews are authoritative.
      const finalStatus = new Map(plan.reviews.flatMap((r) => r.objections.map((o) => [o.id, o.status] as const)));
      const objections = next.objections.map((o) => {
        const st = finalStatus.get(o.id);
        return st && st !== o.status ? { ...o, status: st } : o;
      });
      const health = next.health.some((h) => h.version === plan.version) ? next.health : [...next.health, { version: plan.version, score: plan.healthScore }];
      return {
        ...next,
        status: "completed",
        plan,
        metrics: e.data.metrics,
        objections,
        health,
        sendingBack: false,
        agents: { mastermind: "done", workhorse: "done", devils_advocate: "done" },
        activeAgent: null,
        narration: narrate(s, key, { score: plan.healthScore }),
      };
    }

    case "run.failed":
      return {
        ...next,
        status: "failed",
        error: { code: e.data.code, message: e.data.message, recoverable: e.data.recoverable },
        activeAgent: null,
        narration: narrate(s, "live.failed"),
      };

    default:
      return next;
  }
}

/** Objections ordered for display: open first, then by severity, then by round. */
export function sortedObjections(list: TrackedObjection[]): TrackedObjection[] {
  return [...list].sort(
    (a, b) =>
      Number(a.status !== "open") - Number(b.status !== "open") ||
      severityRank[a.severity] - severityRank[b.severity] ||
      a.round - b.round,
  );
}

type RunActions = {
  start: (source: RunSource) => void;
  apply: (e: StreamEvent) => void;
  fail: (error: RunState["error"]) => void;
  cancel: () => void;
  reset: () => void;
  /** Merges translations fetched after the run (language switch) into the finished plan. */
  mergeTranslations: (tr: NonNullable<Plan["translations"]>) => void;
};

export const useRunStore = create<RunState & RunActions>()((set, get) => ({
  ...initialRunState,
  start: (source) => set({ ...initialRunState, status: "running", source, startedAt: Date.now() }),
  apply: (e) => {
    const s = get();
    const next = reduceRun(s, e);
    if (next === s) return;
    const terminal = next.status === "completed" || next.status === "failed";
    set(terminal && !s.finishedAt ? { ...next, finishedAt: Date.now() } : next);
  },
  fail: (error) => set({ status: "failed", error, activeAgent: null, finishedAt: Date.now(), narration: narrate(get(), "live.failed") }),
  cancel: () => set({ status: "cancelled", activeAgent: null, finishedAt: Date.now() }),
  reset: () => set({ ...initialRunState }),
  mergeTranslations: (tr) => set((st) => (st.plan ? { plan: { ...st.plan, translations: { ...(st.plan.translations ?? {}), ...tr } } } : {})),
}));

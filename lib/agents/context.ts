/**
 * Run context passed to every node through `config.configurable` (spec 03 §3): emit, signal,
 * metrics, today and the round limit. Plus small helpers for the events nodes emit.
 */
import type { LangGraphRunnableConfig } from "@langchain/langgraph";
import type { Agent, EmittedEvent } from "@/lib/contracts";
import type { RunMetricsCollector } from "@/lib/llm/metrics";
import type { StructuredOptions } from "@/lib/llm/structured";

export type AgentCtx = {
  emit: (e: EmittedEvent) => void;
  signal: AbortSignal;
  metrics: RunMetricsCollector;
  /** YYYY-MM-DD in IST; fixed in tests */
  today: string;
  maxRounds: number;
};

/** Reads the run context from a node's LangGraph config; throws if a field is missing. */
export function ctxOf(config: LangGraphRunnableConfig | undefined): AgentCtx {
  const c = config?.configurable as Partial<AgentCtx> | undefined;
  if (!c?.emit || !c.signal || !c.metrics || !c.today || !c.maxRounds) {
    throw new Error("Agent graph invoked without its run context");
  }
  return c as AgentCtx;
}

/** Throws an AbortError when the run's signal has fired (called between model calls). */
export function throwIfAborted(ctx: AgentCtx): void {
  if (ctx.signal.aborted) throw ctx.signal.reason ?? new Error("aborted");
}

/** Longest agent.message text; longer lines are cut with an ellipsis (fits one chat bubble line, spec 04 UI). */
const MAX_MESSAGE_CHARS = 180;

/** One short user-facing line (no hidden reasoning). */
export function say(ctx: AgentCtx, agent: Agent, text: string): void {
  const t = text.replace(/\s+/g, " ").trim();
  if (!t) return;
  ctx.emit({ type: "agent.message", agent, data: { text: t.length > MAX_MESSAGE_CHARS ? `${t.slice(0, MAX_MESSAGE_CHARS - 3)}…` : t } });
}

/** Emits agent.started with the task the agent is working on. */
export function started(ctx: AgentCtx, agent: Agent, task: string): void {
  ctx.emit({ type: "agent.started", agent, data: { task } });
}

/** Runs a deterministic engine tool with tool.called / tool.result events and a tool-call count. */
export function runTool<T>(
  ctx: AgentCtx,
  agent: Agent,
  tool: string,
  args: unknown,
  fn: () => T,
  summarize: (r: T) => string,
): T {
  ctx.emit({ type: "tool.called", agent, data: { tool, args } });
  const t0 = performance.now();
  ctx.metrics.recordTool();
  try {
    const r = fn();
    ctx.emit({ type: "tool.result", agent, data: { tool, ok: true, summary: summarize(r), ms: Math.round(performance.now() - t0) } });
    return r;
  } catch (e) {
    ctx.emit({ type: "tool.result", agent, data: { tool, ok: false, summary: "The tool failed.", ms: Math.round(performance.now() - t0) } });
    throw e;
  }
}

/** Async variant of runTool, for tools that call the network (weather). */
export async function runToolAsync<T>(
  ctx: AgentCtx,
  agent: Agent,
  tool: string,
  args: unknown,
  fn: () => Promise<T>,
  summarize: (r: T) => string,
): Promise<T> {
  ctx.emit({ type: "tool.called", agent, data: { tool, args } });
  const t0 = performance.now();
  ctx.metrics.recordTool();
  try {
    const r = await fn();
    ctx.emit({ type: "tool.result", agent, data: { tool, ok: true, summary: summarize(r), ms: Math.round(performance.now() - t0) } });
    return r;
  } catch (e) {
    ctx.emit({ type: "tool.result", agent, data: { tool, ok: false, summary: "The tool failed.", ms: Math.round(performance.now() - t0) } });
    throw e;
  }
}

/** structured() options for a node: signal, metrics and a feed line when a provider falls back. */
export function llmOpts<T>(ctx: AgentCtx, agent: Agent, name: string, extra: Partial<StructuredOptions<T>> = {}): StructuredOptions<T> {
  const label = (p: string) => (p === "gemini" ? "Gemini" : "Groq");
  return {
    name,
    signal: ctx.signal,
    metrics: ctx.metrics,
    onFallback: ({ from, to, reason, detail }) => {
      // server log: safe detail only (error class, status, provider error code or schema issues)
      console.warn(`[llm] ${name}: ${from} → ${to} (${reason}${detail ? `: ${detail.slice(0, 300)}` : ""})`);
      say(ctx, agent, reason === "unconfigured" ? `${label(from)} is not configured; using ${label(to)}.` : `${label(from)} did not answer well; switching to ${label(to)}.`);
    },
    ...extra,
  };
}

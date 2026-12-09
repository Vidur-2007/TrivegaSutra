/** Per-run metrics (spec 03 §2): model ids, latency, tokens, fallbacks, cache hits. */
import type { RunMetrics } from "@/lib/contracts";

export type CallRecord = {
  role: string;
  name: string;
  model: string;
  ms: number;
  ok: boolean;
  attempt: number;
  inputTokens?: number;
  outputTokens?: number;
};

export class RunMetricsCollector {
  readonly startedAt = Date.now();
  llmCalls = 0;
  toolCalls = 0;
  fallbacks = 0;
  cacheHits = 0;
  readonly models = new Set<string>();
  readonly calls: CallRecord[] = [];

  recordCall(rec: CallRecord) {
    this.llmCalls += 1;
    if (rec.ok) this.models.add(rec.model);
    this.calls.push(rec);
  }

  recordTool() {
    this.toolCalls += 1;
  }

  snapshot(rounds: number): RunMetrics {
    return {
      totalMs: Date.now() - this.startedAt,
      llmCalls: this.llmCalls,
      toolCalls: this.toolCalls,
      rounds,
      modelsUsed: [...this.models],
      fallbacks: this.fallbacks,
      cacheHits: this.cacheHits,
    };
  }
}

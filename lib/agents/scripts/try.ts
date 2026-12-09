/**
 * Local runner: runs a sample through the real graph and prints the events in colour.
 *   npx tsx --conditions=react-server lib/agents/scripts/try.ts [--sample college_fest|workshop|birthday]
 *        [--lang en|hi|te] [--guests N] [--budget N] [--prefs "text"] [--date YYYY-MM-DD] [--save file.json]
 *        [--case S1|E1…E9]   (a golden case from lib/agents/eval/golden.json, checked against its expectations)
 * Loads keys and MODEL_* ids from .env.local, then .env (like Next.js; never prints them).
 * `--conditions=react-server` lets the `server-only` marker load outside Next.js.
 */
import { config } from "dotenv";
import { writeFileSync } from "node:fs";
import { makeSampleInputs, StreamEventSchema, type EmittedEvent, type EventInput, type Language } from "@/lib/contracts";
import { caseInput, checkOutcome, findCase, type Outcome } from "@/lib/agents/eval/cases";

// dotenv never overrides a value that is already set, so .env.local wins over .env
config({ path: ".env.local", quiet: true });
config({ path: ".env", quiet: true });

const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
};

const C = {
  reset: "\x1b[0m",
  dim: "\x1b[2m",
  bold: "\x1b[1m",
  mastermind: "\x1b[35m",
  workhorse: "\x1b[36m",
  devils_advocate: "\x1b[31m",
  translator: "\x1b[34m",
  system: "\x1b[90m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
} as const;

function line(e: EmittedEvent, t: number): string {
  const who = e.agent ?? "system";
  const col = C[who as keyof typeof C] ?? "";
  const at = `${C.dim}${(t / 1000).toFixed(1).padStart(5)}s${C.reset}`;
  const tag = `${col}${who.padEnd(15)}${C.reset}`;
  switch (e.type) {
    case "run.started":
      return `${at} ${tag} ${C.bold}run ${e.data.runId} (${e.data.mode})${C.reset}`;
    case "agent.started":
      return `${at} ${tag} ${C.bold}▶ ${e.data.task}${C.reset}`;
    case "agent.message":
      return `${at} ${tag} ${e.data.text}`;
    case "step.assigned":
      return `${at} ${tag} → step ${e.data.step.kind}: ${e.data.step.goal}`;
    case "retrieval.hits":
      return `${at} ${tag} ${C.dim}retrieved ${e.data.hits.map((h) => h.title).join(" · ")}${C.reset}`;
    case "tool.called":
      return `${at} ${tag} ${C.dim}⚙ ${e.data.tool}${C.reset}`;
    case "tool.result":
      return `${at} ${tag} ${C.dim}⚙ ${e.data.tool} ${e.data.ok ? "ok" : "FAILED"} (${e.data.ms} ms): ${e.data.summary}${C.reset}`;
    case "draft.section": {
      const v = e.data.value as unknown;
      const n = Array.isArray(v) ? `${v.length} items` : e.data.section === "budget" ? `total ₹${(v as { total: number }).total}` : "";
      return `${at} ${tag} ✎ ${e.data.section} v${e.data.version} ${n}`;
    }
    case "objection.raised": {
      const o = e.data.objection;
      return `${at} ${tag} ${C.devils_advocate}✖ [${o.severity}] ${o.title ?? o.checkId} (${o.source}, ${o.id})${C.reset}\n${" ".repeat(23)}${C.dim}${o.evidence}${C.reset}`;
    }
    case "fix.applied":
      return `${at} ${tag} ${C.green}✔ fix for ${e.data.objectionId}: ${e.data.change.path} ${JSON.stringify(e.data.change.before)} → ${JSON.stringify(e.data.change.after)}${C.reset}`;
    case "review.completed":
      return `${at} ${tag} ${C.bold}review round ${e.data.review.round}: ${e.data.review.passed ? `${C.green}passed` : `${C.yellow}sent back`}${C.reset} · health ${e.data.review.healthScore}`;
    case "plan.version":
      return `${at} ${tag} plan v${e.data.version} · health ${e.data.healthScore}${e.data.diff ? ` · ${e.data.diff.changes.length} changes` : ""}`;
    default:
      return `${at} ${tag} ${e.type}`;
  }
}

function verdict(id: string | undefined, out: Outcome) {
  if (!id) return;
  const fails = checkOutcome(findCase(id), out);
  console.log(fails.length ? `${C.devils_advocate}${id} FAIL${C.reset}\n  - ${fails.join("\n  - ")}` : `${C.green}${id} PASS${C.reset}`);
  if (fails.length) process.exitCode = 1;
}

async function main() {
  const gc = arg("case") ? findCase(arg("case")!) : null;
  for (const [k, v] of Object.entries(gc?.env ?? {})) process.env[k] = v;
  // imported after dotenv so the env is set before the clients read it
  const { runPlanGraph } = await import("@/lib/agents/graph");
  const { anyProviderConfigured } = await import("@/lib/llm/env");
  if (!anyProviderConfigured()) {
    console.error("No AI provider configured. Put GEMINI_API_KEY and/or GROQ_API_KEY and the MODEL_* ids in .env.local or .env (see .env.example).");
    process.exit(2);
  }

  if (gc?.parse) {
    const { parseEventText } = await import("@/lib/agents/parse");
    const t = Date.now();
    const result = await parseEventText(gc.parse.text, gc.parse.language);
    console.log(`${gc.id} ${gc.name}\n${gc.parse.text}\n→ ${JSON.stringify(result, null, 1)}`);
    verdict(gc.id, { kind: "parse", result, ms: Date.now() - t });
    return;
  }

  const sample = (arg("sample") ?? "college_fest") as keyof ReturnType<typeof makeSampleInputs>;
  const input: EventInput = gc ? caseInput(gc) : { ...makeSampleInputs()[sample] };
  if (gc) console.log(`${C.bold}${gc.id} ${gc.name}${C.reset}`);
  if (arg("lang")) input.language = arg("lang") as Language;
  if (arg("guests")) input.guests = Number(arg("guests"));
  if (arg("budget")) input.budget = Number(arg("budget"));
  if (arg("prefs") !== undefined) input.preferences = arg("prefs");
  if (arg("date")) input.date = arg("date")!;

  const t0 = Date.now();
  const events: EmittedEvent[] = [];
  let invalid = 0;
  const emit = (e: EmittedEvent) => {
    events.push(e);
    if (!StreamEventSchema.safeParse({ ...e, seq: events.length, ts: Date.now() }).success) {
      invalid += 1;
      console.log(`${C.yellow}! invalid event ${e.type}${C.reset}`);
    }
    console.log(line(e, Date.now() - t0));
  };

  try {
    const plan = await runPlanGraph(input, { emit, signal: AbortSignal.timeout(240_000) });
    const m = plan.metrics;
    console.log(`\n${C.bold}${plan.status.toUpperCase()}${C.reset} · health ${plan.reviews.map((r) => r.healthScore).join(" → ")} · ${plan.schedule.length} slots, ${plan.budget.lines.length} budget lines (total ₹${plan.budget.total}), ${plan.checklist.length} tasks, ${plan.risks.length} risks`);
    if (m) console.log(`${(m.totalMs / 1000).toFixed(1)} s · ${m.llmCalls} LLM calls · ${m.toolCalls} tool calls · ${m.rounds} rounds · fallbacks ${m.fallbacks} · models ${m.modelsUsed.join(", ")}`);
    if (plan.options?.length) console.log(`options: ${plan.options.map((o) => o.label).join(" | ")}`);
    console.log(`events: ${events.length}, invalid: ${invalid}`);
    if (arg("save")) writeFileSync(arg("save")!, JSON.stringify({ input, events, plan }, null, 2));
    verdict(gc?.id, { kind: "plan", plan, ms: Date.now() - t0 });
  } catch (e) {
    const err = e as { code?: string; safeMessage?: string; detail?: string; message?: string };
    console.log(`\n${C.devils_advocate}FAILED${C.reset} ${err.code ?? ""}: ${err.safeMessage ?? err.message}${err.detail ? ` (${err.detail})` : ""}`);
    if (arg("save")) writeFileSync(arg("save")!, JSON.stringify({ input, events, failed: err.code ?? "error" }, null, 2));
    if (!gc) process.exitCode = 1;
    verdict(gc?.id, { kind: "error", code: err.code ?? "error", message: err.safeMessage ?? "", ms: Date.now() - t0 });
  }
}

void main();

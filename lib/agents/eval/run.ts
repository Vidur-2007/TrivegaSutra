/**
 * Evaluation (spec 03 §8): runs every golden case through the real agents (concurrency 2), checks
 * each against its expectations, and writes lib/agents/eval/REPORT.md with the date, models and
 * commit hash. README numbers come only from this report.
 *
 *   npx tsx --conditions=react-server lib/agents/eval/run.ts [--only S1,E1] [--concurrency 1] [--pause 30]
 *
 * --pause N waits N seconds after each plan case, for keys whose per-minute limits are the bottleneck.
 *
 * Concurrency defaults to 2 (spec). On free-tier keys use 1: two parallel runs exceed the
 * per-minute limits (Gemini fast requests per minute, Groq tokens per minute).
 *
 * Cases with an `env` override (E8: empty Groq key) change process-wide settings, so they run
 * alone after the others.
 */
import { config } from "dotenv";
import { execSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { caseInput, checkOutcome, GOLDEN, type GoldenCase, type Outcome } from "./cases";
import { errorFields } from "../errors";

config({ path: ".env.local", quiet: true });
config({ path: ".env", quiet: true });

type Row = { c: GoldenCase; out: Outcome; fails: string[] };

const PAUSE_MS = process.argv.includes("--pause") ? Math.max(0, Number(process.argv[process.argv.indexOf("--pause") + 1]) || 0) * 1000 : 0;

async function runCase(c: GoldenCase): Promise<Row> {
  const { runPlan, parseRequest } = await import("@/lib/agents");
  const t0 = Date.now();
  let out: Outcome;
  try {
    if (c.parse) out = { kind: "parse", result: await parseRequest(c.parse.text, c.parse.language), ms: Date.now() - t0 };
    else out = { kind: "plan", plan: await runPlan(caseInput(c), { emit: () => {}, signal: AbortSignal.timeout(240_000) }), ms: Date.now() - t0 };
  } catch (e) {
    const err = errorFields(e);
    const msg = `${err.safeMessage ?? err.message ?? ""}${err.detail ? ` (${err.detail})` : ""}`;
    out = { kind: "error", code: err.code ?? "error", message: msg, ms: Date.now() - t0 };
  }
  const fails = checkOutcome(c, out);
  if (PAUSE_MS && out.kind === "plan") await new Promise((r) => setTimeout(r, PAUSE_MS));
  console.log(`${fails.length ? "FAIL" : "pass"} ${c.id.padEnd(5)} ${(out.ms / 1000).toFixed(1).padStart(5)} s  ${c.name}${fails.length ? `\n      - ${fails.join("\n      - ")}` : ""}`);
  return { c, out, fails };
}

async function pool<T, R>(items: T[], n: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]);
      }
    }),
  );
  return out;
}

const sh = (cmd: string) => {
  try {
    return execSync(cmd, { encoding: "utf8" }).trim();
  } catch {
    // not a git checkout (or git missing): the report still prints, with "unknown" for this field
    return "unknown";
  }
};

function report(rows: Row[], startedAt: Date, wallMs: number, concurrency: number): string {
  const models = ["MODEL_GEMINI_SMART", "MODEL_GEMINI_FAST", "MODEL_GROQ_WORKER", "MODEL_GROQ_FAST", "MODEL_GEMINI_EMBED"]
    .map((k) => `${k}=${process.env[k]?.trim() || "(unset)"}`)
    .join(", ");
  const plans = rows.flatMap((r) => (r.out.kind === "plan" ? [{ r, p: r.out.plan }] : []));
  const lat = plans.map(({ p }) => (p.metrics?.totalMs ?? 0) / 1000).sort((a, b) => a - b);
  const median = lat.length ? lat[Math.floor(lat.length / 2)] : 0;
  const passed = rows.filter((r) => r.fails.length === 0).length;
  const caught = plans.reduce((s, { p }) => s + (p.reviews[0]?.objections.length ?? 0), 0);
  const fixedLater = plans.filter(({ p }) => p.reviews.length > 1 && (p.reviews.at(-1)!.healthScore > p.reviews[0].healthScore)).length;

  const table = rows.map(({ c, out, fails }) => {
    const base = `| ${c.id} | ${c.name} | ${fails.length ? "**fail**" : "pass"} |`;
    if (out.kind === "error") return `${base} stopped: \`${out.code}\` | – | – | – | ${(out.ms / 1000).toFixed(1)} s | – |`;
    if (out.kind === "parse") return `${base} parsed ${Object.keys(out.result.input).length} fields, missing ${out.result.missing.length} | – | – | – | ${(out.ms / 1000).toFixed(1)} s | – |`;
    const p = out.plan;
    const m = p.metrics;
    return `${base} ${p.status} | ${m?.rounds ?? p.reviews.length} | ${p.reviews[0]?.objections.length ?? 0} | ${p.reviews.map((r) => r.healthScore).join(" → ")} | ${((m?.totalMs ?? out.ms) / 1000).toFixed(1)} s | ${m?.fallbacks ?? 0} |`;
  });
  const failures = rows
    .filter((r) => r.fails.length)
    .map((r) => `- **${r.c.id}**: ${r.fails.join("; ")}${r.out.kind === "error" && !r.c.expect.error ? ` — ${r.out.message}` : ""}`);

  return [
    "# Agent evaluation report",
    "",
    `- Date: ${startedAt.toISOString()} (run took ${(wallMs / 1000).toFixed(0)} s, concurrency ${concurrency}${PAUSE_MS ? `, ${PAUSE_MS / 1000} s pause after each plan` : ""})`,
    `- Commit: \`${sh("git rev-parse --short HEAD")}\``,
    `- Models: ${models}`,
    `- Cases: ${rows.length} (3 samples + E1–E9, lib/agents/eval/golden.json); passed **${passed}/${rows.length}**`,
    "",
    "## Results",
    "",
    "| Case | Input | Result | Status | Rounds | Objections in round 1 | Health v1 → final | Latency | Fallbacks |",
    "|---|---|---|---|---|---|---|---|---|",
    ...table,
    "",
    "## Summary",
    "",
    `- Plans produced: ${plans.length}; median latency ${median.toFixed(1)} s, slowest ${(lat.at(-1) ?? 0).toFixed(1)} s.`,
    `- Objections raised in round 1 across all plans: ${caught}; plans whose health rose after a revision: ${fixedLater}.`,
    `- Fallbacks to the second provider: ${plans.reduce((s, { p }) => s + (p.metrics?.fallbacks ?? 0), 0)} (free-tier limits: the Gemini smart model's daily quota, Groq tokens per minute).`,
    "",
    "## Failures",
    "",
    ...(failures.length ? failures : ["None."]),
    "",
    "Checks per plan: no blocker rule fails in the final review, budget lines + contingency equal the total, schedule, budget, checklist and risks non-empty, plus each case's own expectation (status, options, mentions, accessibility checks, fallbacks, parsed fields).",
    "",
  ].join("\n");
}

async function main() {
  const only = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1].split(",") : null;
  const cases = GOLDEN.filter((c) => !only || only.includes(c.id));
  const startedAt = new Date();
  const t0 = Date.now();
  const normal = cases.filter((c) => !c.env);
  const concurrency = process.argv.includes("--concurrency") ? Math.max(1, Number(process.argv[process.argv.indexOf("--concurrency") + 1]) || 2) : 2;
  const rows = await pool(normal, concurrency, runCase);
  for (const c of cases.filter((x) => x.env)) {
    const saved = Object.fromEntries(Object.keys(c.env!).map((k) => [k, process.env[k]]));
    Object.assign(process.env, c.env);
    try {
      rows.push(await runCase(c));
    } finally {
      for (const [k, v] of Object.entries(saved)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
  }
  const ordered = cases.map((c) => rows.find((r) => r.c.id === c.id)!);
  const md = report(ordered, startedAt, Date.now() - t0, concurrency);
  if (!only) writeFileSync(join(process.cwd(), "lib/agents/eval/REPORT.md"), md);
  console.log(`\n${ordered.filter((r) => !r.fails.length).length}/${ordered.length} passed${only ? " (partial run: REPORT.md not written)" : " → lib/agents/eval/REPORT.md"}`);
}

void main();

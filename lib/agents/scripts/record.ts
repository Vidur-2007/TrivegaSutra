/**
 * Records real runs for replay (spec 03 §6): runs a sample through the live graph and saves
 * lib/agents/recordings/<name>.json = { name, recordedAt, input, events: [{ t, event }], plan }.
 * Each file must stay under 300 KB. Only a run that finished with a plan is saved.
 *
 *   npx tsx --conditions=react-server lib/agents/scripts/record.ts hero        (college_fest sample)
 *   npx tsx --conditions=react-server lib/agents/scripts/record.ts workshop
 */
import { config } from "dotenv";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { makeSampleInputs, PlanSchema, StreamEventSchema, type EmittedEvent } from "@/lib/contracts";
import { errorFields } from "@/lib/agents/errors";

config({ path: ".env.local", quiet: true });
config({ path: ".env", quiet: true });

const SAMPLES = { hero: "college_fest", workshop: "workshop", birthday: "birthday" } as const;
const MAX_BYTES = 300 * 1024;

async function main() {
  const name = (process.argv[2] ?? "hero") as keyof typeof SAMPLES;
  if (!(name in SAMPLES)) throw new Error(`Unknown recording ${name}; use ${Object.keys(SAMPLES).join(", ")}`);
  const { runPlanGraph } = await import("@/lib/agents/graph");
  const input = makeSampleInputs()[SAMPLES[name]];
  const t0 = Date.now();
  const events: { t: number; event: EmittedEvent }[] = [];
  const plan = await runPlanGraph(input, {
    emit: (event) => {
      events.push({ t: Date.now() - t0, event });
      process.stdout.write(".");
    },
    signal: AbortSignal.timeout(240_000),
  });
  const invalid = events.filter((e, i) => !StreamEventSchema.safeParse({ ...e.event, seq: i, ts: t0 + e.t }).success).length;
  if (invalid || !PlanSchema.safeParse(plan).success) throw new Error(`Not saved: ${invalid} invalid events or an invalid plan`);
  const json = JSON.stringify({ name, recordedAt: new Date().toISOString(), input, events, plan });
  if (json.length > MAX_BYTES) throw new Error(`Not saved: ${(json.length / 1024).toFixed(0)} KB is over 300 KB`);
  writeFileSync(join(process.cwd(), "lib/agents/recordings", `${name}.json`), json);
  const m = plan.metrics;
  console.log(
    `\n${name}: ${plan.status}, health ${plan.reviews.map((r) => r.healthScore).join(" → ")}, ${events.length} events, ` +
      `${((m?.totalMs ?? 0) / 1000).toFixed(1)} s, ${m?.rounds} rounds, models ${m?.modelsUsed.join(", ")}, ${(json.length / 1024).toFixed(0)} KB`,
  );
}

main().catch((caught: unknown) => {
  const e = errorFields(caught);
  console.error(`\nFAILED ${e.code ?? ""}: ${e.safeMessage ?? e.message}`);
  process.exitCode = 1;
});

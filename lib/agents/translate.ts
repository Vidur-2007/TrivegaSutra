/**
 * translatePlan (spec 03 §3.6): only human-readable text goes to the model, keyed by field path
 * (e.g. `schedule.s1.title`). Ids, numbers, times and amounts are never sent as fields. Every
 * returned key is checked, and every number in the English must appear unchanged in the
 * translation; otherwise that field stays in English.
 */
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import type { Language, Plan, PlanTranslation } from "@/lib/contracts";
import { structured, type StructuredOptions } from "@/lib/llm/structured";
import { renderPrompt } from "./prompts";
import { TranslateOut } from "./schemas";

const LANGUAGE_NAME: Record<Exclude<Language, "en">, string> = { hi: "Hindi (हिन्दी)", te: "Telugu (తెలుగు)" };
const BATCH = 60;

/** Field path → English text for every human-readable field of the plan. */
export function translatableFields(plan: Plan): Record<string, string> {
  const out: Record<string, string> = {};
  const put = (key: string, v: string | undefined) => {
    if (v && v.trim()) out[key] = v;
  };
  const b = plan.brief;
  put("brief.summary", b.summary);
  b.objectives.forEach((t, i) => put(`brief.objectives.${i}`, t));
  b.constraints.forEach((t, i) => put(`brief.constraints.${i}`, t));
  b.assumptions.forEach((t, i) => put(`brief.assumptions.${i}`, t));
  b.steps.forEach((s) => put(`brief.steps.${s.id}.goal`, s.goal));
  for (const s of plan.schedule) {
    put(`schedule.${s.id}.title`, s.title);
    put(`schedule.${s.id}.space`, s.space);
    put(`schedule.${s.id}.ownerRole`, s.ownerRole);
    put(`schedule.${s.id}.notes`, s.notes);
    put(`schedule.${s.id}.rationale`, s.rationale);
  }
  for (const l of plan.budget.lines) {
    put(`budget.lines.${l.id}.category`, l.category);
    put(`budget.lines.${l.id}.rationale`, l.rationale);
  }
  for (const t of plan.checklist) {
    put(`checklist.${t.id}.title`, t.title);
    put(`checklist.${t.id}.category`, t.category);
    put(`checklist.${t.id}.ownerRole`, t.ownerRole);
    put(`checklist.${t.id}.rationale`, t.rationale);
  }
  for (const r of plan.risks) {
    put(`risks.${r.id}.title`, r.title);
    put(`risks.${r.id}.category`, r.category);
    put(`risks.${r.id}.mitigation`, r.mitigation);
  }
  plan.quantities.notes.forEach((n, i) => put(`quantities.notes.${i}`, n));
  for (const rv of plan.reviews) {
    put(`reviews.${rv.round}.summary`, rv.summary);
    for (const o of rv.objections) {
      put(`objections.${o.id}.title`, o.title);
      put(`objections.${o.id}.evidence`, o.evidence);
      put(`objections.${o.id}.suggestedFix`, o.suggestedFix);
    }
    for (const c of rv.checks) put(`checks.${c.id}.label`, c.label);
  }
  plan.options?.forEach((o, i) => put(`options.${i}.label`, o.label));
  plan.diff?.changes.forEach((c, i) => put(`diff.${i}.reason`, c.reason));
  return out;
}

const numbersIn = (s: string) => s.match(/\d[\d,.:]*\d|\d/g) ?? [];

/** A translation is accepted only if every number of the source appears in it unchanged. */
export function keepsNumbers(source: string, translated: string): boolean {
  return numbersIn(source).every((n) => translated.includes(n));
}

/** Translates field texts in batches (each distinct text once); a failed batch keeps its English text. */
export async function translateFields(
  fields: Record<string, string>,
  language: Exclude<Language, "en">,
  opts: Omit<StructuredOptions<TranslateOut>, "name" | "cache">,
): Promise<PlanTranslation> {
  // send each distinct text once
  const texts = [...new Set(Object.values(fields))];
  const { text: system } = renderPrompt("translator", { languageName: LANGUAGE_NAME[language] });
  const translated = new Map<string, string>();
  const batches: string[][] = [];
  for (let i = 0; i < texts.length; i += BATCH) batches.push(texts.slice(i, i + BATCH));
  await Promise.all(
    batches.map(async (batch, bi) => {
      const items = batch.map((text, i) => ({ id: `k${bi}_${i}`, text }));
      try {
        const out = await structured("translator", TranslateOut, [new SystemMessage(system), new HumanMessage(JSON.stringify({ items }))], {
          ...opts,
          name: "Translation",
          cache: true,
        });
        const byId = new Map(out.data.items.map((x) => [x.id, x.text]));
        for (const it of items) {
          const t = byId.get(it.id)?.trim();
          if (t && keepsNumbers(it.text, t)) translated.set(it.text, t);
        }
      } catch (e) {
        if (opts.signal?.aborted) throw e;
        // whole batch stays English
      }
    }),
  );
  const result: PlanTranslation = {};
  for (const [key, english] of Object.entries(fields)) result[key] = translated.get(english) ?? english;
  return result;
}

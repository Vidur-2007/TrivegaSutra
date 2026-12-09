/** translator node (spec 03 §3.6): runs only when the chosen language is not English. */
import type { LangGraphRunnableConfig } from "@langchain/langgraph";
import { ctxOf, llmOpts, say, started, throwIfAborted } from "../context";
import type { GraphState, GraphUpdate } from "../state";
import { translatableFields, translateFields } from "../translate";

/** Graph node: translates the final plan's user-facing text into Hindi or Telugu; no-op for English. */
export async function translatorNode(state: GraphState, config: LangGraphRunnableConfig): Promise<GraphUpdate> {
  const ctx = ctxOf(config);
  throwIfAborted(ctx);
  const lang = state.input.language;
  if (!state.plan || lang === "en") return {};
  started(ctx, "translator", lang === "hi" ? "Translating the plan into Hindi" : "Translating the plan into Telugu");
  const fields = translatableFields(state.plan);
  const map = await translateFields(fields, lang, llmOpts(ctx, "translator", "Translation"));
  const kept = Object.entries(map).filter(([k, v]) => v !== fields[k]).length;
  say(ctx, "translator", `Translated ${kept} of ${Object.keys(fields).length} text fields; numbers and times unchanged.`);
  const plan = { ...state.plan, translations: { ...(state.plan.translations ?? {}), [lang]: map }, metrics: ctx.metrics.snapshot(state.round) };
  return { plan };
}

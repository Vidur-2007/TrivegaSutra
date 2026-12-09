import { PlanTranslationSchema, TranslateRequestSchema, type Plan } from "@/lib/contracts";
import { translatePlan } from "@/lib/agents";
import { agentError, clientIp, engineMode, rateLimited, readBody } from "../_lib/http";
import { LIGHT_LIMIT, takeToken } from "../_lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const MAX_BODY_BYTES = 512 * 1024;

const json = (translations: Plan["translations"], mode: "live" | "replay" | "cached") =>
  Response.json({ translations: translations ?? {}, mode }, { headers: { "Cache-Control": "no-store" } });

/**
 * Translate a finished plan's human-readable text into `language` (used when the user switches
 * language after a run). English needs no translation; a plan that already carries the language is
 * answered from the plan; replay mode answers with what the plan has (the UI falls back to English).
 */
export async function POST(request: Request) {
  const limited = rateLimited(takeToken(`light:${clientIp(request)}`, Date.now(), LIGHT_LIMIT), "requests");
  if (limited) return limited;

  const body = await readBody(request, TranslateRequestSchema, MAX_BODY_BYTES);
  if (!body.ok) return body.response;
  const { plan, language } = body.data;

  const existing = plan.translations?.[language];
  if (language === "en" || (existing && Object.keys(existing).length > 0)) return json(plan.translations, "cached");
  if (engineMode() === "replay") return json(plan.translations, "replay");

  let result: Plan["translations"];
  try {
    result = await translatePlan(plan, language);
  } catch (err) {
    return agentError(err, "api/translate");
  }
  // keep only well-formed string maps
  const clean: NonNullable<Plan["translations"]> = { ...(plan.translations ?? {}) };
  for (const [lang, map] of Object.entries(result ?? {})) {
    const ok = PlanTranslationSchema.safeParse(map);
    if (ok.success && (lang === "en" || lang === "hi" || lang === "te")) clean[lang] = ok.data;
  }
  return json(clean, "live");
}

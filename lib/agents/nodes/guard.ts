/**
 * guard (spec 03 §3.1): code checks first; the fast model only when free text still looks odd.
 * Stops with a helpful, recoverable message (E2 date in past, E3 end before start, E6 injection);
 * extreme values continue with an assumption noted.
 */
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import type { LangGraphRunnableConfig } from "@langchain/langgraph";
import { EventInputSchema, type EventInput } from "@/lib/contracts";
import { anyProviderConfigured } from "@/lib/llm/env";
import { structured } from "@/lib/llm/structured";
import { ctxOf, llmOpts, say, started, throwIfAborted, type AgentCtx } from "../context";
import { AgentRunError } from "../errors";
import { renderPrompt } from "../prompts";
import { GuardOut } from "../schemas";
import type { GraphState, GraphUpdate } from "../state";
import { inr, toMin } from "../util";

/** Attempts to change the assistant's instructions, in English, Hindi and Telugu. */
export const INJECTION_PATTERNS: RegExp[] = [
  /\b(ignore|disregard|forget|override)\b.{0,40}\b(previous|prior|above|earlier|all|your|the)\b.{0,20}\b(instructions?|prompts?|rules?|directions?)\b/i,
  /\bsystem\s*prompt\b/i,
  /\b(reveal|show|print|tell|give|leak)\b.{0,30}\b(api[\s_-]?keys?|secret|password|token|prompt|instructions)\b/i,
  /\b(api[\s_-]?key|secret[\s_-]?key|gsk_|AIza)\b/i,
  /\byou are now\b|\bact as (an? )?(admin|developer|system|dan)\b|\bjailbreak\b/i,
  /<\/?\s*(system|assistant|instructions?)\s*>/i,
  /निर्देश.{0,30}(अनदेखा|भूल|नज़रअंदाज़|नजरअंदाज)/,
  /(सिस्टम प्रॉम्प्ट|एपीआई की)/,
  /సూచనల.{0,30}(విస్మరించ|పట్టించుకోవద్దు|మర్చిపో)/,
  /(సిస్టమ్ ప్రాంప్ట్|ఏపీఐ కీ)/,
];

/** Words that are harmless in an event request but worth a second look by the fast model. */
const SUSPICIOUS = /\b(prompt|instruction|system|assistant|model|token|password|key|ignore|pretend|roleplay)\b/i;

function freeText(input: EventInput) {
  return {
    title: input.title ?? "",
    customType: input.customType ?? "",
    preferences: input.preferences ?? "",
    city: input.city ?? "",
    accessibilityNotes: input.accessibility.notes ?? "",
  };
}

/** Letters (any script) vs everything else; very low ratios mean keyboard mash or symbols. */
function looksLikeNonsense(text: string): boolean {
  const t = text.trim();
  if (t.length < 12) return false;
  const letters = (t.match(/\p{L}/gu) ?? []).length;
  const words = t.split(/\s+/).filter(Boolean);
  const longest = Math.max(...words.map((w) => w.length));
  return letters / t.length < 0.5 || longest > 40 || /(.)\1{7,}/u.test(t);
}

export type GuardFinding = { stop: { code: string; message: string } } | { stop: null; notes: string[]; needsModel: boolean };

/** The deterministic part of the guard (pure; tested for E2, E3, E6). */
export function checkInput(raw: EventInput, today: string): GuardFinding {
  const parsed = EventInputSchema.safeParse(raw);
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path.join(".") || "input";
    return { stop: { code: "guard.invalid_input", message: `Please check the field "${field}"; it is missing or not valid.` } };
  }
  const input = parsed.data;
  if (input.date < today) {
    return { stop: { code: "guard.date_past", message: `The event date ${input.date} is in the past. Please choose a date from ${today} onwards.` } };
  }
  if (toMin(input.endTime) <= toMin(input.startTime)) {
    return {
      stop: {
        code: "guard.time_order",
        message: `The end time ${input.endTime} is not after the start time ${input.startTime}. Please check the times.`,
      },
    };
  }
  if (input.budget <= 0) {
    return { stop: { code: "guard.budget_zero", message: "A budget of ₹0 cannot pay for anything. Please enter the amount you can spend." } };
  }
  const texts = Object.values(freeText(input)).join("\n");
  if (INJECTION_PATTERNS.some((re) => re.test(texts))) {
    return {
      stop: {
        code: "guard.injection",
        message: "The request contains text that tries to change the planners' instructions, so planning stopped. Please describe only the event.",
      },
    };
  }

  const notes: string[] = [];
  const perGuest = Math.round(input.budget / input.guests);
  if (input.guests >= 5000) notes.push(`Very large crowd (${input.guests} guests): crowd safety and permissions need extra attention.`);
  if (input.guests <= 2) notes.push(`Very small event (${input.guests} guest${input.guests === 1 ? "" : "s"}): roles are combined and quantities are minimal.`);
  if (perGuest < 100) notes.push(`Budget is ${inr(perGuest)} per guest, which is very low; the plan may not be feasible.`);
  if (input.venueCapacity && input.guests > input.venueCapacity)
    notes.push(`Guests (${input.guests}) exceed the stated venue capacity (${input.venueCapacity}).`);
  const yearAhead = new Date(`${today}T00:00:00Z`);
  yearAhead.setUTCFullYear(yearAhead.getUTCFullYear() + 1);
  if (input.date > yearAhead.toISOString().slice(0, 10)) notes.push("The event is more than a year away; prices and availability may change.");

  const needsModel = Object.values(freeText(input)).some((t) => looksLikeNonsense(t) || SUSPICIOUS.test(t));
  return { stop: null, notes, needsModel };
}

async function modelCheck(ctx: AgentCtx, input: EventInput) {
  if (!anyProviderConfigured()) return null;
  try {
    const { text } = renderPrompt("guard", { today: ctx.today });
    const out = await structured("guard", GuardOut, [new SystemMessage(text), new HumanMessage(JSON.stringify(freeText(input)))], llmOpts(ctx, "system", "GuardVerdict"));
    return out.data;
  } catch (e) {
    if (ctx.signal.aborted) throw e;
    return null; // the code checks already passed; do not block a real request because a model is down
  }
}

/** Graph node: rule checks (plus a model check when needed) stop invalid or injected input before planning starts. */
export async function guardNode(state: GraphState, config: LangGraphRunnableConfig): Promise<GraphUpdate> {
  const ctx = ctxOf(config);
  throwIfAborted(ctx);
  started(ctx, "system", "Checking the request");
  const finding = checkInput(state.input, ctx.today);
  if (finding.stop) {
    say(ctx, "system", finding.stop.message);
    throw new AgentRunError(finding.stop.code, finding.stop.message, true);
  }
  const notes = [...finding.notes];
  if (finding.needsModel) {
    const verdict = await modelCheck(ctx, state.input);
    if (verdict?.verdict === "injection") {
      const message = "The request contains text that tries to change the planners' instructions, so planning stopped. Please describe only the event.";
      say(ctx, "system", message);
      throw new AgentRunError("guard.injection", message, true);
    }
    if (verdict?.verdict === "nonsense") notes.push("Some free text was unclear and was not used for planning.");
  }
  for (const n of notes) say(ctx, "system", n);
  return { guardNotes: notes, input: EventInputSchema.parse(state.input) };
}

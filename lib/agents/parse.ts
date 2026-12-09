/**
 * parseRequest (spec 03 §5): free text in English, Hindi or Telugu → partial EventInput + missing
 * fields. The fast model reads the text; code validates every field on its own (a bad field is
 * dropped, never guessed), and a deterministic reader for amounts and guest counts fills gaps and
 * wins on explicit numbers, so "5 lakh" is always ₹5,00,000. With no provider, code alone runs.
 */
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { EventInputSchema, type EventInput, type Language, type ParseResult } from "@/lib/contracts";
import { anyProviderConfigured } from "@/lib/llm/env";
import { LlmError, structured } from "@/lib/llm/structured";
import { AgentRunError } from "./errors";
import { INJECTION_PATTERNS } from "./nodes/guard";
import { renderPrompt } from "./prompts";
import { ParseOut } from "./schemas";
import { todayIST } from "./util";

export const REQUIRED_FIELDS = ["eventType", "date", "startTime", "endTime", "budget", "guests", "venueType"] as const;
const LANGUAGE_NAME: Record<Language, string> = { en: "English", hi: "Hindi (हिन्दी)", te: "Telugu (తెలుగు)" };

type Partial_ = ParseResult["input"];

// ───────────────────────────── deterministic reader ─────────────────────────────

/** Devanagari and Telugu digits → ASCII, so every regex below sees 0–9. */
export function asciiDigits(text: string): string {
  return text
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966))
    .replace(/[౦-౯]/g, (d) => String(d.charCodeAt(0) - 0x0c66));
}

const UNIT: [RegExp, number][] = [
  [/^(crore|crores|cr|करोड़|करोड|కోట్లు|కోటి)$/i, 1_00_00_000],
  [/^(lakh|lakhs|lac|lacs|l|लाख|లక్ష|లక్షలు|లక్షల)$/i, 1_00_000],
  [/^(k|thousand|हज़ार|हजार|వేలు|వేల)$/i, 1_000],
];
const NUM = String.raw`(\d+(?:,\d{2,3})*(?:\.\d+)?)`;
const UNIT_WORDS = String.raw`(crores?|cr|lakhs?|lacs?|l|k|thousand|करोड़|करोड|लाख|हज़ार|हजार|కోట్లు|కోటి|లక్షలు|లక్షల|లక్ష|వేలు|వేల)`;

const GUEST_WORDS = String.raw`(guests?|people|persons?|students|attendees|participants|pax|members|log|लोग|लोगों|मेहमान|मेहमानों|छात्र|छात्रों|మంది|అతిథులు|విద్యార్థులు|ప్రజలు)`;

/** Rupee amount stated with a currency marker or a budget word. Returns null when none is explicit. */
export function readBudget(raw: string): number | null {
  const text = asciiDigits(raw);
  const patterns = [
    new RegExp(String.raw`(?:₹|rs\.?|inr|rupees?)\s*${NUM}\s*${UNIT_WORDS}?(?![\p{L}])`, "iu"),
    new RegExp(String.raw`${NUM}\s*${UNIT_WORDS}?\s*(?:₹|rs\.?|inr|rupees?|रुपये|रुपए|రూపాయలు)`, "iu"),
    new RegExp(String.raw`${NUM}\s*${UNIT_WORDS}(?![\p{L}])\s*(?:budget|बजट|బడ్జెట్|का बजट)`, "iu"),
    // "budget 5 lakh", but never "budget …, 300 guests"
    new RegExp(String.raw`(?:budget|बजट|బడ్జెట్)\D{0,20}?${NUM}\s*${UNIT_WORDS}?(?![\p{L}])(?!\s*${GUEST_WORDS})`, "iu"),
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (!m) continue;
    const n = Number(m[1].replace(/,/g, ""));
    const unit = m[2] ? (UNIT.find(([u]) => u.test(m[2]))?.[1] ?? 1) : 1;
    const value = Math.round(n * unit);
    if (Number.isFinite(value) && value > 0) return value;
  }
  return null;
}

/** Reads a guest count from free text ("500 guests", "300-400 people", non-ASCII digits); null when there is none. */
export function readGuests(raw: string): number | null {
  const text = asciiDigits(raw);
  const m = text.match(new RegExp(String.raw`(\d+(?:,\d{2,3})*)\s*(?:-|–|to)?\s*(\d+(?:,\d{2,3})*)?\s*${GUEST_WORDS}`, "iu"));
  if (!m) return null;
  const n = Number((m[2] ?? m[1]).replace(/,/g, ""));
  return Number.isInteger(n) && n > 0 ? n : null;
}

const TYPE_WORDS: [EventInput["eventType"], RegExp][] = [
  ["college_fest", /\bfest\b|college festival|उत्सव|फेस्ट|ఫెస్ట్/i],
  ["workshop", /workshop|कार्यशाला|వర్క్‌షాప్|వర్క్ షాప్/i],
  ["birthday", /birthday|जन्मदिन|పుట్టినరోజు/i],
  ["conference", /conference|summit|सम्मेलन|సదస్సు/i],
  ["wedding", /wedding|शादी|विवाह|పెళ్లి|వివాహం/i],
  ["corporate", /corporate|offsite|off-site|team outing|कॉर्पोरेट|కార్పొరేట్/i],
];

/** Code-only reading: used when no model is configured or the model fails, and to fill gaps. */
export function naiveParse(text: string): Partial_ {
  const input: Partial_ = {};
  const guests = readGuests(text);
  if (guests) input.guests = guests;
  const budget = readBudget(text);
  if (budget) input.budget = budget;
  const type = TYPE_WORDS.find(([, re]) => re.test(text));
  if (type) input.eventType = type[0];
  if (/\b(outdoor|open ground|open-air|lawn)\b|बाहर|खुले मैदान|బయట|మైదానం/i.test(text)) input.venueType = "outdoor";
  else if (/\b(indoor|hall|auditorium|classroom)\b|हॉल|सभागार|హాల్|ఆడిటోరియం/i.test(text)) input.venueType = "indoor";
  return input;
}

// ───────────────────────────── model output → fields ─────────────────────────────

const shape = EventInputSchema.shape;
const valid = <K extends keyof typeof shape>(k: K, v: unknown): boolean => v !== undefined && shape[k].safeParse(v).success;

function isRealDate(s: string): boolean {
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** Keeps only fields that the contract accepts one by one; empty values mean "not said". */
export function fieldsFrom(out: ParseOut): Partial_ {
  const r: Partial_ = {};
  if (out.eventType !== "unknown") r.eventType = out.eventType;
  if (out.eventType === "custom" && out.customType.trim()) r.customType = out.customType.trim().slice(0, 80);
  if (out.title.trim()) r.title = out.title.trim().slice(0, 120);
  if (valid("date", out.date) && isRealDate(out.date)) r.date = out.date;
  if (valid("startTime", out.startTime)) r.startTime = out.startTime;
  if (valid("endTime", out.endTime)) r.endTime = out.endTime;
  if (out.days > 0 && valid("days", out.days)) r.days = out.days;
  if (out.budget > 0 && valid("budget", Math.round(out.budget))) r.budget = Math.round(out.budget);
  if (out.guests > 0 && valid("guests", Math.round(out.guests))) r.guests = Math.round(out.guests);
  if (out.city.trim()) r.city = out.city.trim().slice(0, 80);
  if (out.venueType !== "unknown") r.venueType = out.venueType;
  if (out.venueCapacity > 0 && valid("venueCapacity", Math.round(out.venueCapacity))) r.venueCapacity = Math.round(out.venueCapacity);
  if (out.preferences.trim()) r.preferences = out.preferences.trim().slice(0, 500);
  const a = out.accessibility;
  if (a.wheelchairUsers > 0 || a.hearingSupport || a.visualSupport || a.quietRoom || a.notes.trim()) {
    r.accessibility = {
      wheelchairUsers: Math.max(0, Math.round(a.wheelchairUsers) || 0),
      hearingSupport: a.hearingSupport,
      visualSupport: a.visualSupport,
      quietRoom: a.quietRoom,
      ...(a.notes.trim() ? { notes: a.notes.trim().slice(0, 500) } : {}),
    };
  }
  return r;
}

/**
 * Model fields first; code fills gaps. On the budget, code wins when the two differ by a power of
 * ten: that is a lakh/crore slip, and the explicit amount in the text is the truth.
 */
export function mergeParsed(model: Partial_, code: Partial_): Partial_ {
  const out: Partial_ = { ...code, ...model };
  if (code.budget && model.budget && code.budget !== model.budget) {
    const ratio = Math.max(code.budget, model.budget) / Math.min(code.budget, model.budget);
    if (Number.isInteger(Math.log10(ratio)) && ratio >= 10) out.budget = code.budget;
  }
  if (out.endTime && out.startTime && out.endTime <= out.startTime) delete out.endTime;
  return out;
}

/** Required EventInput fields still missing from a partial parse. */
export const missingFields = (input: Partial_): string[] => REQUIRED_FIELDS.filter((k) => input[k] === undefined);

export type ParseOptions = { today?: string; signal?: AbortSignal };

/** Parses free text into a partial EventInput: model extraction plus rule-based fallbacks. */
export async function parseEventText(text: string, language: Language, opts: ParseOptions = {}): Promise<ParseResult> {
  const clean = text.trim().slice(0, 1000);
  if (INJECTION_PATTERNS.some((re) => re.test(clean))) {
    throw new AgentRunError("guard.injection", "The text tries to change the planners' instructions. Please describe only the event.", true);
  }
  const code = naiveParse(clean);
  let model: Partial_ = {};
  if (anyProviderConfigured()) {
    try {
      const { text: system } = renderPrompt("parser", { today: opts.today ?? todayIST(), languageName: LANGUAGE_NAME[language] });
      const { data } = await structured("parser", ParseOut, [new SystemMessage(system), new HumanMessage(JSON.stringify({ text: clean, language }))], {
        name: "ParsedRequest",
        cache: true,
        signal: opts.signal,
      });
      model = fieldsFrom(data);
    } catch (e) {
      if (opts.signal?.aborted || !(e instanceof LlmError)) throw e;
      // the code reading still gives the organiser a head start; the form asks for the rest
    }
  }
  const input = mergeParsed(model, code);
  return { input, missing: missingFields(input) };
}
